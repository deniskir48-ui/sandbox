#!/usr/bin/env python3
"""Каталог школ (DEC-W61): карточки src/content/schools/<slug>.md из исследования владельца (.docx → Markdown)
и краткой таблицы для плиток.

    pandoc <документ>.docx -t gfm --wrap=none -o schools.gfm.md
    python3 scripts/import-schools-doc.py schools.gfm.md meta.py opinions.json

schools.gfm.md — документ «Частные школы Кипра», одна карточка = раздел «# Название — место».
meta.py      — список M: номер карточки i (или [(номер, подзаголовок), ...] для школы из нескольких ступеней/кампусов), slug, name, city (фильтр), area, ages, lang, prog, fee, site, reg/status.
opinions.json — {slug: [{"kind": "author"|"parents", "text": "..."}]} — личное мнение из статьи владельца.
Текст карточки переносится как есть (ссылки на источники сохраняются), убирается только оформление Google Docs.
Повторный запуск перезаписывает файлы — правки вносить в исходный документ или сюда.
"""
import json, os, re, sys, runpy

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "content", "schools")
q = lambda v: json.dumps(v, ensure_ascii=False)


# Исследовательские оговорки («не найдено», «не подтверждено», «снижает надёжность», «остаются неизвестными»)
# читателю не нужны (DEC-W63): такие предложения убираются, в карточке остаются факты со ссылками.
HEDGE = re.compile(r"не найден|не нашл|не нашёл|не подтвержд|неизвестн|не удалось|надёжност|нельзя надёжно|нельзя использовать|нельзя оценить|"
                   r"не переносятся|публично не|независимо не|остают|при проверке|не ясн|требует подтвержд|открытым вопросом|стоит уточнять|"
                   r"нужно уточнить|нужно запросить|имеет смысл|проверить по открытым|ограниченными проверяемыми|не установ|не раскрыв|"
                   r"не позволяет|не даёт оснований|косвенн|снижает|конкретный опыт одно|не подтверждают|исторический и не|в годовом пересчёте|"
                   r"следует сверить|важно сверить|сверить фактическ|нужно проверить|стоит проверить|предстоит|остаётся вопрос|"
                   r"отзывов нет|практически важн|сверены с|сверен со|взята сумма|для расчёта|при сравнении|при расчёте|не опубликован|"
                   r"открытый инспекционный|публичных отзывов|подробных отзывов|не обнаружен|отсутствуют тексты|в карточке отсутству|"
                   r"оценки нет|рейтинга нет|не показывает рейтинг|содержательн|описание на той же странице|в описании той же|не дал|это личный рассказ|отдельной разбивки|требуют отдельн|это опыт одно|уточня|уточнить|полезно|важнее всего проверить|важно получить|ключевые документы перед|"
                   r"не отнесен|открытый вопрос|стоит сверить|нужно сверить|нужно уточн|стоит уточн|важен письменный|не совпадает|сверить для|полезно запросить|противоречив|в тексте карточки|в каталогах встречаются|не относятся к", re.I)
# Отзывы до 2024 года (DEC-W65): рассказы, датированные 2023 годом и раньше, и про 1980–1990-е — в разделах отзывов убираются.
STALE = re.compile(r"\b(?:19\d\d|20(?:0\d|1\d|2[0-3]))\b|1990-х|давн|старых комментари|лет назад", re.I)
# Год 2024–2026 рядом со старым («2008–2025») — не повод убирать; старым считается отзыв, где нет свежего года.
FRESH = re.compile(r"\b202[4-9]\b")
SENT = re.compile(r"(?<=[.!?»)])\s+(?=[A-ZА-ЯЁ\[«(])")


