"""Отчёт по Threads для аналитики: все посты, разбор «что заходит» и рост аккаунта - в одной таблице Excel.

Листы:
- «Посты» - все посты с метриками (как раньше);
- «Разбор» - выводы и сравнение групп: темы, дни недели, время суток, длина, цепочки, типы постов, месяцы;
- «Рост» - подписчики (Meta отдаёт только текущее число - историю копим сами при каждой выгрузке),
  просмотры профиля по дням, посты и просмотры по неделям, география и возраст подписчиков.
"""

from __future__ import annotations

import json
import logging
import statistics
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

from pydantic import BaseModel, Field

from . import threads
from .threads import API, ThreadsAuth, ThreadsError, _get, engagement, published_at

log = logging.getLogger(__name__)

EARLIEST_INSIGHTS = date(2024, 6, 1)  # раньше Meta статистику профиля не гарантирует
DAYPARTS = [(0, 6, "ночь 0-6"), (6, 9, "утро 6-9"), (9, 12, "утро 9-12"), (12, 15, "день 12-15"),
            (15, 18, "день 15-18"), (18, 21, "вечер 18-21"), (21, 24, "вечер 21-24")]
LENGTHS = [(0, 150, "короткие (до 150 знаков)"), (150, 400, "средние (150-400)"), (400, 800, "длинные (400-800)"),
           (800, 10**9, "очень длинные (800+)")]
WEEKDAYS = ["понедельник", "вторник", "среда", "четверг", "пятница", "суббота", "воскресенье"]
MONTHS = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"]
TYPES = {"TEXT_POST": "текст", "IMAGE": "с фото", "CAROUSEL_ALBUM": "карусель", "VIDEO": "с видео",
         "AUDIO": "аудио"}


# --- Рост аккаунта: данные Meta ---


def _insight(user_id: str, token: str, metric: str, **params) -> list[dict]:
    return _get(f"{API}/{user_id}/threads_insights", token, metric=metric, **params).get("data", [])


def fetch_account(token: str, user_id: str, first_post: date | None = None, today: date | None = None) -> dict:
    """Подписчики сейчас, просмотры профиля по дням, разбивка подписчиков. Ошибки - в поле error."""
    today = today or date.today()
    account: dict = {"followers": None, "views_by_day": {}, "demographics": {}, "error": ""}
    try:
        data = _insight(user_id, token, "followers_count")
        account["followers"] = int(data[0]["total_value"]["value"]) if data else None
    except (ThreadsError, KeyError, IndexError, TypeError, ValueError) as exc:
        account["error"] = str(exc)
        if "permission" in str(exc).lower() or "scope" in str(exc).lower():
            account["error"] += (" - нужен ключ Threads с разрешением threads_manage_insights: получите новый ключ "
                                 "в кабинете разработчика Meta с этой галочкой и подключите его заново")
        return account
    start = max(first_post or EARLIEST_INSIGHTS, EARLIEST_INSIGHTS)
    while start <= today:  # кусками по 90 дней: так Meta отвечает надёжнее
        end = min(start + timedelta(days=89), today)
        try:
            for item in _insight(user_id, token, "views", since=start.isoformat(), until=(end + timedelta(days=1)).isoformat()):
                for point in item.get("values", []):
                    day = point.get("end_time", "")[:10]
                    if day:
                        account["views_by_day"][day] = account["views_by_day"].get(day, 0) + int(point.get("value") or 0)
        except ThreadsError as exc:
            log.info("Просмотры профиля за %s-%s недоступны: %s", start, end, exc)
        start = end + timedelta(days=1)
    for breakdown in ("country", "city", "age", "gender"):
        try:
            data = _insight(user_id, token, "follower_demographics", breakdown=breakdown)
            results = data[0]["total_value"]["breakdowns"][0]["results"]
            account["demographics"][breakdown] = sorted(
                ((" ".join(r["dimension_values"]), int(r["value"])) for r in results), key=lambda kv: -kv[1])
        except (ThreadsError, KeyError, IndexError, TypeError, ValueError) as exc:
            log.info("Разбивка подписчиков по %s недоступна (нужно от 100 подписчиков): %s", breakdown, exc)
    return account


def remember_followers(workspace: Path, followers: int | None, today: date | None = None) -> dict[str, int]:
    """История подписчиков: Meta отдаёт только текущее число, поэтому записываем его при каждой выгрузке."""
    path = workspace / "threads_followers.json"
    try:
        history = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        history = {}
    if followers is not None:
        history[(today or date.today()).isoformat()] = followers
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(history, indent=1, sort_keys=True), encoding="utf-8")
    return dict(sorted(history.items()))


