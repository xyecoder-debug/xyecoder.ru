# Синхронизация ленты Telegram

Источник публикаций: публичная веб-версия канала <https://t.me/xyecoderaexe>
(`https://t.me/s/xyecoderaexe`). API-ключи и токены для обычной синхронизации не нужны.

## Что реализовано в этом репозитории

`scripts/fetch-telegram.mjs` (запуск: `pnpm fetch:telegram`) при каждой сборке:

- листает превью канала и старые страницы через `?before=<id>` (не более 10 страниц
  и ~100 постов, таймаут запроса, обычный браузерный User-Agent);
- разбирает каждый пост: id, ссылка, дата, пометка «edited», форматированный HTML,
  обычный текст, фото/альбомы, видео и GIF (если источник их отдаёт), превью ссылок;
- скачивает медиа в `public/telegram/`: фото и постеры -> webp (макс. 1280 px,
  качество ~80), mp4 только если файл не больше 6 МБ, аватар канала ->
  `public/telegram/avatar.webp`; общий бюджет медиа <= 60 МБ;
- санитизирует `textHtml`: разрешены только `a[href]` (http/https), `b/strong/i/em/u/ins/s/strike/del/code/pre/blockquote/br`
  и `span.tg-spoiler`; эмодзи-обёртки Telegram превращаются в юникод; `img`, `script`,
  `style`, `on*`-атрибуты и всё остальное отбрасывается;
- сливает новые данные со старыми: дедупликация по id, архив постов, выпавших из
  превью, определение правок по хешу содержимого (`edited: true` + новый контент),
  сохранение старых локальных медиа, если скачивание не удалось;
- пишет `src/data/telegram.json`, `public/telegram/feed.json` (тот же объект) и
  `public/telegram/manifest.json` (`fetchedAt`, `latestId`, `count`, `version` —
  `version` меняется только при изменении содержимого ленты);
- при любой ошибке не трогает ни один предыдущий файл (остаётся последняя удачная
  версия); осиротевшие медиа удаляются только после полностью успешной записи.

### Автоматическое обновление

`.github/workflows/deploy-pages.yml` запускается:

- по `push` в `main` и вручную (`workflow_dispatch`);
- по расписанию: **каждые 15 минут** (`*/15 * * * *`) и раз в сутки (`17 3 * * *`);
- по `repository_dispatch` с типом `telegram-update` (мгновенный путь, см. ниже).

**Каждые 15 минут — это почти реальное время, а не мгновенно:** GitHub может
задержать запуск cron на несколько минут (иногда больше), затем сама сборка и
публикация на GitHub Pages занимают ещё 1–3 минуты. То есть пост обычно появляется
на сайте через несколько минут, а не через секунды.

`repository_dispatch` позволяет обновлять ленту сразу после публикации, но для него
нужен Telegram-бот и бесплатный воркер — это настройка владельца (ниже). Без неё
работает резервная 15-минутная синхронизация.

## Мгновенный путь (опционально): Telegram webhook -> Cloudflare Worker -> GitHub

Схема: Telegram присылает webhook на бесплатный Cloudflare Worker, Worker проверяет
секрет и вызывает GitHub `repository_dispatch` (`telegram-update`). Workflow уже
слушает этот тип события. Токен бота и GitHub PAT живут только в секретах Worker и
никогда не попадают в клиентский код сайта.

### Готовый Worker (вставить целиком в `src/index.js`)

```js
export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('ok');

    // Telegram присылает этот заголовок, если при setWebhook задан secret_token.
    const secret = request.headers.get('X-Telegram-Bot-Api-Secret-Token');
    if (!env.TELEGRAM_SECRET || secret !== env.TELEGRAM_SECRET) {
      return new Response('forbidden', {status: 403});
    }

    const update = await request.json().catch(() => null);
    if (!update) return new Response('bad request', {status: 400});

    // channel_post = новый пост, edited_channel_post = правка поста.
    // Остальные события (сообщения боту и т.п.) игнорируем.
    if (!update.channel_post && !update.edited_channel_post) {
      return new Response('ignored');
    }

    const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'telegram-sync-worker',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({event_type: 'telegram-update'}),
    });
    return new Response(res.ok ? 'dispatched' : 'github error', {status: res.ok ? 200 : 502});
  },
};
```

`wrangler.toml`:

```toml
name = "xyecoder-telegram-sync"
main = "src/index.js"
compatibility_date = "2026-01-01"
# TELEGRAM_SECRET, GITHUB_TOKEN и GITHUB_REPO задаются как секреты/переменные:
# npx wrangler secret put TELEGRAM_SECRET
# npx wrangler secret put GITHUB_TOKEN
# npx wrangler secret put GITHUB_REPO
```

### Шаги владельца

1. **Бот.** В Telegram открыть `@BotFather` -> `/newbot` -> получить токен вида
   `123456:ABC...`. Добавить бота **администратором канала** `@xyecoderaexe`
   (для событий `channel_post`/`edited_channel_post` бот должен быть админом канала).
2. **GitHub PAT.** GitHub -> Settings -> Developer settings -> Fine-grained tokens ->
   новый токен только для репозитория сайта, разрешение **Contents: Read and write**
   (этого достаточно для `repository_dispatch`), срок действия по желанию.
3. **Worker.** Задеплоить код выше (`npx wrangler deploy`), затем положить секреты:
   `TELEGRAM_SECRET` (любая длинная случайная строка), `GITHUB_TOKEN` (PAT),
   `GITHUB_REPO` (`владелец/репозиторий`, например `xyecoder/xyecoder.ru`).
4. **Webhook.** Один раз вызвать (подставить токен бота, URL воркера и тот же секрет):
   ```bash
   curl "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{"url":"https://<worker>.<subdomain>.workers.dev","secret_token":"<TELEGRAM_SECRET>","allowed_updates":["channel_post","edited_channel_post"]}'
   ```
   Проверка: `https://api.telegram.org/bot<BOT_TOKEN>/getWebhookInfo`.
5. **Проверка.** Опубликовать (или отредактировать) пост в канале -> в течение
   нескольких секунд должен появиться запуск Actions с событием
   `repository_dispatch`, затем обновится сайт.

Безопасность: секрет проверяется заголовком `X-Telegram-Bot-Api-Secret-Token`;
PAT и токен бота хранятся только в секретах Worker. В клиентском коде сайта никаких
токенов нет.

## Что проверено здесь, а что требует настройки владельца

- **Проверено в этом репозитории:** реальная выборка канала (`pnpm fetch:telegram`),
  запись `telegram.json`/`feed.json`/`manifest.json`, стабильность `version`,
  тесты пайплайна, конфигурация cron и `repository_dispatch` в workflow.
- **Требует действий владельца:** создание бота, добавление его админом канала,
  деплой Worker, PAT, `setWebhook`. Эти шаги нельзя выполнить из репозитория, и без
  них мгновенный путь не работает — остаётся 15-минутный cron.
