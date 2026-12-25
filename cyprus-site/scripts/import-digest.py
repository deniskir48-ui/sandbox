#!/usr/bin/env python3
"""Импорт недели из рабочей таблицы «Афиша Кипра · … · полный отбор для воскресного дайджеста» (.xlsx).

    python3 scripts/import-digest.py import/afisha-digest.xlsx scripts/week-fixes/2026-11-23.json [--dry-run]

Один файл вместо двух (DEC-W46): события, приоритеты и пометки берутся из листа «Все события».
Раскладка определяется по строке заголовков (3-я строка):
  до 23.11: Приоритет | Когда | Город / место | Событие | Что будет | Ссылка | В пост? | Проверка | Замечания;
  с 30.11:  Приоритет | В пост? | Когда | Город / место | Событие | Что будет | Цена | Тип мероприятия |
            Для кого / язык | Информация / билеты | Проверка | Примечания (DEC-W58) — отсюда ещё цена,
            язык и подсказка вида события. Лист «Нужно уточнить» в импорт не входит: это кандидаты,
            которые сам составитель не включил в основную афишу.
Рождественские — те, что есть и в листе «Рождество — полный список» (с 30.11 — «Рождество»): получают метку christmas и вид
(парк, деревня, огни, ярмарка, другое) по правилам scripts/import-christmas.py.

Перед импортом каждое событие сверяется со своей страницей; решения проверки лежат в файле правок
(scripts/week-fixes/<понедельник>.json):
  skip  — строка не публикуется (уже на сайте, дубль, не подтверждено), с причиной;
  merge — строка сводится в карточку другой строки (тот же спектакль в другие дни, часть праздника);
  set   — поля, исправленные по странице события (город, время, даты, сеансы, описание таблицы…).
          when — целиком новая строка «Когда» (в формате таблицы), если в ней ошиблись днём или часами;
«Замечания» и «Проверка» — внутренние пометки редактора, на сайт не попадают (только в комментарий файла).
Файлы помечаются «# week-import»; повторный импорт их обновляет, ручные и собранные со страниц поля
(описание, адрес, цена, язык…) сохраняются (import-christmas.keep_manual). Подробности со страниц событий
дописывает scripts/enrich-apply.py; карта «строка → файл» сохраняется рядом с таблицей (*.map.json).
"""
import datetime, importlib.util, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "content", "events")


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), os.path.join(HERE, name + ".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


week, xmas, afisha = load("import-week"), load("import-christmas"), load("import-afisha")
q, slugify, link, parse_when = xmas.q, xmas.slugify, xmas.link, xmas.parse_when
MARK = week.MARK
SHEET, XMAS_SHEETS = "Все события", ("Рождество — полный список", "Рождество", "Праздники")
# Колонка «Тип мероприятия» (с 30.11) → вид события на сайте; «Детям» решают правила по названию.
TABLE_TYPES = {"Концерт": "concert", "Театр / шоу": "theatre", "Мастер-класс": "workshop", "Ярмарка / рынок": "festival",
               "Вечеринка": "party", "Встреча / лекция": "talk", "Кино / встреча": "cinema", "Выставка": "exhibition",
               "Спорт": "sport", "Стендап": "standup", "Природа / экскурсия": "tour", "Праздник / фестиваль": "festival",
               "Фестиваль / концерт": "festival", "Еда / дегустация": "festival", "Концерт / ужин": "concert"}
# С 07.12 подписи в колонке другие и составные («Лекция / встреча», «Вечеринка / Концерт / музыка», «Выставка / искусство / Рождество»):
# берём первое понятное слово слева направо. Иначе вид угадывался по описанию («afterparty» → вечеринка у лекции Хакамады).
TABLE_WORDS = [("концерт", "concert"), ("музык", "concert"), ("театр", "theatre"), ("шоу", "theatre"), ("мастер-класс", "workshop"),
               ("ярмарк", "festival"), ("рынок", "festival"), ("вечеринк", "party"), ("лекци", "talk"), ("встреч", "talk"),
               ("бизнес", "talk"), ("нетворкинг", "talk"), ("книжн", "talk"), ("кино", "cinema"), ("выставк", "exhibition"),
               ("искусств", "exhibition"), ("спорт", "sport"), ("занятие", "sport"), ("стендап", "standup"), ("комеди", "standup"),
               ("экскурси", "tour"), ("прогулк", "tour"), ("природ", "tour"), ("фестивал", "festival"), ("праздник", "festival"),
               ("еда", "festival"), ("дегустац", "festival"), ("танец", "concert"), ("дети", "kids")]


def table_type(label):
    if not label:
        return None
    if label in TABLE_TYPES:
        return TABLE_TYPES[label]
    for part in re.split(r"\s*/\s*", label.lower()):
        for word, t in TABLE_WORDS:
            if part.startswith(word) or word in part:
                return t
    return None


LANGS = [("русск", "русский"), ("греч", "греческий"), ("англ", "английский"), ("нидерл", "нидерландский")]
NO_PRICE = re.compile(r"не указан|не опубликован|не подтвержд|распродан|уточн|по условиям|по афише|^$", re.I)


MON = xmas.MONTHS
MON_FULL = {"янв": "января", "фев": "февраля", "мар": "марта", "апр": "апреля", "мая": "мая", "май": "мая", "июн": "июня", "июл": "июля",
            "авг": "августа", "сен": "сентября", "окт": "октября", "ноя": "ноября", "дек": "декабря"}


def all_dates(when, monday):
    """Все даты из «Когда»: «28–30 дек, 2–3 янв · 17:00», «21–23 дек · …\\n24, 27 дек · …», «28 дек – 3 янв · …» (22.12).
    Год — от понедельника недели: январь в декабрьской таблице — следующий год."""
    out = set()

    def day(d, mon):
        y = monday.year + (1 if monday.month - MON[mon] > 6 else -1 if MON[mon] - monday.month > 6 else 0)
        return datetime.date(y, MON[mon], int(d))
    for line in when.split("\n"):
        head = line.split("·")[0]
        m = re.search(r"(\d{1,2})\s+([а-я]{3})\S*\s*[–-]\s*(\d{1,2})\s+([а-я]{3})", head)
        if m and m.group(2) in MON and m.group(4) in MON:
            a, b = day(m.group(1), m.group(2)), day(m.group(3), m.group(4))
            while a <= b:
                out.add(a)
                a += datetime.timedelta(days=1)
            head = head[:m.start()] + head[m.end():]
        for m in re.finditer(r"((?:\d{1,2}(?:\s*[–-]\s*\d{1,2})?(?:\s*(?:,|и)\s*)?)+)\s+([а-я]{3})", head):
            if m.group(2) in MON:
                for a, b in re.findall(r"(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?", m.group(1)):
                    out |= {day(d, m.group(2)) for d in range(int(a), int(b or a) + 1)}
    return sorted(out)


def schedule(when, monday):
    """«Когда» → поля события: date, end_date, open_days (если есть пропуски), time/end_time, hours или sessions (22.12)."""
    days = all_dates(when, monday)
    if not days:
        return None
    lines = [l.strip() for l in when.split("\n") if l.strip()]
    parts = [l.partition("·") for l in lines]
    times = [p[2].strip() for p in parts]
    e = {"date": days[0].isoformat(), "end_date": None, "time": None}
    first = re.search(r"\d{1,2}:\d{2}", " ".join(times))
    if len(days) == 1:
        e["time"] = first.group(0).zfill(5) if first else None
        one = re.fullmatch(r"(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})", times[0]) if len(times) == 1 else None
        if one:
            e["end_time"] = one.group(2).zfill(5)
        elif len(re.findall(r"\d{1,2}:\d{2}", " ".join(times))) > 1:
            e["sessions"] = "; ".join(times)
        return e
    e["end_date"] = days[-1].isoformat()
    gaps = (days[-1] - days[0]).days + 1 != len(days)
    if gaps:
        e["open_days"] = [d.isoformat() for d in days]
    if gaps or len(lines) > 1:
        full = lambda s: re.sub(r"(\d)\s+([а-я]{3})\b", lambda m: f"{m.group(1)} {MON_FULL.get(m.group(2), m.group(2))}", s.strip())
        e["sessions"] = "; ".join(full(d) + (f", {t}" if t else "") for (d, _, _), t in zip(parts, times))
    elif first:
        e["hours"] = times[0]
    return e


def language_of(who):
    """«Взрослые · русский» → «русский»; «греч., англ. субтитры» → «греческий, английские субтитры».
    С 04.01.2027 язык пишут с большой буквы, кодами и в любом месте: «Русский · 6+», «Семьям · GR», «GR · титры EN, TR»."""
    who = re.sub(r"\bGR\b", "греч", re.sub(r"\bEN\b", "англ", re.sub(r"\bRU\b", "русск", who))).lower()
    lang = " · ".join(p for p in who.split(" · ") if any(k in p for k, _ in LANGS))
    if re.search(r"уточн|не указан|несуществ|у организатора", lang, re.I):
        return None
    m = re.search(r"субтитр|титры", lang)
    if m:
        main, _, sub = lang.partition(" · титры") if " · титры" in lang else lang.partition(",")
        names = [n for k, n in LANGS if k in main]
        return f"{', '.join(names)}, английские субтитры" if names and "англ" in sub else None
    names = [n for k, n in LANGS if k in lang]
    return ", ".join(names) or None


def layout(sheet):
    head = [str(c.value or "").strip() for c in sheet[3][:12]]
    if head[4:5] == ["Событие"]:  # с 30.11
        return dict(pr=0, when=2, place=3, title=4, what=5, price=6, ttype=7, who=8, link=9, check=10, note=11)
    return dict(pr=0, when=1, place=2, title=3, what=4, link=5, check=7, note=8)
# Поля, которые можно задать в правках, в порядке записи в файл (после summary).
EXTRA = ("open_days", "sessions", "hours", "end_time", "price", "language")


def type_of(title, what):
    return next((t for t, rx in week.EXTRA_TYPES + afisha.TYPES if re.search(rx, f"{title} {what}", re.I)), "other")


def best_type(title, what, label):
    """Вид события: правила по названию и описанию, как раньше; если они не узнали вид («other»), берём колонку
    таблицы. Колонка с 07.12 неточная (стендап там «фестиваль», прогулки — «фестиваль»), поэтому только как запасной вариант."""
    t = type_of(title, what)
    return t if t != "other" else (table_type(label) or "other")


def main():
    import openpyxl
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        sys.exit(__doc__)
    dry = "--dry-run" in sys.argv
    wb = openpyxl.load_workbook(args[0])
    fixes = json.load(open(args[1], encoding="utf-8"))
    skip, merge, sets = fixes.get("skip", {}), fixes.get("merge", {}), fixes.get("set", {})
    caption = str(wb[SHEET].cell(1, 1).value or "").strip()
    L = layout(wb[SHEET])
    xs = next((wb[n] for n in XMAS_SHEETS if n in wb.sheetnames), None)
    xmas_titles = {str(r[L["title"]].value).strip() for r in xs.iter_rows(min_row=4) if r[L["title"]].value} if xs else set()

    rows = {}
    for row in wb[SHEET].iter_rows(min_row=4):
        v = [str(c.value or "").strip() for c in row[:12]] + [""] * 12
        if v[L["title"]]:
            rows[str(row[0].row)] = ({k: v[i] for k, i in L.items()}, link(row[L["link"]]))

    # Понедельник недели — из имени файла правок; карта прошлого импорта хранит адреса: при повторном импорте они не меняются.
    monday = datetime.date.fromisoformat(re.search(r"\d{4}-\d{2}-\d{2}", os.path.basename(args[1])).group(0))
    map_path = os.path.splitext(args[0])[0] + ".map.json"
    known = json.load(open(map_path, encoding="utf-8")) if os.path.exists(map_path) else {}

    stats = {"создано": 0, "обновлено": 0, "сведено в другую карточку": 0, "не публикуется": 0, "не тронуто (ручной файл)": 0}
    mapping = {}
    for n, (v, url) in rows.items():
        if n in skip:
            stats["не публикуется"] += 1
            continue
        if n in merge:
            stats["сведено в другую карточку"] += 1
            continue
        pr, when, place, title, what, check, note = (v[k] for k in ("pr", "when", "place", "title", "what", "check", "note"))
        fix = dict(sets.get(n, {}))
        kind_fix = fix.pop("kind", None)  # вид рождественского события (christmas-other…), если правила по словам ошиблись
        when = fix.pop("when", when)  # даты и часы по программе организатора, если таблица ошиблась (в формате колонки «Когда»)
        sched = schedule(when, monday)
        if not sched:
            sys.exit(f"строка {n}: не разобрана дата «{when}»")
        if "date" in fix or "end_date" in fix:  # даты заданы правкой — расписание из таблицы к ним не относится
            sched = {"date": sched["date"], "end_date": sched["end_date"], "time": sched["time"]}
        city, _, venue = place.partition(" · ")
        e = {"title": title, **sched,
             "city": city, "venue": venue if venue and not re.search(r"уточн|^(Limassol|Nicosia|Larnaca|Paphos|Lemesos)$", venue, re.I) else None,
             "summary": week.clean(what).replace("семейский", "семейный").replace("Семейский", "Семейный"),
             "priority": int(pr[0]) if pr[:1].isdigit() else 3, "display_title": None, "type": None,
             "price": None if NO_PRICE.search(v.get("price", "")) else v.get("price"),
             "language": language_of(v.get("who", ""))}
        e.update(fix)
        url = fix.get("ticket_url") or url  # ссылка из таблицы не открывается — страница, по которой событие подтверждено
        if e["end_date"]:
            e["time"] = e["time"] if fix.get("time") else None  # у долгих событий время — в часах/сеансах
        christmas = title in xmas_titles
        kind, etype = xmas.kind_of(e["title"], what) if christmas else (None, type_of(e["title"], what))
        kind = kind_fix or kind
        slug_type = e["type"] or etype  # адрес файла — по прежнему правилу, чтобы не плодить дубли при повторном импорте
        if not christmas and etype != "kids":
            etype = best_type(e["title"], what, v.get("ttype"))
        # Рождественская неделя (21.12): у рождественских событий без своего вида (не парк, деревня, огни, ярмарка) вид — по названию
        # и описанию, как у остальных; иначе почти вся афиша недели становится «фестивалем». Метка christmas остаётся.
        if christmas and etype == "festival" and kind == "christmas-other" and not re.search(r"фестивал|festival", e["title"], re.I):
            etype = best_type(e["title"], what, v.get("ttype"))
        etype = e["type"] or etype
        slug = known.get(n, {}).get("id") or f"{slugify(e['title']) or slug_type}-{e['date']}"
        path = os.path.join(OUT, f"{slug}.yaml")
        existing = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if existing is not None and MARK not in existing:
            stats["не тронуто (ручной файл)"] += 1
            continue
        lines = [MARK, f"# Строка {n} листа «{SHEET}» таблицы «{caption}».",
                 f"# Проверка в таблице: {check}" if check else None,
                 f"# Замечание редактора: {note}" if note else None,
                 f"# Сведено сюда: строки {', '.join(k for k, t in merge.items() if str(t) == n)}" if any(str(t) == n for t in merge.values()) else None,
                 f"title: {q(e['title'])}",
                 f"display_title: {q(e['display_title'])}" if e["display_title"] else None,
                 "status: published", f"type: {etype}", f"priority: {e['priority']}",
                 f"date: {q(e['date'])}", f"end_date: {q(e['end_date'])}" if e["end_date"] else None,
                 f"time: {q(e['time'])}" if e["time"] else None,
                 f"city: {q(e['city'])}", f"venue: {q(e['venue'])}" if e["venue"] else None,
                 f"summary: {q(e['summary'][:200])}" if e["summary"] else None]
        for k in EXTRA:
            if e.get(k):
                lines.append(f"{k}: {json.dumps(e[k], ensure_ascii=False)}")
        lines += [f"ticket_url: {q(url)}", "sources:", f"  - title: {q('Источник из таблицы афиши')}", f"    url: {q(url)}"]
        if christmas:
            lines.append(f"tags: [christmas, {kind}]")
        if existing:
            # Расписание и цена всегда из таблицы и правок: старые значения не возвращаем.
            stale = r"^(open_days|sessions|hours|end_time|price):.*\n" if existing.count("week-import") and n in known else r"(?!x)x"
            lines = xmas.keep_manual(lines, re.sub(stale, "", existing, flags=re.M))
        stats["обновлено" if existing else "создано"] += 1
        mapping[n] = {"id": slug, "time": e["time"]}
        if not dry:
            with open(path, "w", encoding="utf-8") as f:
                f.write("\n".join(l for l in lines if l is not None) + "\n")
    if not dry:
        json.dump(mapping, open(map_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(("[dry-run] " if dry else "") + "; ".join(f"{k}: {v}" for k, v in stats.items()))


if __name__ == "__main__":
    main()