# --- Разбор: что заходит ---


def _views(post: dict) -> int:
    return int(post.get("views") or 0)


def group_table(posts: list[dict], key) -> list[dict]:
    """Строки «группа - постов - медиана и среднее просмотров - вовлечённость». Медиана честнее среднего:
    один вирусный пост не перекашивает картину."""
    groups: dict[str, list[dict]] = defaultdict(list)
    for post in posts:
        name = key(post)
        if name:
            groups[name].append(post)
    rows = []
    for name, items in groups.items():
        views = [_views(p) for p in items]
        rates = [r for r in (engagement(p) for p in items) if r is not None]
        rows.append({"group": name, "posts": len(items), "median": round(statistics.median(views)) if views else 0,
                     "mean": round(statistics.fmean(views)) if views else 0,
                     "engagement": statistics.fmean(rates) if rates else None,
                     "likes": round(statistics.fmean([p.get("likes", 0) for p in items]), 1)})
    return rows


def daypart(post: dict) -> str:
    moment = published_at(post)
    if not moment:
        return ""
    return next(name for start, end, name in DAYPARTS if start <= moment.hour < end)


def length_group(post: dict) -> str:
    size = len((post.get("text") or "").strip())
    return next(name for start, end, name in LENGTHS if start <= size < end)


def analyse(posts: list[dict], topics: dict[str, str] | None = None) -> dict:
    posts = [p for p in posts if p.get("media_type") != "REPOST_FACADE"]
    topics = topics or {}

    def weekday(post):
        moment = published_at(post)
        return WEEKDAYS[moment.weekday()] if moment else ""

    def month(post):
        moment = published_at(post)
        return f"{moment.year}-{moment.month:02d} {MONTHS[moment.month - 1]}" if moment else ""

    tables = {
        "Темы": sorted(group_table(posts, lambda p: topics.get(str(p.get("id")), "")), key=lambda r: -r["median"]),
        "Дни недели": sorted(group_table(posts, weekday), key=lambda r: WEEKDAYS.index(r["group"])),
        "Время публикации": sorted(group_table(posts, daypart), key=lambda r: [n for *_, n in DAYPARTS].index(r["group"])),
        "Длина поста": sorted(group_table(posts, length_group), key=lambda r: [n for *_, n in LENGTHS].index(r["group"])),
        "Одиночный пост или цепочка": group_table(
            posts, lambda p: "цепочка (с продолжениями)" if p.get("thread_parts") else "одиночный пост"),
        "Тип поста": sorted(group_table(posts, lambda p: TYPES.get(p.get("media_type"), p.get("media_type") or "")),
                            key=lambda r: -r["posts"]),
        "По месяцам": sorted(group_table(posts, month), key=lambda r: r["group"]),
    }
    if not tables["Темы"]:
        del tables["Темы"]
    with_views = [p for p in posts if _views(p)]
    top_views = sorted(with_views, key=_views, reverse=True)[:10]
    threshold = statistics.median([_views(p) for p in with_views]) if with_views else 0
    top_engagement = sorted((p for p in with_views if _views(p) >= threshold and engagement(p) is not None),
                            key=engagement, reverse=True)[:10]
    return {"tables": tables, "top_views": top_views, "top_engagement": top_engagement,
            "median_views": threshold, "total": len(posts)}


def weekly(posts: list[dict], views_by_day: dict[str, int], followers: dict[str, int]) -> list[dict]:
    """По неделям: сколько постов вышло, их просмотры, просмотры профиля, подписчики на конец недели."""
    weeks: dict[date, dict] = {}

    def week(day: date) -> dict:
        start = day - timedelta(days=day.weekday())
        return weeks.setdefault(start, {"week": start, "posts": 0, "post_views": 0, "likes": 0, "replies": 0,
                                        "profile_views": 0, "followers": None})

    for post in posts:
        moment = published_at(post)
        if moment and post.get("media_type") != "REPOST_FACADE":
            row = week(moment.date())
            row["posts"] += 1
            row["post_views"] += _views(post)
            row["likes"] += post.get("likes", 0)
            row["replies"] += post.get("replies", 0)
    for day, value in views_by_day.items():
        week(date.fromisoformat(day))["profile_views"] += value
    for day, value in followers.items():
        row = week(date.fromisoformat(day))
        row["followers"] = value  # история отсортирована: остаётся последнее значение недели
    return [weeks[key] for key in sorted(weeks)]


