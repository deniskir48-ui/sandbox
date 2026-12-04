// Старый адрес citycompas.pages.dev → citycompas.com, тот же путь (301), чтобы у поисковиков была одна копия сайта (DEC-W87).
// Адреса отдельных выкладок (<хэш>.citycompas.pages.dev) не трогаем: по ним проверяют выкладку.
export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  if (url.hostname === 'citycompas.pages.dev') {
    url.hostname = 'citycompas.com';
    return Response.redirect(url.toString(), 301);
  }
  // Файл подтверждения Яндекс Вебмастера: Pages отвечает на «.html» переадресацией на адрес без «.html», а Яндекс её не принимает.
  if (url.pathname === '/yandex_4e7cb67d2829d32f.html') {
    return new Response('<html>\n    <head>\n        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">\n    </head>\n    <body>Verification: 4e7cb67d2829d32f</body>\n</html>\n',
      { headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
  return ctx.next();
}
