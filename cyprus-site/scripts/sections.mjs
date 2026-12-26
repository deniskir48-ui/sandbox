/**
 * Подробные блоки карточек Гида (бани, глэмпинги): sections: [{ title, text, table: { head, rows }, list, after }] в файле места.
 * В тексте можно ставить ссылки [текст](адрес). Ячейки, которые начинаются с цены (€), кроме первого столбца, выделяются жирным.
 */
// Канал владельца в Telegram (DEC-W159): строка с приглашением на главной, афише и страницах событий, ссылка в подвале. Канал на русском, поэтому на английских страницах её нет.
// Сменится адрес канала – поменять только здесь.
export const TG_URL = 'https://t.me/anothercypruschat';
export const TG_CSS = `
    .tgl { display: flex; align-items: center; gap: 12px; margin: 28px 0 0; padding: 14px 16px; border-radius: 14px; background: var(--card); border: 1px solid var(--line); color: var(--text); text-decoration: none; }
    .tgl svg { flex: none; width: 34px; height: 34px; } .tgl .tt { flex: 1; min-width: 0; display: grid; gap: 2px; } .tgl b, .body .tgl b { font: 700 1.25rem/1.15 var(--display); color: var(--text); } .tgl small { color: var(--muted); font-size: .92rem; line-height: 1.35; }
    .tgl i { flex: none; font: 600 .92rem var(--body); padding: 10px 15px; border-radius: 999px; background: #1B6E62; color: #fff; } .tgl:hover b { text-decoration: underline; text-underline-offset: 3px; } .tgl:focus-visible { outline: 2px solid var(--patina); outline-offset: 2px; }
    @media (max-width: 420px) { .tgl { gap: 10px; padding: 14px 12px; } .tgl svg { width: 30px; height: 30px; } .tgl i { padding: 10px 12px; font-size: .86rem; } }`;
export const TG_ROW = `<a class="tgl" href="${TG_URL}" target="_blank" rel="noopener"><svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="17" fill="#1B6E62"/><path d="M7.5 16.7l17-6.700c.9-.3 1.6.2 1.3 1.4l-2.900 13.6c-.2 1-.8 1.200-1.6.8l-4.400-3.300-2.100 2.100c-.3.3-.5.4-.9.4l.3-4.500 8.200-7.400c.4-.3-.1-.5-.5-.2l-10.100 6.400-4.400-1.400c-.9-.3-.9-.9.1-1.2z" fill="#fff"/></svg><span class="tt"><b>Куда пойти на Кипре</b><small>Подборки в Telegram: выходные, дети, бесплатно, поездки</small></span><i>Подписаться</i></a>`;
export const TG_FOOT = `<a class="tgf" href="${TG_URL}" target="_blank" rel="noopener">Telegram</a>`;

// Запасные шрифты той же ширины, что Fira Sans Extra Condensed и Onest: пока грузятся настоящие, строки не переносятся иначе и страница не дёргается (DEC-W157).
// Настоящие шрифты приходят кусками (кириллица и латиница с пробелом – разными файлами), поэтому и подгонка по кускам: буквы, цифры, пробел.
// Числа – отношение ширины к Arial, замерено в браузере на текстах сайта; [верх, низ] – высота букв настоящего шрифта.
const BOLD = 'local("Arial Bold"), local("Arial-BoldMT"), local("Liberation Sans Bold"), local("Roboto Bold"), local("Roboto-Bold")', REG = 'local("Arial"), local("ArialMT"), local("Liberation Sans"), local("Roboto")';
const PART = { cyr: 'U+0400-04FF', lat: 'U+0021-002F, U+003A-007E, U+00A1-024F, U+2010-2027, U+20AC', dig: 'U+0030-0039', sp: 'U+0020, U+00A0' };
export const FONT_FB = [
  ['Fira FB', '600 700', BOLD, [94, 27], { cyr: 79.4, lat: 79.6, dig: 80.5, sp: 66.6 }],
  ['Onest FB', '400 500', REG, [97, 31], { cyr: 104.7, lat: 105.4, dig: 104.5, sp: 97.2 }],
  ['Onest FB', '600 700', BOLD, [97, 31], { cyr: 98.7, lat: 99.4, dig: 105, sp: 100 }],
].map(([name, weight, src, [up, down], sizes]) => Object.entries(sizes).map(([k, z]) => `
    @font-face { font-family: "${name}"; font-weight: ${weight}; src: ${src}; unicode-range: ${PART[k]}; size-adjust: ${z}%; ascent-override: ${(up / z * 100).toFixed(1)}%; descent-override: ${(down / z * 100).toFixed(1)}%; line-gap-override: 0%; }`).join('')).join('');
export const SEC_CSS = `
    .sec p, .sec ul { margin: 10px 0 0; } .sec ul { padding-left: 20px; } .sec li { margin: 6px 0; } .sec a { color: var(--patina); text-underline-offset: 3px; }
    .ptab { width: 100%; border-collapse: collapse; margin: 12px 0 0; font-variant-numeric: tabular-nums; } .ptab th, .ptab td { text-align: left; padding: 10px 12px 10px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
    .ptab th { color: var(--muted); font-size: .85rem; font-weight: 600; } .ptab .pr { font-weight: 600; } .jump { margin: 12px 0 0; } .jump a { color: var(--patina); text-underline-offset: 3px; font-weight: 600; }
    .slist .prc { display: block; font-weight: 600; margin-top: 4px; }`;

export function sectionKit(esc) {
  const rich = (t) => esc(t).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, a, u) => `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${a}</a>`);
  const paras = (t) => (t ? String(t).trim().split(/\n\s*\n/).map((x) => `<p>${rich(x)}</p>`).join('') : '');
  const section = (x) => `<section class="sec"><h2 class="grp">${esc(x.title)}</h2>${paras(x.text)}${x.table ? `<table class="ptab">${x.table.head ? `<thead><tr>${x.table.head.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${x.table.rows.map((row) => `<tr>${row.map((c, i) => `<td${i && /^(от |около |from |about )?€/.test(c) ? ' class="pr"' : ''}>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}${x.list ? `<ul>${x.list.map((c) => `<li>${rich(c)}</li>`).join('')}</ul>` : ''}${paras(x.after)}</section>`;
  // Описание для поиска: целые предложения из summary, до 160 знаков.
  const metaDesc = (name, summary) => {
    let d = '';
    for (const x of `${name}. ${summary ?? ''}`.split(/(?<=[.!?])\s+(?=[А-ЯA-Z0-9])/)) { if (`${d} ${x}`.trim().length > 160) break; d = `${d} ${x}`.trim(); }
    return d;
  };
  return { rich, section, metaDesc };
}