# --- ИИ: темы постов и выводы (необязательно; без ключа Claude отчёт всё равно строится) ---


class TopicList(BaseModel):
    topics: list[str] = Field(description="8-12 рубрик, на которые делятся посты автора, по-русски, по 1-3 слова")


class TopicAssignment(BaseModel):
    post: int = Field(description="Номер поста")
    topic: str = Field(description="Одна рубрика из списка")


class TopicAssignments(BaseModel):
    items: list[TopicAssignment]


class Findings(BaseModel):
    findings: list[str] = Field(description="5-8 выводов: что заходит и что делать, по-русски, конкретно, с цифрами")


def classify_topics(llm, posts: list[dict], workspace: Path, batch: int = 80) -> dict[str, str]:
    """Тема каждого поста (кэш в workspace/threads_topics.json: каждый пост размечается один раз)."""
    path = workspace / "threads_topics.json"
    try:
        cache = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        cache = {}
    rubrics: list[str] = cache.get("rubrics", [])
    labels: dict[str, str] = cache.get("labels", {})
    texts = [p for p in posts if (p.get("text") or "").strip() and p.get("media_type") != "REPOST_FACADE"]

    def short(post: dict, size: int) -> str:
        return " ".join(post["text"].split())[:size]

    if not rubrics:
        sample = "\n".join(f"- {short(p, 160)}" for p in texts[:400])
        rubrics = llm.structured(system="Ты - аналитик соцсетей. Раздели посты автора на понятные рубрики.",
                                 prompt=f"Посты автора в Threads:\n{sample}\n\nПредложи 8-12 рубрик.",
                                 output_model=TopicList, effort="low").topics
    todo = [p for p in texts if str(p["id"]) not in labels]
    for start in range(0, len(todo), batch):
        chunk = todo[start:start + batch]
        listing = "\n".join(f"{n}. {short(p, 300)}" for n, p in enumerate(chunk, 1))
        result = llm.structured(
            system="Ты - аналитик соцсетей. Отнеси каждый пост к одной рубрике из списка (самой подходящей).",
            prompt=f"Рубрики: {'; '.join(rubrics)}\n\nПосты:\n{listing}", output_model=TopicAssignments,
            effort="low")
        for item in result.items:
            if 1 <= item.post <= len(chunk):
                labels[str(chunk[item.post - 1]["id"])] = item.topic if item.topic in rubrics else "Другое"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps({"rubrics": rubrics, "labels": labels}, ensure_ascii=False), encoding="utf-8")
    return labels


def findings(llm, analysis: dict, growth: list[dict]) -> list[str]:
    lines = [f"Всего постов: {analysis['total']}, медиана просмотров: {analysis['median_views']:.0f}"]
    for title, rows in analysis["tables"].items():
        lines.append(f"\n{title} (группа: постов, медиана просмотров, вовлечённость):")
        lines += [f"- {r['group']}: {r['posts']}, {r['median']:.0f}, "
                  + (f"{r['engagement'] * 100:.1f}%" if r["engagement"] is not None else "-") for r in rows]
    lines.append("\nЛучшие посты по просмотрам:")
    lines += [f"- {_views(p)}: {' '.join((p.get('text') or '').split())[:200]}" for p in analysis["top_views"][:7]]
    if growth:
        lines.append("\nПоследние недели (неделя: постов, просмотры постов, просмотры профиля, подписчики):")
        lines += [f"- {w['week']}: {w['posts']}, {w['post_views']}, {w['profile_views']}, {w['followers'] or '-'}"
                  for w in growth[-12:]]
    return llm.structured(
        system="Ты - аналитик соцсетей. По цифрам сделай практичные выводы для автора: что заходит, когда и как "
               "лучше публиковать, что делать больше и что меньше. Учитывай размер групп: вывод по 2-3 постам - "
               "осторожно. Без воды, каждый вывод с цифрой.",
        prompt="\n".join(lines), output_model=Findings, effort="medium").findings


# --- Таблица Excel ---


