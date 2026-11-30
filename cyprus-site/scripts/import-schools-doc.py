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


def clean(md):
    md = re.sub(r"\[<u>(.*?)</u>\]\(", r"[\1](", md)
    md = re.sub(r"</?u>", "", md)
    return md.strip() + "\n"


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
        for idx, label in parts:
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
            f.write("\n".join(fm) + "\n\n" + clean(body))
    print(f"карточек: {len(meta)}")


if __name__ == "__main__":
    main()
