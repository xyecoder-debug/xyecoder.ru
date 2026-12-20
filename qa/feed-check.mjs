// Browser verification for the chronological feed.
//
// Drives headless Edge over CDP against the static export served by
// `node scripts/preview-export.mjs` (PORT=4182), measures the rendered order,
// scroll anchoring when older posts are prepended, and hot updates.
//
//   node qa/feed-check.mjs
//
// Writes qa/feed-check.log and qa/shot-*.png.

import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:4182';
const PORT = 9333;
const QA = path.join(process.cwd(), 'qa');
const EXPORT_FEED = path.join(process.cwd(), 'out', 'telegram', 'feed.json');
const EXPORT_MANIFEST = path.join(process.cwd(), 'out', 'telegram', 'manifest.json');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const checks = [];
function check(name, pass, detail = '') {
  checks.push({name, pass: Boolean(pass), detail});
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` :: ${detail}` : ''}`);
}

// ---- CDP plumbing -------------------------------------------------------

async function connect() {
  let targets = null;
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      targets = await response.json();
      if (targets.length > 0) break;
    } catch {
      // Edge is still starting.
    }
    await sleep(200);
  }
  if (!targets?.length) throw new Error('Edge did not expose a CDP target');
  const page = targets.find((target) => target.type === 'page') ?? targets[0];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, {once: true});
    ws.addEventListener('error', reject, {once: true});
  });

  let seq = 0;
  const pending = new Map();
  const waiters = [];
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(JSON.stringify(message.error)));
      else entry.resolve(message.result);
      return;
    }
    for (let i = waiters.length - 1; i >= 0; i -= 1) {
      if (waiters[i].method === message.method) {
        const [waiter] = waiters.splice(i, 1);
        waiter.resolve(message.params);
      }
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, {resolve, reject});
      ws.send(JSON.stringify({id, method, params}));
    });

  const once = (method, timeout = 15000) =>
    new Promise((resolve, reject) => {
      const waiter = {method, resolve};
      waiters.push(waiter);
      setTimeout(() => {
        const index = waiters.indexOf(waiter);
        if (index >= 0) {
          waiters.splice(index, 1);
          reject(new Error(`timeout waiting for ${method}`));
        }
      }, timeout);
    });

  return {send, once, close: () => ws.close()};
}

async function evaluate(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    throw new Error(
      `${result.exceptionDetails.text} ${result.exceptionDetails.exception?.description ?? ''}`,
    );
  }
  return result.result.value;
}

async function waitFor(cdp, expression, timeout = 8000, interval = 150) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(cdp, expression)) return true;
    await sleep(interval);
  }
  throw new Error(`timed out: ${expression}`);
}

async function navigate(cdp, url) {
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', {url});
  await loaded;
  await sleep(900);
}

async function screenshot(cdp, name) {
  const {data} = await cdp.send('Page.captureScreenshot', {format: 'png'});
  fs.writeFileSync(path.join(QA, name), Buffer.from(data, 'base64'));
}

// ---- Page probes --------------------------------------------------------

const SNAPSHOT = `(() => {
  const nodes = [...document.querySelectorAll('[data-feed-post]')];
  return {
    ids: nodes.map((node) => Number(node.id.slice(5))),
    times: nodes.map((node) => node.querySelector('time')?.getAttribute('datetime') ?? ''),
    tops: nodes.map((node) => Math.round(node.getBoundingClientRect().top * 10) / 10),
    separators: [...document.querySelectorAll('.feed-date-separator h2')].map((heading) =>
      heading.textContent.trim(),
    ),
    scrollY: Math.round(window.scrollY),
    height: document.documentElement.scrollHeight,
  };
})()`;

function checkOrder(snapshot, label, maxId) {
  const {ids, times, tops} = snapshot;
  const idsAscend = ids.every((id, index) => index === 0 || id > ids[index - 1]);
  check(`${label} · ids ascend oldest → newest`, idsAscend, ids.join(','));
  const stamps = times.filter(Boolean).map((value) => Date.parse(value));
  const datesAscend = stamps.every((time, index) => index === 0 || time >= stamps[index - 1]);
  check(`${label} · post dates ascend`, datesAscend);
  const visualAscends = tops.every((top, index) => index === 0 || top > tops[index - 1]);
  check(`${label} · visual order equals DOM order`, visualAscends);
  check(
    `${label} · newest post is last`,
    ids.length > 0 && ids[ids.length - 1] === maxId,
    `last=${ids[ids.length - 1]} newest=${maxId}`,
  );
  check(`${label} · day separators rendered`, snapshot.separators.length > 0, snapshot.separators.join(' | '));
}

async function clickLoadMore(cdp) {
  const script = `(() => {
    const button = [...document.querySelectorAll('button')].find((item) =>
      /Показать ещё|Load more/.test(item.textContent ?? ''),
    );
    if (!button) return false;
    button.click();
    return true;
  })()`;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const before = await evaluate(cdp, `document.querySelectorAll('[data-feed-post]').length`);
    await evaluate(cdp, script);
    try {
      await waitFor(
        cdp,
        `document.querySelectorAll('[data-feed-post]').length > ${before}`,
        5000,
      );
      return true;
    } catch {
      // Not hydrated yet: try the click again.
    }
  }
  throw new Error('load more never added posts');
}

async function anchorCheck(cdp, label) {
  const before = await evaluate(
    cdp,
    `(() => {
      const nodes = [...document.querySelectorAll('[data-feed-post]')];
      const element = nodes[Math.floor(nodes.length / 2)];
      const top = element.getBoundingClientRect().top;
      window.scrollTo({top: window.scrollY + top - 250, behavior: 'instant'});
      return {
        id: Number(element.id.slice(5)),
        top: element.getBoundingClientRect().top,
        scrollY: window.scrollY,
        height: document.documentElement.scrollHeight,
        ids: nodes.map((node) => Number(node.id.slice(5))),
      };
    })()`,
  );
  await clickLoadMore(cdp);
  await sleep(150);
  const after = await evaluate(
    cdp,
    `(() => {
      const element = document.getElementById('post-${before.id}');
      return {
        top: element.getBoundingClientRect().top,
        scrollY: window.scrollY,
        height: document.documentElement.scrollHeight,
        ids: [...document.querySelectorAll('[data-feed-post]')].map((node) => Number(node.id.slice(5))),
      };
    })()`,
  );

  const suffix = after.ids.slice(after.ids.length - before.ids.length);
  check(
    `${label} · older batch is PREPENDED above`,
    JSON.stringify(suffix) === JSON.stringify(before.ids),
    `before=[${before.ids.join(',')}] after=[${after.ids.join(',')}]`,
  );
  check(
    `${label} · anchored post does not jump`,
    Math.abs(after.top - before.top) <= 1.5,
    `top before=${before.top.toFixed(1)} after=${after.top.toFixed(1)} Δ=${(after.top - before.top).toFixed(1)}px`,
  );
  const grew = after.height - before.height;
  const scrolled = after.scrollY - before.scrollY;
  check(
    `${label} · scroll compensates the prepended height`,
    Math.abs(grew - scrolled) <= 2,
    `height +${grew}px, scrollY +${scrolled}px`,
  );
  return {anchorId: before.id, topBefore: before.top, topAfter: after.top, grew, scrolled};
}

async function endMarkerCheck(cdp, label) {
  const hasButton = `!![...document.querySelectorAll('button')].find((button) =>
    /Показать ещё|Load more/.test(button.textContent ?? ''))`;
  let guard = 0;
  while ((await evaluate(cdp, hasButton)) && guard < 5) {
    await clickLoadMore(cdp);
    guard += 1;
  }
  const state = await evaluate(
    cdp,
    `(() => {
      const nodes = [...document.querySelectorAll('[data-feed-post]')];
      const last = nodes[nodes.length - 1];
      const marker = [...document.querySelectorAll('div')].find(
        (element) =>
          element.className.includes('font-mono') &&
          /конец ленты|end of feed/.test(element.textContent ?? ''),
      );
      return {
        lastId: last ? Number(last.id.slice(5)) : null,
        markerText: marker?.textContent?.trim() ?? null,
        markerTop: marker?.getBoundingClientRect().top ?? null,
        lastBottom: last?.getBoundingClientRect().bottom ?? null,
        markerBelowLast: marker && last
          ? marker.getBoundingClientRect().top >= last.getBoundingClientRect().bottom - 1
          : false,
      };
    })()`,
  );
  check(
    `${label} · end-of-feed marker sits below the newest post`,
    state.markerBelowLast,
    `${state.markerText} · last id=${state.lastId} · marker top=${state.markerTop} last bottom=${state.lastBottom}`,
  );
}

async function setup(cdp, {width, height, theme, locale}) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await navigate(cdp, `${BASE}/${locale}/feed/`);
  // Theme is a document attribute (no reload needed for the visual check).
  await evaluate(
    cdp,
    `(() => {
      localStorage.setItem('xyecoder-theme', '${theme}');
      document.documentElement.dataset.theme = '${theme}';
      return document.documentElement.dataset.theme;
    })()`,
  );
  await sleep(300);
}

// ---- Hot updates --------------------------------------------------------

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

async function hotUpdateChecks(cdp) {
  const label = 'ru desktop dark · hot update';
  const originalFeed = fs.readFileSync(EXPORT_FEED);
  const originalManifest = fs.readFileSync(EXPORT_MANIFEST);

  // Near the bottom = reading the newest post.
  await evaluate(cdp, `window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})`);
  await sleep(200);

  // 1. New post appears at the bottom with the reveal animation.
  const feed = readJson(EXPORT_FEED);
  const manifest = readJson(EXPORT_MANIFEST);
  const newest = {
    id: 26,
    url: 'https://t.me/xyecoderaexe/26',
    date: '2026-12-24T09:00:00.000Z',
    edited: false,
    textHtml: 'Свежий пост из QA.',
    text: 'Свежий пост из QA.',
    media: [],
  };
  feed.posts = [newest, ...feed.posts];
  feed.windowMinId = 1;
  writeJson(EXPORT_FEED, feed);
  writeJson(EXPORT_MANIFEST, {...manifest, version: 'qa-hot-2', latestId: 26, count: feed.posts.length});

  await waitFor(cdp, `!!document.getElementById('post-26')`, 10000);
  const added = await evaluate(
    cdp,
    `(() => {
      const nodes = [...document.querySelectorAll('[data-feed-post]')];
      const last = nodes[nodes.length - 1];
      return {
        lastId: Number(last.id.slice(5)),
        fresh: last.dataset.fresh,
        ids: nodes.map((node) => Number(node.id.slice(5))),
      };
    })()`,
  );
  check(`${label} · new post lands at the bottom`, added.lastId === 26, added.ids.join(','));
  check(`${label} · new post gets the reveal animation`, added.fresh === 'true', `data-fresh=${added.fresh}`);
  await screenshot(cdp, 'shot-ru-desktop-hot-add.png');

  // 2. Edit updates in place.
  const editedFeed = readJson(EXPORT_FEED);
  const post15 = editedFeed.posts.find((post) => post.id === 15);
  post15.text = 'ИЗМЕНЕНО QA';
  post15.textHtml = 'ИЗМЕНЕНО QA';
  writeJson(EXPORT_FEED, editedFeed);
  writeJson(EXPORT_MANIFEST, {...readJson(EXPORT_MANIFEST), version: 'qa-hot-3'});
  await waitFor(
    cdp,
    `document.getElementById('post-15')?.textContent.includes('ИЗМЕНЕНО QA')`,
    10000,
  );
  const editState = await evaluate(
    cdp,
    `(() => {
      const nodes = [...document.querySelectorAll('[data-feed-post]')];
      return {
        ids: nodes.map((node) => Number(node.id.slice(5))),
        badge: document.getElementById('post-15')?.textContent.includes('изменено'),
      };
    })()`,
  );
  check(
    `${label} · edited post updates in place`,
    editState.ids.filter((id) => id === 15).length === 1 && editState.badge,
    `ids=${editState.ids.join(',')} badge=${editState.badge}`,
  );

  // 3. Deleted post disappears without moving the view.
  await evaluate(
    cdp,
    `(() => {
      const element = document.getElementById('post-22');
      window.scrollTo({top: window.scrollY + element.getBoundingClientRect().top - 200, behavior: 'instant'});
      return element.getBoundingClientRect().top;
    })()`,
  );
  const topBefore = await evaluate(cdp, `document.getElementById('post-22').getBoundingClientRect().top`);
  const deletedFeed = readJson(EXPORT_FEED).posts.filter((post) => post.id !== 20);
  writeJson(EXPORT_FEED, {...readJson(EXPORT_FEED), posts: deletedFeed});
  writeJson(EXPORT_MANIFEST, {...readJson(EXPORT_MANIFEST), version: 'qa-hot-4', count: deletedFeed.length});
  await waitFor(cdp, `!document.getElementById('post-20')`, 10000);
  await sleep(150);
  const deleteState = await evaluate(
    cdp,
    `(() => {
      const nodes = [...document.querySelectorAll('[data-feed-post]')];
      return {
        ids: nodes.map((node) => Number(node.id.slice(5))),
        top22: document.getElementById('post-22')?.getBoundingClientRect().top ?? null,
      };
    })()`,
  );
  check(
    `${label} · deleted post is gone and order is intact`,
    !deleteState.ids.includes(20) &&
      deleteState.ids.every((id, index) => index === 0 || id > deleteState.ids[index - 1]),
    deleteState.ids.join(','),
  );
  check(
    `${label} · deletion keeps the scroll position`,
    deleteState.top22 !== null && Math.abs(deleteState.top22 - topBefore) <= 1.5,
    `post-22 top before=${topBefore.toFixed(1)} after=${deleteState.top22?.toFixed(1)}`,
  );

  // 4. Reading older posts: a new post is queued behind the pill, and the
  // pill reveals it at the bottom.
  await evaluate(cdp, `window.scrollTo({top: 0, behavior: 'instant'})`);
  await sleep(200);
  const queueFeed = readJson(EXPORT_FEED);
  queueFeed.posts = [
    {
      id: 27,
      url: 'https://t.me/xyecoderaexe/27',
      date: '2026-12-24T10:00:00.000Z',
      edited: false,
      textHtml: 'Ещё один QA-пост.',
      text: 'Ещё один QA-пост.',
      media: [],
    },
    ...queueFeed.posts,
  ];
  writeJson(EXPORT_FEED, queueFeed);
  writeJson(EXPORT_MANIFEST, {...readJson(EXPORT_MANIFEST), version: 'qa-hot-5', latestId: 27});
  await waitFor(
    cdp,
    `[...document.querySelectorAll('button')].some((button) => /новая публикация|new post/.test(button.textContent ?? ''))`,
    10000,
  );
  const queuedHidden = await evaluate(cdp, `!document.getElementById('post-27')`);
  check(`${label} · new post is queued while reading older ones`, queuedHidden);
  await evaluate(
    cdp,
    `(() => {
      const pill = [...document.querySelectorAll('button')].find((button) =>
        /новая публикация|new post/.test(button.textContent ?? ''),
      );
      pill.click();
      return true;
    })()`,
  );
  await waitFor(cdp, `!!document.getElementById('post-27')`, 5000);
  const revealed = await evaluate(
    cdp,
    `(() => {
      const nodes = [...document.querySelectorAll('[data-feed-post]')];
      return {lastId: Number(nodes[nodes.length - 1].id.slice(5)), focused: document.activeElement?.id};
    })()`,
  );
  check(
    `${label} · pill reveals the queued post at the bottom`,
    revealed.lastId === 27,
    `last=${revealed.lastId} focus=${revealed.focused}`,
  );
  await sleep(700);
  await screenshot(cdp, 'shot-ru-desktop-queued-revealed.png');

  fs.writeFileSync(EXPORT_FEED, originalFeed);
  fs.writeFileSync(EXPORT_MANIFEST, originalManifest);
}

// ---- Run ----------------------------------------------------------------

async function main() {
  fs.mkdirSync(QA, {recursive: true});
  const profile = path.join(process.env.TEMP || '', 'feed-order-edge-profile');
  fs.rmSync(profile, {recursive: true, force: true});

  const edge = spawn(
    EDGE,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    {stdio: 'ignore'},
  );

  try {
    const cdp = await connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    // QA only: cap long poll intervals so the 60s manifest poll ticks fast.
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `(() => {
        const original = window.setInterval;
        window.setInterval = (fn, ms, ...rest) => original(fn, ms >= 10000 ? 1500 : ms, ...rest);
      })();`,
    });

    // 1. ru · 1440x900 · dark: order, anchoring, hot updates.
    await setup(cdp, {width: 1440, height: 900, theme: 'dark', locale: 'ru'});
    const first = await evaluate(cdp, SNAPSHOT);
    checkOrder(first, 'ru 1440x900 dark', 25);
    check(
      'ru 1440x900 dark · initial batch is the newest 10',
      first.ids.length === 10 && first.ids[0] === 16,
      first.ids.join(','),
    );
    await screenshot(cdp, 'shot-ru-desktop-initial.png');
    const anchorRu = await anchorCheck(cdp, 'ru 1440x900 dark');
    await screenshot(cdp, 'shot-ru-desktop-after-load-older.png');
    await hotUpdateChecks(cdp);

    // 2. en · 1440x900 · dark.
    await setup(cdp, {width: 1440, height: 900, theme: 'dark', locale: 'en'});
    checkOrder(await evaluate(cdp, SNAPSHOT), 'en 1440x900 dark', 25);
    await anchorCheck(cdp, 'en 1440x900 dark');
    await evaluate(cdp, `window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})`);
    await sleep(300);
    await screenshot(cdp, 'shot-en-desktop-bottom.png');

    // 3. ru · 390x844 · light.
    await setup(cdp, {width: 390, height: 844, theme: 'light', locale: 'ru'});
    checkOrder(await evaluate(cdp, SNAPSHOT), 'ru 390x844 light', 25);
    await screenshot(cdp, 'shot-ru-mobile-light.png');
    await anchorCheck(cdp, 'ru 390x844 light');
    await endMarkerCheck(cdp, 'ru 390x844 light');
    await evaluate(cdp, `window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})`);
    await sleep(300);
    await screenshot(cdp, 'shot-ru-mobile-light-bottom.png');

    // 4. en · 390x844 · light.
    await setup(cdp, {width: 390, height: 844, theme: 'light', locale: 'en'});
    checkOrder(await evaluate(cdp, SNAPSHOT), 'en 390x844 light', 25);
    await anchorCheck(cdp, 'en 390x844 light');
    await evaluate(cdp, `window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'})`);
    await sleep(300);
    await screenshot(cdp, 'shot-en-mobile-light-bottom.png');

    cdp.close();
  } finally {
    edge.kill();
  }

  const failed = checks.filter((entry) => !entry.pass);
  const summary = [
    `# feed order QA · ${new Date().toISOString()}`,
    `checks: ${checks.length - failed.length}/${checks.length} passed`,
    '',
    ...checks.map((entry) => `${entry.pass ? 'PASS' : 'FAIL'} ${entry.name}${entry.detail ? ` :: ${entry.detail}` : ''}`),
  ].join('\n');
  fs.writeFileSync(path.join(QA, 'feed-check.log'), `${summary}\n`);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length > 0) process.exitCode = 1;
}

await main();