def write_workbook(path: Path, posts: list[dict], analysis: dict | None = None, growth: list[dict] | None = None,
                   account: dict | None = None, followers: dict[str, int] | None = None,
                   notes: list[str] | None = None) -> Path:
    from openpyxl import Workbook
    from openpyxl.chart import BarChart, LineChart, Reference
    from openpyxl.styles import Font
    from openpyxl.utils import get_column_letter

    bold = Font(bold=True)
    title_font = Font(bold=True, size=13)
    book = Workbook()
    sheet = book.active
    threads.fill_posts_sheet(sheet, posts)

    if analysis:
        ws = book.create_sheet("Разбор")
        ws.column_dimensions["A"].width = 34
        for col, width in zip("BCDEF", (9, 22, 21, 16, 10)):
            ws.column_dimensions[col].width = width
        ws.append([f"Разбор постов Threads на {date.today():%d.%m.%Y}: {analysis['total']} постов, "
                   f"медиана просмотров {analysis['median_views']:.0f}"])
        ws["A1"].font = title_font
        if notes:
            ws.append([])
            ws.append(["Выводы"])
            ws.cell(ws.max_row, 1).font = bold
            for note in notes:
                ws.append([f"• {note}"])
        for title, rows in analysis["tables"].items():
            ws.append([])
            ws.append([title])
            ws.cell(ws.max_row, 1).font = bold
            ws.append(["Группа", "Постов", "Медиана просмотров", "Средние просмотры", "Вовлечённость", "Лайков"])
            for cell in ws[ws.max_row]:
                cell.font = bold
            first = ws.max_row + 1
            for r in rows:
                ws.append([r["group"], r["posts"], r["median"], r["mean"], r["engagement"], r["likes"]])
                ws.cell(ws.max_row, 5).number_format = "0.00%"
            if len(rows) > 1:
                chart = BarChart()
                chart.title, chart.y_axis.title = f"{title}: медиана просмотров", "просмотры"
                chart.add_data(Reference(ws, min_col=3, min_row=first - 1, max_row=ws.max_row), titles_from_data=True)
                chart.set_categories(Reference(ws, min_col=1, min_row=first, max_row=ws.max_row))
                chart.legend, chart.height, chart.width = None, 6, 14
                chart.y_axis.scaling.min = 0  # с нуля: иначе разница между группами кажется больше, чем есть
                ws.add_chart(chart, f"H{first - 2}")
                while ws.max_row < first + 12:  # место под график, чтобы он не налез на следующую таблицу
                    ws.append([None])  # пустой список строку не добавляет - нужна ячейка
        for title, items in (("Лучшие по просмотрам", analysis["top_views"]),
                             ("Лучшие по вовлечённости (среди постов с просмотрами выше медианы)",
                              analysis["top_engagement"])):
            ws.append([])
            ws.append([title])
            ws.cell(ws.max_row, 1).font = bold
            ws.append(["Текст", "Просмотры", "Вовлечённость", "Дата", "Ссылка"])
            for cell in ws[ws.max_row]:
                cell.font = bold
            for p in items:
                moment = published_at(p)
                ws.append([" ".join((p.get("text") or "").split())[:300], _views(p), engagement(p),
                           moment.date() if moment else None, p.get("permalink")])
                ws.cell(ws.max_row, 3).number_format = "0.00%"
                ws.cell(ws.max_row, 4).number_format = "DD.MM.YYYY"

    if growth is not None:
        ws = book.create_sheet("Рост")
        for col, width in zip("ABCDEFGH", (14, 9, 21, 10, 10, 21, 13, 4)):
            ws.column_dimensions[col].width = width
        followers_now = (account or {}).get("followers")
        ws.append([f"Рост аккаунта: подписчиков сейчас {followers_now if followers_now is not None else '-'}"])
        ws["A1"].font = title_font
        if account and account.get("error"):
            ws.append([f"Статистика профиля недоступна: {account['error']}"])
        ws.append(["Meta не отдаёт историю подписчиков - программа записывает их число при каждой выгрузке, "
                   "поэтому график подписчиков наполняется со временем."])
        ws.append([])
        ws.append(["Неделя с", "Постов", "Просмотры постов", "Лайков", "Ответов", "Просмотры профиля", "Подписчики"])
        for cell in ws[ws.max_row]:
            cell.font = bold
        first = ws.max_row + 1
        for w in growth:
            ws.append([w["week"], w["posts"], w["post_views"], w["likes"], w["replies"], w["profile_views"],
                       w["followers"]])
            ws.cell(ws.max_row, 1).number_format = "DD.MM.YYYY"
        last = ws.max_row
        if last >= first + 1:
            chart = LineChart()
            chart.title, chart.height, chart.width = "Просмотры по неделям", 8, 18
            chart.add_data(Reference(ws, min_col=3, min_row=first - 1, max_row=last), titles_from_data=True)
            chart.add_data(Reference(ws, min_col=6, min_row=first - 1, max_row=last), titles_from_data=True)
            chart.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
            ws.add_chart(chart, "I2")
        row = 2
        if followers:
            ws.cell(row, 28, "Подписчики по дням").font = bold
            for offset, (day, value) in enumerate(followers.items(), 1):
                ws.cell(row + offset, 28, date.fromisoformat(day)).number_format = "DD.MM.YYYY"
                ws.cell(row + offset, 29, value)
            if len(followers) > 1:
                chart = LineChart()
                chart.title, chart.height, chart.width, chart.legend = "Подписчики", 8, 18, None
                chart.add_data(Reference(ws, min_col=29, min_row=row + 1, max_row=row + len(followers)))
                chart.set_categories(Reference(ws, min_col=28, min_row=row + 1, max_row=row + len(followers)))
                ws.add_chart(chart, "I20")
        demographics = (account or {}).get("demographics") or {}
        names = {"country": "Страны", "city": "Города", "age": "Возраст", "gender": "Пол"}
        col = 31
        for key, rows in demographics.items():
            ws.cell(2, col, f"Подписчики: {names.get(key, key)}").font = bold
            for offset, (name, value) in enumerate(rows[:15], 1):
                ws.cell(2 + offset, col, name)
                ws.cell(2 + offset, col + 1, value)
            ws.column_dimensions[get_column_letter(col)].width = 18
            col += 3
    for ws in book.worksheets[1:]:  # при печати лист умещается по ширине страницы
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
        ws.page_setup.orientation = "landscape"
    path.parent.mkdir(parents=True, exist_ok=True)
    book.save(path)
    return path


