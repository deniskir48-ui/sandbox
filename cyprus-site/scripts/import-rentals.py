#!/usr/bin/env python3
"""Прокаты авто для Гида (DEC-W74): таблица владельца (лист «Прокаты») -> src/content/rentals/<slug>.yaml.

    python3 scripts/import-rentals.py import/prokaty-2026-12-01.xlsx

Тексты ячеек переносятся как есть. Для фильтров из них выводятся коды (тип, город, срок, депозит);
их можно поправить вручную в YAML полями kind, city_codes, term, term_label, deposit_flag, checked
и закрепить ключом keep_manual: true — тогда повторный импорт файл не трогает.
Старые файлы без keep_manual удаляются, чтобы в Гиде не оставались прокаты, которых уже нет в таблице.
"""
import os, re, sys, glob
import openpyxl, yaml

OUT = 'src/content/rentals'
COLS = {
    'Название': 'name', 'Тип': 'type', 'Города': 'cities', 'Адрес офиса': 'office', 'Аэропорты': 'airports', 'Доставка': 'delivery',
    'Телефон': 'phone', 'WhatsApp / Telegram / Viber': 'messengers', 'Email': 'email', 'Сайт': 'website',
    'На день': 'day', 'На неделю': 'week', 'На месяц': 'month', 'Долгий срок': 'long_term', 'Возраст и стаж': 'age',
    'Права не из ЕС / МВУ': 'licence', 'Можно без кредитки': 'no_credit_card', 'Оплата': 'payment', 'Депозит': 'deposit',
    'Север': 'north', 'Русский язык': 'russian', 'Особенности': 'features', 'Отзыв автора': 'author_review',
    'Источники': 'sources', 'Проверено': 'verified',
}
# Совпадения из листа «Как читать»: одна и та же компания под двумя брендами.
NOTES = {
    'leos-car-rentals': 'Тот же оператор, что у CARWIZ: Dionysos Rent A Car Ltd.',
    'carwiz': 'Тот же оператор, что у Leos Car Rentals: Dionysos Rent A Car Ltd.',
}
CITY = [('limassol', r'Лимассол'), ('larnaca', r'Ларнак'), ('nicosia', r'Никоси(?!я \(север)'), ('paphos', r'Пафос|Корал-Бэй|Полис|Лачи'),
        ('east', r'Айя-Нап|Протарас|Паралимни'), ('north', r'Фамагуст|Искеле|Long Beach|Кирени|Никосия \(север')]


def slug(name):
    s = re.sub(r'\s*\(.*?\)', '', name).lower().replace('&', ' and ').replace('.com', '')
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def empty(v):
    return v is None or str(v).strip() in ('', '-', 'None')


# Тип для фильтра (решение владельца, DEC-W75): сеть, местный, каршеринг. Частные прокаты и прокаты на севере — местные;
# «Помесячно и лизинг» — по компании: Hertz Flex Drive и Getmancar (головной офис в Берлине) — сети, остальные местные.
KIND = {'Сеть': 'network', 'Местный прокат': 'local', 'Частный прокат': 'local', 'Север': 'local', 'Каршеринг': 'carsharing', 'Помесячно и лизинг': 'local'}
KIND_FIX = {'hertz-flex-drive': 'network', 'getmancar': 'network'}
# «Проверено лично»: прокаты, которыми автор пользовался сам (в таблице «Отзыв автора: да») и RideNow (слова владельца).
CHECKED = {'ridenow'}
# Депозит, где текст ячейки не читается однозначно: Lanarent без депозита только для младшего класса; Camel без депозита на сутки и неделю.
DEPOSIT_FIX = {'lanarent': 'yes', 'camel-car-hire': 'no'}


