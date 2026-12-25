/**
 * Подробные блоки карточек Гида (бани, глэмпинги): sections: [{ title, text, table: { head, rows }, list, after }] в файле места.
 * В тексте можно ставить ссылки [текст](адрес). Ячейки, которые начинаются с цены (€), кроме первого столбца, выделяются жирным.
 */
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
