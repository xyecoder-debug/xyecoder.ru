---
title: "Next.js on GitHub Pages: static export without a server"
date: 2026-12-16
tags: [Next.js, GitHub Pages, Deployment]
description: "How to move a Next.js portfolio to output: 'export', why trailingSlash matters, and what happens to API routes, middleware and image optimization."
tldr: "GitHub Pages only serves static files. Next.js is therefore prebuilt into HTML/CSS/JS: output: 'export', trailingSlash, unoptimized images, no middleware and no dynamic APIs."
---

GitHub Pages only serves ready-made files: HTML, CSS, JavaScript and assets. Next.js ships with a server side by default, so deploying to Pages means enabling a static export:

```ts
// next.config.ts
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: {unoptimized: true},
};
```

`trailingSlash` matters because Pages serves `/ru/index.html` at `/ru/`. Without it, some links end up as 404s.

## What stops working

- **Proxy / middleware.** next-intl locales run with `localePrefix: 'always'`, and `/` redirects to the default locale through a static page.
- **API routes.** Instead of calling `/api/stats`, a script collects GitHub data before the build and stores it as JSON.
- **Image optimization.** With `images.unoptimized`, `next/image` serves the source files.
- **Dynamic OG images.** They were replaced with one static cover image.

## GitHub Actions

The workflow builds the site and publishes the `out` folder with `actions/deploy-pages`. No secrets are required: Actions provides `GITHUB_TOKEN` automatically. The custom domain lives in `public/CNAME` and the Pages settings, while HTTPS is enabled in the repository once the certificate is issued.

The result: no servers, no hosting bill, and a whole site made of files that can be verified locally.
