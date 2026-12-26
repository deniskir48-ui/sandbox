/**
 * Публикация в Telegram-канал владельца (DEC-W160). Запускает .github/workflows/telegram.yml, когда в telegram/posts/ появляется новый файл.
 * Файл поста: { "text": "…", "pin": true }. Файл оформления: { "title": "…", "description": "…", "photo": "avatar.png" }. Файл { "check": true } только проверяет права бота.
 * Публиковать можно лишь тексты, которые владелец утвердил. Ключ бота – секрет GitHub CYPRUS_GUIDE_DENIS_BOT, в журнал он не выводится.
 * Запуск: node telegram/send.mjs <файл> [<файл>…]
 */
import fs from 'node:fs';
import path from 'node:path';

const CHANNEL = '@anothercypruschat', BASE = process.env.TELEGRAM_API ?? 'https://api.telegram.org', TOKEN = process.env.TELEGRAM_BOT_TOKEN;
if (!TOKEN) { console.error('Нет секрета TELEGRAM_BOT_TOKEN: ничего не опубликовано'); process.exit(1); }
const hide = (t) => String(t).split(TOKEN).join('***');
async function call(method, body) {
  let r;
  try { r = await fetch(`${BASE}/bot${TOKEN}/${method}`, body instanceof FormData ? { method: 'POST', body } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }); }
  catch (e) { throw new Error(hide(`${method}: нет связи (${e.message})`)); }
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(hide(`${method}: ${j.description ?? r.status}`));
  return j.result;
}
for (const f of process.argv.slice(2)) {
  const p = JSON.parse(fs.readFileSync(f, 'utf8')), name = path.basename(f);
  if (p.check) {
    const me = await call('getMe'), m = await call('getChatMember', { chat_id: CHANNEL, user_id: me.id });
    console.log(`${name}: бот @${me.username}, в канале ${m.status}; публиковать ${!!m.can_post_messages}, менять оформление ${!!m.can_change_info}, закреплять ${!!m.can_edit_messages}`);
    if (!m.can_post_messages) process.exitCode = 1;
  }
  if (p.title) { await call('setChatTitle', { chat_id: CHANNEL, title: p.title }); console.log(`${name}: название`); }
  if (p.description) { await call('setChatDescription', { chat_id: CHANNEL, description: p.description }); console.log(`${name}: описание`); }
  if (p.photo) { const b = new FormData(); b.set('chat_id', CHANNEL); b.set('photo', new Blob([fs.readFileSync(path.join(path.dirname(f), '..', p.photo))]), p.photo); await call('setChatPhoto', b); console.log(`${name}: аватар`); }
  if (p.text) {
    if (p.text.length > 4096) throw new Error(`${name}: длиннее 4096 знаков`);
    const m = await call('sendMessage', { chat_id: CHANNEL, text: p.text, link_preview_options: p.preview ? { url: p.preview } : { is_disabled: true } });
    console.log(`${name}: опубликовано, https://t.me/${CHANNEL.slice(1)}/${m.message_id}`);
    if (p.pin) { await call('pinChatMessage', { chat_id: CHANNEL, message_id: m.message_id, disable_notification: true }); console.log(`${name}: закреплено`); }
  }
}
