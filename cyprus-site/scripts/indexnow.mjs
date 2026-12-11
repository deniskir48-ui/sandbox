/**
 * IndexNow (Яндекс, Bing и другие): после выкладки сообщаем, какие страницы изменились, чтобы их быстрее переобошли.
 * Изменённые страницы — по коммитам: файлы standalone/site/** /index.html, которые поменялись с прошлой выкладки (BEFORE из push), сайт собирается
 * и коммитится вместе с исходниками), плюс главная и афиши (они меняются каждый день). Ключ — static/<ключ>.txt, лежит на сайте.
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
  changed = execSync(`git diff --name-only --relative ${/^[0-9a-f]{40}$/.test(process.env.BEFORE ?? '') && !/^0+$/.test(process.env.BEFORE) ? process.env.BEFORE : 'HEAD~1'} HEAD -- standalone/site`, { encoding: 'utf8' }).split('\n')
    .filter((f) => f.endsWith('/index.html')).map((f) => `/${f.replace(/^standalone\/site\//, '').replace(/index\.html$/, '')}`.replace(/^\/\//, '/'));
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
