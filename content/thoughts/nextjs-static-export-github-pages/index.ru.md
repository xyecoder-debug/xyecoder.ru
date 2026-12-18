---
title: "Next.js на GitHub Pages: статический экспорт без сервера"
date: 2026-12-16
tags: [Next.js, GitHub Pages, Деплой]
description: "Как перевести Next.js-портфолио на output: 'export', зачем нужен trailingSlash и что делать с API-роутами, middleware и оптимизацией изображений."
tldr: "GitHub Pages отдаёт только статические файлы. Поэтому Next.js собирается в HTML/CSS/JS заранее: output: 'export', trailingSlash, unoptimized-изображения, без middleware и динамических API."
---

GitHub Pages умеет отдавать только готовые файлы: HTML, CSS, JavaScript и ассеты. У Next.js по умолчанию есть серверная часть, поэтому для Pages включается статический экспорт:

```ts
// next.config.ts
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: {unoptimized: true},
};
```

`trailingSlash` важен, потому что Pages отдаёт `/ru/index.html` по адресу `/ru/`. Без него часть ссылок приведёт к 404.

## Что перестаёт работать

- **Proxy / middleware.** Локали через next-intl работают с `localePrefix: 'always'`, а корень `/` перенаправляется статической страницей.
- **API routes.** Вместо запросов к `/api/stats` данные GitHub собираются скриптом перед сборкой и лежат в JSON.
- **Оптимизация изображений.** С `images.unoptimized` компонент `next/image` отдаёт исходные файлы.
- **Динамические OG-картинки.** Их пришлось убрать и заменить одной статической обложкой.

## GitHub Actions

Workflow собирает сайт и выкладывает папку `out` через `actions/deploy-pages`. Секреты не нужны: `GITHUB_TOKEN` выдаётся Actions автоматически. Кастомный домен задаётся файлом `public/CNAME` и настройкой Pages, а HTTPS включается в репозитории после выпуска сертификата.

Итог: ноль серверов, ноль счетов за хостинг и весь сайт как набор файлов, который можно проверить локально.
