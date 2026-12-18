# xyecoder.ru

Персональный сайт-портфолио xyecoder: системное программирование, устройство операционных систем,
сетевые технологии и информационная безопасность.

Сайт собран на Next.js и полностью статически экспортируется в `out/`, поэтому его можно бесплатно
разместить на GitHub Pages без сервера, Docker и платных сервисов. Дизайн и структура основаны на
открытом шаблоне [Stosiu/nextjs-developer-portfolio](https://github.com/Stosiu/nextjs-developer-portfolio)
(MIT), адаптированном под xyecoder.

## Что внутри

- Терминал в hero с посимвольной печатью, пропуском и повтором.
- Dithered-планета и интерактивные эффекты на Framer Motion.
- Секции: обо мне, проекты, Open Source, путь, статистика GitHub, технологии.
- Заметки (Markdown-блог) с поиском, тегами и оглавлением.
- Две локали: русская (`/ru/`, по умолчанию) и английская (`/en/`).
- Реальная статистика GitHub: данные забираются на этапе сборки из публичного API и календаря
  вкладов, без выдуманных чисел. Пустые состояния честно показывают нули.

## Стек

Next.js 16, React 19, TypeScript, Tailwind CSS v4, next-intl, Framer Motion, nuqs, Vitest, oxlint.

## Структура

```
src/app/[locale]/        страницы: главная, заметки, заметка
src/components/          секции, терминал, эффекты, UI
src/config/              сайт, путь, технологии
src/data/github.json     снимок публичных данных GitHub (генерируется)
src/lib/                 данные проектов, заметки, форматирование
content/thoughts/        Markdown-заметки (index.ru.md / index.en.md)
scripts/fetch-github.mjs обновление данных GitHub
scripts/preview-export.mjs локальный просмотр собранного сайта
public/                  статика, CNAME, иконки, OG-обложка
```

## Локальная разработка

Требуется Node.js 22+ и pnpm.

```bash
pnpm install
pnpm dev
```

Приложение откроется на `http://localhost:3000/ru/`.

## Данные GitHub

```bash
pnpm fetch:github
```

Скрипт читает публичный профиль `xyecoder-debug`, его репозитории, объединённые pull request'ы и
календарь вкладов, затем пишет `src/data/github.json`. Без токена работает с ограничениями
GitHub по частоте запросов; `GITHUB_TOKEN` поднимает лимит. Если запрос не удался, сохраняется
предыдущий снимок.

## Сборка и проверка

```bash
pnpm build      # статический экспорт в out/
pnpm preview    # локальный просмотр out/ на http://localhost:4173/
pnpm lint
pnpm typecheck
pnpm test
```

## Публикация на GitHub Pages

1. Создайте публичный репозиторий на GitHub и запушьте туда проект (ветка `main`).
2. В настройках репозитория: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Workflow `.github/workflows/deploy-pages.yml` сам соберёт сайт и опубликует `out/` при каждом
   пуше в `main`, вручную (`Run workflow`) и ежедневно по расписанию для обновления статистики.
4. В **Settings → Pages → Custom domain** укажите `xyecoder.ru` и сохраните. Файл `public/CNAME`
   уже содержит этот домен.
5. В DNS-панели домена настройте записи:

   | Тип   | Имя  | Значение |
   |-------|------|----------|
   | A     | @    | `185.199.108.153` |
   | A     | @    | `185.199.109.153` |
   | A     | @    | `185.199.110.153` |
   | A     | @    | `185.199.111.153` |
   | CNAME | www  | `xyecoder-debug.github.io` |

6. Дождитесь выпуска сертификата и включите **Enforce HTTPS** в настройках Pages.

Репозиторий должен называться так, чтобы Pages публиковался из Actions; имя репозитория не важно,
так как сайт живёт на кастомном домене.

## Лицензия

MIT. Исходная лицензия и копирайт шаблона сохранены в [LICENSE](LICENSE).
Дизайн вдохновлён [stosiu.dev](https://stosiu.dev).
