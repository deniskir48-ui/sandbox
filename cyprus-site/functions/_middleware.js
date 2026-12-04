// Старый адрес citycompas.pages.dev → citycompas.com, тот же путь (301), чтобы у поисковиков была одна копия сайта (DEC-W87).
// Адреса отдельных выкладок (<хэш>.citycompas.pages.dev) не трогаем: по ним проверяют выкладку.
export async function onRequest(ctx) {
  const url = new URL(ctx.request.url);
  if (url.hostname === 'citycompas.pages.dev') {
    url.hostname = 'citycompas.com';
    return Response.redirect(url.toString(), 301);
  }
  return ctx.next();
}