# Комментарии исследователя о надёжности и смысле данных (DEC-W66): «Эти результаты подтверждают отдельные выступления»,
# «У агрегаторов могут совпадать исходные отзывы», «Независимого замера наполняемости нет» — убираются везде.
COMMENTARY = re.compile(r"^(?:Это|Эта|Эти|Этого|Этот|Для сравнения|Для семьи|Для пансиона|Для ребёнка|Для перевода|Для подростка|Со слов|Первичные|"
                        r"У агрегаторов|Отзывы показывают|Опыт самого|Часть остальных|Авторизация программ|Такие|Поэтому|Однако|При этом)\b|"
                        r"независим\w* (?:замер|оценк|подтвержд|статистик|данн|отчёт|рейтинг|рассказ|истори|свидетельств|результат)\w*[^.]* нет|"
                        r"\bнет\b[^.]*независим|нельзя|\bмож(?:ет|но|ут) (?:совпад|включ|отлича|быть|относ|опира)|не даё?т|не позволя|"
                        r"ограниченн\w* провер|без подтвержд|без надёжн|общий массив|мало проверяемых|по его наблюдению|при одном отзыв|"
                        r"включая услуги вне|дата замера|расходится|непроверенн|неподтверждённ|подтверждают отдельн|подтверждает участие|"
                        r"характеризует выступление|подтверждённый отдельный|отдельные выступления|не характеризу|не отражает|не говорит о|"
                        r"важн|стоит учитывать|следует учитывать|требует осторожн|с осторожност|строки нет|не подтвердил|отсутству|не устанавлива|"
                        r"смешива|сверк|требуют подтвержд|нужно сверять|следует провер|следует читать|лучше ориентир|лучше использ|для бюджета|"
                        r"для точной|нужны точные|не использую|не добавлен|не включен|не смог|не публикует|не показыва|не приводит|не указан|"
                        r"отзывов (?:о \w+ )?нет|подтверждения длительност|разные стороны|число работ|точную дату|причину отличия|первичный источник|"
                        r"подтверждённ\w* (?:цен|открыт)|публичного разбора|без сумм|открытые вопросы|могут включать|могут увеличить|"
                        r"бизнес-реестр|одноимённ|сведения работодателя|^Они |относится к 2024/25|применимость|проверены авторизации|"
                        r"прямо не|сам по себе|ориентиры прошлого|выборк|рассматривается отдельно|ещё привязана|контактом на домене|"
                        r"с пометкой (?:министерских|данных)|со ссылкой на (?:данные|министерство|минобразования)|ссылаясь на|опорой на|"
                        r"каталог одновременно|сторонняя справка|не ясн|без ясного|как ориентир|ориентировочно|внешних каталога|"
                        r"повторяет тарифы|более ранней доступной|а не разрешение|в таблице нет|подтверждается\.$|"
                        r"нет отзывов|не давал|долгосрочных результатов|а в этом документе|нет в проверенных|подтверждения для|более низкие сборы|"
                        r"не дают независим|расходятся|нужно подтвержд|публичной суммы|отличающиеся сборы|только для year|часто показывают|"
                        r"следует подтверд|маркирует|совпадают по основным|актуального расписания|как считает|данные школы о масштабах|"
                        r"каталог относит|трафик", re.I)


# Разделы отзывов и результатов: в них убираются отзывы до 2024 года.
REVIEW_HEAD = re.compile(r"Результат|Отзыв|Опыт|Успеваемост|Рейтинг|Инспекц|Реальный|Независимый|Личный опыт|Аккредитац", re.I)


def stale(x):
    return bool(STALE.search(x)) and not FRESH.search(x)


