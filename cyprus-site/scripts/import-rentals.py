#!/usr/bin/env python3
"""Прокаты авто для Гида (DEC-W74): таблица владельца (лист «Прокаты») -> src/content/rentals/<slug>.yaml.

    python3 scripts/import-rentals.py import/prokaty-2026-12-01.xlsx

Тексты ячеек переносятся как есть. Для фильтров из них выводятся коды (города, аэропорты, срок, карта);
их можно поправить вручную в YAML полями city_codes, airport_codes, short_term, monthly, no_credit_card_ok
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


def codes(r):
    # Агрегаторы идут отдельным блоком под списком: их условия зависят от выбранного проката, поэтому кодов для фильтров нет.
    if r['type'] == 'Агрегатор':
        return {'city_codes': [], 'airport_codes': [], 'short_term': False, 'monthly': False, 'no_credit_card_ok': False}
    cities = str(r['cities'] or '')
    city = [c for c, rx in CITY if re.search(rx, cities)]
    # Аэропорт — до «;»: дальше пояснения («встреча в Ларнаке с передачей машины на северной стороне» — это не выдача в Ларнаке).
    air = str(r['airports'] or '').split(';')[0]
    airport = [c for c, rx in (('larnaca', r'Ларнак'), ('paphos', r'Пафос'), ('ercan', r'Эрджан')) if re.search(rx, air)]
    day, month, long_ = (str(r[k] or '') for k in ('day', 'month', 'long_term'))
    short = day.startswith('да') or bool(re.search(r'минимальн|от \d|онлайн от', day))
    yes = lambda t: t.startswith('да') or bool(re.search(r'от \d+ (дн|месяц)|подписка|скидка от|по запросу|до 12 месяцев', t))
    monthly = yes(month) or yes(long_)
    nocc = str(r['no_credit_card'] or '').startswith('да')
    return {'city_codes': city, 'airport_codes': airport, 'short_term': short, 'monthly': monthly, 'no_credit_card_ok': nocc}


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
        rec = {'name': str(r['name']).strip(), 'status': 'published', 'order': i + 1}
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
        rec.update(codes(r))
        with open(f'{OUT}/{s}.yaml', 'w') as f:
            yaml.safe_dump(rec, f, allow_unicode=True, sort_keys=False, width=200)
    print(f'{OUT}: {len(seen)} прокатов' + (f', вручную: {len(keep)}' if keep else ''))


if __name__ == '__main__':
    main(sys.argv[1])
