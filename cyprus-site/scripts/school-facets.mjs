/**
 * Признаки школы для фильтров каталога (DEC-W68): возраст от–до, программы, языки обучения, плата в год.
 * Считаются из полей карточки (ages, programme, language, fee); при необходимости переопределяются в шапке файла школы:
 * age_min, age_max, programmes: [...], languages: [...], fee_min, fee_max.
 * Плата в месяц × 10 (учебный год), за четверть × 3. Фильтр по цене относит школу к одной группе по fee_max — плате за самый дорогой класс. Берётся первый диапазон в строке («€6 500–9 650 (IB — доплата …)» → 6 500–9 650).
 */
export const PROGRAMS = [
  ['british', 'Британская (IGCSE, A Level)'], ['ib', 'IB'], ['american', 'Американская'], ['greek', 'Греческая государственная'],
  ['russian', 'Российская'], ['french', 'Французская'], ['ukrainian', 'Украинская'], ['montessori', 'Монтессори и Вальдорф'],
];
export const LANGS = [['en', 'Английский'], ['el', 'Греческий'], ['ru', 'Русский'], ['fr', 'Французский'], ['uk', 'Украинский']];
// Границы подобраны так, чтобы школы делились на группы примерно поровну (по плате за самый дорогой класс): 12 / 10 / 12 / 10 на 30.11.2026.
export const PRICES = [['0-7500', 'до €7 500'], ['7500-9000', '€7 500–9 000'], ['9000-11000', '€9 000–11 000'], ['11000-99999', 'от €11 000']];

const num = (t) => Number(t.replace(/[\s ]/g, ''));
export function facets(s) {
  const ages = (s.ages || '').match(/(\d+(?:,\d+)?)\s*[–-]\s*(\d+)/);
  const ageMin = s.age_min ?? (ages ? Number(ages[1].replace(',', '.')) : null);
  const ageMax = s.age_max ?? (ages ? Number(ages[2]) : null);
  const p = `${s.programme || ''} ${s.name}`;
  const prog = s.programmes ?? [
    /IGCSE|GCSE|A Level|британск|Cambridge|английская программа|iPrimary/i.test(p) && 'british',
    /\bIB\b/.test(p) && 'ib',
    /американск/i.test(p) && 'american',
    /государственная программа/i.test(p) && 'greek',
    /программа РФ/i.test(p) && 'russian',
    /французск/i.test(p) && 'french',
    /украинск/i.test(p) && 'ukrainian',
    /Montessori|Монтессори|Waldorf/i.test(p) && 'montessori',
  ].filter(Boolean);
  const l = s.language || '';
  const lang = s.languages ?? [/англ/i.test(l) && 'en', /греч/i.test(l) && 'el', /рус/i.test(l) && 'ru', /франц/i.test(l) && 'fr', /украин/i.test(l) && 'uk'].filter(Boolean);
  let feeMin = s.fee_min ?? null, feeMax = s.fee_max ?? null;
  if (feeMin == null && s.fee) {
    const m = s.fee.match(/€\s?(\d[\d\s ]*\d)(?:\s*[–-]\s*(\d[\d\s ]*\d))?/);
    if (m) {
      const k = /в месяц/.test(s.fee) ? 10 : /за четверть/.test(s.fee) ? 3 : 1;
      feeMin = num(m[1]) * k; feeMax = (m[2] ? num(m[2]) : num(m[1])) * k;
    }
  }
  return { ageMin, ageMax, prog, lang, feeMin, feeMax };
}