def reader(md):
    out, skip, in_review = [], 0, False
    for para in re.split(r"\n\s*\n", md):
        # Разделы «Для семьи» — советы, что ещё уточнить у школы; в каталоге их нет.
        if para.startswith("#"):
            lvl = len(para) - len(para.lstrip("#"))
            if skip and lvl > skip:
                continue
            skip = lvl if para.lstrip("#").strip().startswith("Для семьи") else 0
            in_review = bool(REVIEW_HEAD.search(para))
            if skip:
                continue
        elif skip:
            continue
        if para.lstrip().startswith(("#", "- ", "* ", "|", ">")):
            out.append(para)
            continue
        kept = [x for x in SENT.split(para.strip()) if not HEDGE.search(x) and not COMMENTARY.search(x) and not (in_review and stale(x))]
        if kept:
            out.append(" ".join(kept))
    # Заголовок, после которого ничего не осталось, тоже убирается.
    res = []
    for i, para in enumerate(out):
        nxt = out[i + 1] if i + 1 < len(out) else None
        lvl = len(para) - len(para.lstrip("#")) if para.startswith("#") else 0
        if lvl and (nxt is None or (nxt.startswith("#") and len(nxt) - len(nxt.lstrip("#")) <= lvl)):
            continue
        res.append(para)
    return "\n\n".join(res)


# В части карточек разделы начинаются словами абзаца («Статус и программа. …») — делаем из них подзаголовки.
LEAD = re.compile(r"^((?:Статус|Программа|Стоимость|Цена|Отзывы|Результаты|Поступление|Для семьи)[^.\[\]]{0,45})\.\s+", re.M)


# Награды Pearson (OPLA): буклет Europe 2024 — экзамены Pearson Edexcel в сессиях октябрь/ноябрь 2023, январь 2024, май/июнь 2024.
# В документе фразы про номера экзаменационных центров непонятны читателю — заменяются одной понятной (DEC-W64).
OPLA_URL = "https://www.pearson.com/content/dam/one-dot-com/one-dot-com/international-schools/pdfs/why-choose-Pearson/OPLA-Booklets/OPLA-Europe.pdf"
OPLA = {"english-school-nicosia": (19, 16), "gc-school-of-careers": (11, 11), "american-academy-nicosia": (10, 10), "american-academy-larnaca": (9, 8),
        "ims-private-school": (5, 4), "the-junior-and-senior-school": (5, 5), "foleys-school": (4, 4), "grammar-school-nicosia": (3, 3),
        "american-academy-limassol": (2, 2), "grammar-school-limassol": (2, 2), "heritage-private-school": (2, 2), "med-high": (2, 1),
        "st-marys-school-limassol": (1, 1), "international-school-of-paphos": (1, 1), "tlc-private-school": (1, 1), "xenion": (1, 1)}


# Точечные правки текста документа по сведениям владельца (DEC-W67).
TEXT_FIX = {"ims-private-school": [("обычно 15–18 лет", "примерно с 14 до 18 лет")]}


def plural(n, a, b, c):
    return a if n % 10 == 1 and n % 100 != 11 else b if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else c


def opla(slug, md):
    paras = []
    for para in re.split(r"\n\s*\n", md):
        if not para.startswith("#"):
            para = " ".join(t for t in SENT.split(para) if "OPLA" not in t and "Pearson Learner" not in t)
        if para.strip():
            paras.append(para)
    md = "\n\n".join(paras)
    if slug in OPLA:
        a, l = OPLA[slug]
        who = "" if a == l else f" ({l} {plural(l, 'ученик', 'ученика', 'учеников')})"
        md += (f"\n\n## Награды Pearson\n\nУченики школы получили {a} {plural(a, 'награду', 'награды', 'наград')} "
               f"Outstanding Pearson Learner Awards{who} за экзамены 2023/24. Эти награды Pearson даёт за лучшие результаты "
               f"экзаменов Pearson Edexcel — International GCSE, A Level и других — в стране или в мире. "
               f"[Список наград Pearson, Европа 2024]({OPLA_URL}).")
    return md


def heads(md):
    return LEAD.sub(lambda m: f"## {m.group(1)}\n\n", md)


def clean(md):
    md = re.sub(r"\[<u>(.*?)</u>\]\(", r"[\1](", md)
    md = re.sub(r"(?m)^Независимый результат: в ", "В ", md)
    md = re.sub(r",? без (?:размера группы|числа сдававших)", "", md)
    md = re.sub(r"</?u>", "", md)
    return reader(md).strip() + "\n"


