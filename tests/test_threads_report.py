from datetime import date, datetime, timedelta, timezone

from openpyxl import load_workbook

from video_agents import threads, threads_report
from video_agents.config import Secrets


def post(pid, when: datetime, views, text="Пост " * 30, likes=10, **extra):
    stamp = when.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S+0000")
    return {"id": pid, "text": text, "timestamp": stamp, "views": views, "likes": likes, "replies": 2,
            "reposts": 1, "quotes": 0, "shares": 0, "media_type": "TEXT_POST", "permalink": f"https://t/{pid}", **extra}


def sample_posts():
    base = datetime(2026, 11, 2, 10, 0).astimezone()  # понедельник, 10 утра по часам компьютера
    return [
        post("a", base, 1000, text="Кипр " * 200, thread_parts=3),
        post("b", base + timedelta(days=1, hours=9), 200),
        post("c", base + timedelta(days=7), 3000, text="Аптеки " * 100),
        post("d", base + timedelta(days=8, hours=9), 100, text="коротко"),
        post("r", base, 0, media_type="REPOST_FACADE"),
    ]


def test_analysis_groups_and_tops():
    analysis = threads_report.analyse(sample_posts(), {"a": "Кипр", "c": "Кипр", "b": "Спорт"})
    tables = analysis["tables"]
    assert analysis["total"] == 4  # репосты чужих постов не считаем
    assert [r["group"] for r in tables["Темы"]] == ["Кипр", "Спорт"] and tables["Темы"][0]["median"] == 2000
    assert {r["group"]: r["posts"] for r in tables["Дни недели"]} == {"понедельник": 2, "вторник": 2}
    assert [r["group"] for r in tables["Время публикации"]] == ["утро 9-12", "вечер 18-21"]
    chain = {r["group"]: r["median"] for r in tables["Одиночный пост или цепочка"]}
    assert chain == {"цепочка (с продолжениями)": 1000, "одиночный пост": 200}
    assert [p["id"] for p in analysis["top_views"]] == ["c", "a", "b", "d"]
    assert all(threads_report._views(p) >= analysis["median_views"] for p in analysis["top_engagement"])


def test_weekly_growth_and_followers_history(tmp_path):
    assert threads_report.remember_followers(tmp_path, 100, date(2026, 11, 3)) == {"2026-11-03": 100}
    history = threads_report.remember_followers(tmp_path, 130, date(2026, 11, 10))
    assert history == {"2026-11-03": 100, "2026-11-10": 130}
    assert threads_report.remember_followers(tmp_path, None) == history  # без данных - история цела
    weeks = threads_report.weekly(sample_posts(), {"2026-11-03": 50, "2026-11-11": 70}, history)
    assert [(w["week"], w["posts"], w["post_views"], w["profile_views"], w["followers"]) for w in weeks] == [
        (date(2026, 11, 2), 2, 1200, 50, 100), (date(2026, 11, 9), 2, 3100, 70, 130)]


def test_account_insights_parsing(monkeypatch):
    calls = []

    def fake_get(url, token, **params):
        calls.append(params)
        metric = params["metric"]
        if metric == "followers_count":
            return {"data": [{"name": metric, "total_value": {"value": 345}}]}
        if metric == "views":
            return {"data": [{"name": "views", "values": [{"value": 5, "end_time": params["since"] + "T08:00:00+0000"}]}]}
        if params.get("breakdown") == "country":
            return {"data": [{"total_value": {"breakdowns": [{"results": [
                {"dimension_values": ["CY"], "value": 200}, {"dimension_values": ["RU"], "value": 90}]}]}}]}
        raise threads.ThreadsError("нужно от 100 подписчиков")

    monkeypatch.setattr(threads_report, "_get", fake_get)
    account = threads_report.fetch_account("T", "42", date(2026, 1, 1), today=date(2026, 6, 1))
    assert account["followers"] == 345 and account["error"] == ""
    assert account["views_by_day"]["2026-01-01"] == 5 and len(account["views_by_day"]) == 2  # куски по 90 дней
    assert account["demographics"] == {"country": [("CY", 200), ("RU", 90)]}


def test_missing_insights_permission_is_explained(monkeypatch):
    def denied(url, token, **params):
        raise threads.ThreadsError("Threads API: (#10) Application does not have permission")

    monkeypatch.setattr(threads_report, "_get", denied)
    account = threads_report.fetch_account("T", "42")
    assert "threads_manage_insights" in account["error"] and account["followers"] is None


def test_topics_are_labelled_once(tmp_path):
    class TopicLLM:
        def __init__(self):
            self.calls = []

        def structured(self, *, output_model, prompt, **kw):
            self.calls.append(output_model.__name__)
            if output_model is threads_report.TopicList:
                return output_model(topics=["Кипр", "Спорт"])
            count = prompt.count("\n") - prompt.split("Посты:")[0].count("\n")
            return output_model(items=[threads_report.TopicAssignment(post=n, topic="Кипр" if n % 2 else "Йога")
                                       for n in range(1, count + 1)])

    llm = TopicLLM()
    posts = sample_posts()
    labels = threads_report.classify_topics(llm, posts, tmp_path)
    assert labels == {"a": "Кипр", "b": "Другое", "c": "Кипр", "d": "Другое"}  # чужая рубрика -> «Другое»
    threads_report.classify_topics(llm, posts, tmp_path)
    assert llm.calls == ["TopicList", "TopicAssignments"]  # второй раз - из кэша


def test_full_report_workbook(tmp_path, monkeypatch):
    posts = sample_posts()
    monkeypatch.setattr(threads, "fetch_posts", lambda token: posts)
    monkeypatch.setattr(threads, "fetch_own_replies", lambda token: [])
    monkeypatch.setattr(threads.ThreadsAuth, "token", lambda self: "T")
    monkeypatch.setattr(threads_report, "fetch_account", lambda token, user_id, first=None: {
        "followers": 150, "views_by_day": {"2026-11-03": 40}, "error": "",
        "demographics": {"city": [("Limassol", 80), ("Paphos", 20)]}})

    class NoClaude:
        def structured(self, **kw):
            raise RuntimeError("нет ключа")

    report = threads_report.build_report(Secrets(threads_token_file=str(tmp_path / "none.json")), tmp_path,
                                         NoClaude(), NoClaude())
    assert "подписчиков: 150" in threads_report.summary(report)
    book = load_workbook(report["path"])
    assert book.sheetnames == ["Посты", "Разбор", "Рост"]
    assert book["Посты"].max_row == 6  # шапка + 5 постов
    texts = [c.value for row in book["Разбор"].iter_rows() for c in row if isinstance(c.value, str)]
    assert "Дни недели" in texts and "Лучшие по просмотрам" in texts and "Темы" not in texts  # без Claude - без тем
    grow = [c.value for row in book["Рост"].iter_rows() for c in row if c.value is not None]
    assert "Limassol" in grow and 150 in grow
    assert book["Разбор"]._charts and book["Рост"]._charts
    # Обычное обновление постов (например, для роликов) отчёт не затирает.
    threads.refresh(Secrets(), tmp_path)
    assert load_workbook(report["path"]).sheetnames == ["Посты", "Разбор", "Рост"]
