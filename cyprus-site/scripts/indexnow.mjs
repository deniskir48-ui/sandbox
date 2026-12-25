/**
 * IndexNow (Яндекс, Bing и другие): после выкладки сообщаем, какие страницы изменились, чтобы их быстрее переобошли.
 * Изменённые страницы — по коммитам: адреса, у которых с прошлой выкладки (BEFORE из push) сменилось содержание в page-dates.json), плюс главная и афиши (они меняются каждый день). Ключ — static/<ключ>.txt, лежит на сайте.
 * Запуск: node scripts/indexnow.mjs (в выкладке GitHub Actions после деплоя; ошибка IndexNow выкладку не ломает).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const HOST = 'citycompas.com';
const key = fs.readdirSync(path.resolve('static')).find((f) => /^[0-9a-f]{32}\.txt$/.test(f))?.slice(0, -4);
if (!key) { console.log('IndexNow: ключа нет, пропускаю'); process.exit(0); }
let changed = [];
try {
  // По содержанию (src/data/page-dates.json), а не по файлам: правка общего стиля меняет файлы сотен страниц, но не их текст (DEC-W155).
  const before = /^[0-9a-f]{40}$/.test(process.env.BEFORE ?? '') && !/^0+$/.test(process.env.BEFORE) ? process.env.BEFORE : 'HEAD~1';
  const git = (cmd) => execSync(`git ${cmd}`, { encoding: 'utf8', maxBuffer: 1 << 26 });
  const was = JSON.parse(git(`show ${before}:./src/data/page-dates.json`)), now = JSON.parse(git('show HEAD:./src/data/page-dates.json')), since = git(`log -1 --format=%cs ${before}`).trim();
  changed = Object.keys(now).filter((p) => now[p].h !== was[p]?.h && now[p].d >= since);
} catch { /* нет предыдущего коммита — только постоянные страницы */ }
const always = ['/', '/cyprus/afisha/', '/cyprus/christmas/', '/en/', '/en/cyprus/afisha/'];
const urls = [...new Set([...always, ...changed])].map((p) => `https://${HOST}${p}`).slice(0, 10000);
// Сразу после выкладки файл-ключ может ещё не открываться — тогда IndexNow отвечает 403; повторяем через 30 секунд, до 4 раз.
const send = () => fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList: urls }),
}).catch((e) => ({ status: 0, statusText: e.message }));
let res = await send();
for (let i = 0; i < 3 && (res.status === 403 || res.status === 0); i++) { await new Promise((r) => setTimeout(r, 30000)); res = await send(); }
console.log(`IndexNow: ${urls.length} адресов, ответ ${res.status} ${res.statusText ?? ''}`);