def term(r):
    """Минимальный срок аренды: группа для фильтра и подпись плашки."""
    day = str(r.get('day') or '')
    if 'поминутно' in day:
        return 'minutes', 'От нескольких минут'
    if r['type'] == 'Помесячно и лизинг' and not day.startswith('да'):
        return 'long', 'Только долгий срок'
    if day.startswith('нет'):
        return 'month', 'От месяца'
    # «от 3 дней (короче по другому тарифу)», «1 день с доплатой» — короче тоже можно, значит от дня.
    if re.search(r'доплат|надбавк|другому тарифу', day):
        return 'day', 'От дня'
    m = re.search(r'(?:от|за) (\d+(?:–\d+)?) (дн|сут)', day)
    if m:
        return 'day', f"От {m.group(1)} {'суток' if m.group(2) == 'сут' else 'дней'}"
    return 'day', 'От дня'


def deposit(s, r):
    d = str(r.get('deposit') or '').strip()
    if s in DEPOSIT_FIX:
        return DEPOSIT_FIX[s]
    if not d or re.match(r'не указан|не опубликован|уточнять', d):
        return ''
    if re.match(r'без депозита|обычно нет', d) or 'депозит не нужен' in d:
        return 'no'
    return 'yes'


def codes(s, r):
    # Агрегаторы — отдельный тип в фильтре (DEC-W76). Работают по всему югу Кипра («весь Кипр» в таблице); в «Север» не входят:
    # машины с юга, выезд на север обычно ограничен (решение владельца 04.12); срок и депозит
    # зависят от выбранного проката, поэтому в фильтрах срока и депозита их нет (видны при «Любой»).
    if r['type'] == 'Агрегатор':
        return {'kind': 'aggregator', 'city_codes': [c for c, _ in CITY if c != 'north'], 'term': '', 'term_label': 'Зависит от проката', 'deposit_flag': '', 'checked': False}
    t, label = term(r)
    return {'kind': KIND_FIX.get(s, KIND[r['type']]), 'city_codes': [c for c, rx in CITY if re.search(rx, str(r['cities'] or ''))],
            'term': t, 'term_label': label, 'deposit_flag': deposit(s, r),
            'checked': s in CHECKED or str(r['author_review'] or '').strip() == 'да'}


def main(src):
    ws = openpyxl.load_workbook(src)['Прокаты']
    rows = list(ws.iter_rows(values_only=True))
    head = [COLS[h] for h in rows[0]]
    os.makedirs(OUT, exist_ok=True)
    keep = set()
    for f in glob.glob(f'{OUT}/*.yaml'):
        if (yaml.safe_load(open(f)) or {}).get('keep_manual'):
            keep.add(os.path.basename(f)[:-5])
        else:
            os.remove(f)
    seen = set()
    for i, row in enumerate(rows[1:]):
        r = dict(zip(head, row))
        if empty(r['name']):
            continue
        s = slug(r['name'])
        assert s not in seen, s
        seen.add(s)
        if s in keep:
            continue
        # Имя контакта в скобках («FreshCar (Стас)») в название не идёт: решение владельца.
        rec = {'name': re.sub(r'\s*\(.*?\)\s*$', '', str(r['name'])).strip(), 'status': 'published', 'order': i + 1}
        for k in head:
            if k in ('name', 'author_review', 'sources'):
                continue
            if not empty(r[k]):
                # Прямые кавычки → «ёлочки», как во всех текстах сайта.
                rec[k] = re.sub(r'"([^"]+)"', r'«\1»', str(r[k]).strip())
        rec['author_review'] = str(r['author_review'] or '').strip() == 'да'
        rec['sources'] = [x.strip() for x in str(r['sources'] or '').split(';') if x.strip()]
        if s in NOTES:
            rec['note'] = NOTES[s]
        rec.update(codes(s, r))
        with open(f'{OUT}/{s}.yaml', 'w') as f:
            yaml.safe_dump(rec, f, allow_unicode=True, sort_keys=False, width=200)
    print(f'{OUT}: {len(seen)} прокатов' + (f', вручную: {len(keep)}' if keep else ''))


if __name__ == '__main__':
    main(sys.argv[1])
