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
# Случайные и устаревшие отзывы (DEC-W65): форумы, Reddit, Яндекс, единичные комментарии «одного автора»,
# рассказы до 2024 года и про 1980–1990-е — не говорят о школе сегодня.
STALE = re.compile(r"форум|forum|reddit|яндекс|talesmag|travelask|topcyprus|alumni\.net|один автор|другой автор|назвавш|представивш|"
                   r"рассказ одной семьи|конкретный рассказ|эти рассказы|давние|исторический опыт|исторический каталог|unhcr|"
                   r"\b(в|от|за|до)\s+(\w+\s+)?20(0\d|1\d|2[0-3])\s+год|\b20(0\d|1\d)[–-]20\d\d|19[89]\d[–-]19\d\d|1990-х|thales 2022|"
                   r"в 20(1\d|2[0-3])\b(?! было)", re.I)
SENT = re.compile(r"(?<=[.!?»)])\s+(?=[A-ZА-ЯЁ\[«(])")


# В разделах отзывов и результатов оставляем только то, что полезно читателю (DEC-W65):
# оценки с числом голосов от 10, награды и результаты экзаменов, инспекции, содержательные свежие отзывы родителей и учеников.
REVIEW_HEAD = re.compile(r"Результат|Отзыв|Опыт|Успеваемост|Рейтинг|Инспекц|Реальный|Независимый|Личный опыт|Аккредитац", re.I)
RATING = re.compile(r"\d,\d/5\s+(?:по|на|из)\s+(\d+)")
GOOD = re.compile(r"thales|kangourou|олимпиад|isi\b|инспектор|excellent|диплом|bac\b|brevet|сдавш|результат[аыов]* (?:внешних|экзамен|ib)|"
                  r"junior achievement|место в|золот|серебр|бронз|награ|pearson|ib dp|средний балл|"
                  r"родител|бывший ученик|в сообщениях|в отзыве|жалоб|авторы", re.I)
COMMENT = re.compile(r"^(?:Это|Эта|Эти|Этого|Для сравнения|Для семьи|Для пансиона|Для ребёнка|Со слов|Первичные|У агрегаторов|Отзывы показывают|"
                     r"Опыт самого|Часть остальных|Авторизация программ)|нашёл|нельзя|может|могут|не дают|не даёт|не показывает|ограниченн|"
                     r"неподтверждённ|непроверенн|без подтвержд|без надёжн|туристическ|общей карточки|общего адреса|общий массив|мало проверяемых|"
                     r"без размера|без числа|не указаны|расходится|по его наблюдению|при одном|включая услуги вне|дата замера", re.I)


def review_ok(x):
    m = RATING.search(x)
    if m and int(m.group(1)) < 10:
        return False
    if COMMENT.search(x):
        return False
    return bool(m) or bool(GOOD.search(x))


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
        kept = [x for x in SENT.split(para.strip()) if not HEDGE.search(x) and not STALE.search(x) and (not in_review or review_ok(x))]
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
            f.write("\n".join(fm) + "\n\n" + opla(m["slug"], clean(body).strip()) + "\n")
    print(f"карточек: {len(meta)}")


if __name__ == "__main__":
    main()