def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    doc = open(sys.argv[1], encoding="utf-8").read()
    meta = runpy.run_path(sys.argv[2])["M"]
    opinions = json.load(open(sys.argv[3], encoding="utf-8"))
    cards = re.split(r"\n(?=# )", doc)[1:]
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):  # каталог целиком из документа: старые файлы удаляются
        if f.endswith(".md"):
            os.remove(os.path.join(OUT, f))
    for m in meta:
        # Школа из нескольких ступеней/кампусов в одном городе — одна карточка, части под своими подзаголовками.
        parts = m["i"] if isinstance(m["i"], list) else [(m["i"], None)]
        bodies, addresses, phones = [], [], []
        extra = m.get("addr")
        extra = extra if isinstance(extra, list) else [extra] * len(parts)
        for n, (idx, label) in enumerate(parts):
            title, body = cards[idx].split("\n", 1)
            body = body.strip()
            first, _, rest = body.partition("\n\n")
            if first.startswith("Проверено"):  # «Проверено 29 ноября 2026 · адрес · телефон»
                bits = [b.strip() for b in first.split("·")[1:]]
                a = next((b for b in bits if "+357" not in b), None)
                ph = next((b for b in bits if "+357" in b), None)
                if a: addresses.append(f"{label}: {a}" if label else a)
                if ph: phones.append(f"{label}: {ph}" if label else ph)
                body = rest
            elif extra[n]:  # адрес из таблицы, если в карточке нет строки «Проверено · адрес · телефон»
                addresses.append(f"{label}: {extra[n]}" if label else extra[n])
            body = heads(body)
            if label:
                body = f"## {label}\n\n" + re.sub(r"^## ", "### ", body, flags=re.M)
            bodies.append(body)
        address = "; ".join(addresses) or None
        phone = "; ".join(phones) or None
        body = "\n\n".join(bodies)
        title = "# " + " + ".join(cards[idx].split("\n", 1)[0][2:].strip() for idx, _ in parts)
        fm = ["---", f"name: {q(m['name'])}", "status: published", f"city: {q(m['city'])}", f"area: {q(m['area'])}"]
        for k, key in (("address", address), ("phone", phone)):
            if key:
                fm.append(f"{k}: {q(key)}")
        for k, key in (("ages", "ages"), ("language", "lang"), ("programme", "prog"), ("fee", "fee"), ("website", "site")):
            if m.get(key):
                fm.append(f"{k}: {q(m[key])}")
        for k in ("age_min", "age_max", "programmes", "languages", "fee_min", "fee_max"):  # переопределения для фильтров (DEC-W68)
            if k in m:
                fm.append(f"{k}: {json.dumps(m[k], ensure_ascii=False)}")
        fm.append(f"registered: {'true' if m.get('reg', True) else 'false'}")
        if m.get("status"):
            fm.append(f"status_note: {q(m['status'])}")
        fm.append("verified_at: 2026-11-29")
        ops = opinions.get(m["slug"], [])
        if ops:
            fm.append("opinions:")
            for o in ops:
                fm += [f"  - kind: {o['kind']}", f"    text: {q(o['text'])}"]
        fm.append(f"# Карточка «{title[2:].strip()}» из исследования владельца «Частные школы Кипра» (проверено 29.11.2026).")
        fm.append("---")
        with open(os.path.join(OUT, f"{m['slug']}.md"), "w", encoding="utf-8") as f:
            text = opla(m["slug"], clean(body).strip())
            for old, new in TEXT_FIX.get(m["slug"], []):
                text = text.replace(old, new)
            f.write("\n".join(fm) + "\n\n" + text + "\n")
    print(f"карточек: {len(meta)}")


if __name__ == "__main__":
    main()