def build_report(secrets, workspace: Path, llm_topics=None, llm_findings=None, progress=lambda text: None) -> dict:
    """Выгрузка постов + разбор + рост -> workspace/threads_posts.xlsx.

    Возвращает {"path", "posts", "account", "notes"}."""
    token = ThreadsAuth(secrets).token()
    progress("Выгружаю посты из Threads")
    posts = threads.fetch_posts_with_continuations(token)
    threads.save_posts(posts, workspace, table=False)
    progress("Собираю статистику профиля")
    try:
        user_id = json.loads(Path(secrets.threads_token_file).read_text(encoding="utf-8")).get("user_id") or "me"
    except (OSError, ValueError):
        user_id = "me"
    moments = [m for m in (published_at(p) for p in posts) if m]
    account = fetch_account(token, user_id, min(moments).date() if moments else None)
    followers = remember_followers(workspace, account.get("followers"))
    topics = {}
    if llm_topics is not None:
        try:
            progress("Размечаю темы постов")
            topics = classify_topics(llm_topics, posts, workspace)
        except Exception as exc:
            log.warning("Темы постов не размечены: %s", exc)
    analysis = analyse(posts, topics)
    growth = weekly(posts, account.get("views_by_day", {}), followers)
    notes: list[str] = []
    if llm_findings is not None:
        try:
            progress("Пишу выводы")
            notes = findings(llm_findings, analysis, growth)
        except Exception as exc:
            log.warning("Выводы не написаны: %s", exc)
    path = write_workbook(workspace / "threads_posts.xlsx", posts, analysis, growth, account, followers, notes)
    log.info("Отчёт Threads: %d постов, подписчиков %s, %s", len(posts), account.get("followers"), path)
    return {"path": path, "posts": posts, "account": account, "notes": notes}


def summary(report: dict) -> str:
    """Коротко для окна программы, консоли и Telegram."""
    followers = report["account"].get("followers")
    lines = [f"Выгружено постов: {len(report['posts'])}"
             + (f", подписчиков: {followers}" if followers is not None else "")]
    if report["account"].get("error"):
        lines.append(f"Статистика профиля: {report['account']['error']}")
    if report["notes"]:
        lines += ["", "Выводы:"] + [f"• {note}" for note in report["notes"]]
    return "\n".join(lines)


def report_llms(settings):
    """Дешёвые модели для отчёта: темы - самая дешёвая, выводы - средняя. Без ключа Claude - None."""
    try:
        import anthropic

        from .llm import LLM, CostLedger

        client, ledger = anthropic.Anthropic(), CostLedger()
        return (LLM(settings.llm.model_for("metadata"), client, ledger, "metadata"),
                LLM(settings.llm.model_for("critic"), client, ledger, "critic"))
    except Exception as exc:
        log.info("Claude недоступен - отчёт без тем и выводов: %s", exc)
        return None, None

