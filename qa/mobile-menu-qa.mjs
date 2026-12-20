// Browser QA for the mobile menu: headless Edge over CDP with touch emulation.
// Proves the open/close animation actually runs (frame samples), swipe-right
// dismissal with resistance, spring-back, Esc, focus return, scroll lock and
// layout integrity at phone/tablet widths in both themes and locales.
//
// Usage: node qa/mobile-menu-qa.mjs
// Requires: pnpm exec next build --webpack (out/) and a preview server on 4183:
//   PORT=4183 node scripts/preview-export.mjs

import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const DEBUG_PORT = 9222;
const BASE = process.env.QA_BASE || 'http://localhost:4183';
const OUT = path.resolve('qa');
const PROFILE = path.join(process.env.TEMP || '.', `edge-qa-${Date.now()}`);
const VIEWPORTS = [
  {width: 390, height: 844, name: '390x844'},
  {width: 768, height: 1024, name: '768x1024'},
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class CDP {
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, {once: true});
      ws.addEventListener('error', reject, {once: true});
    });
    return new CDP(ws);
  }

  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.waiters = new Map();
    ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(`${message.error.message} (${message.error.code})`));
        else pending.resolve(message.result);
        return;
      }
      const waiters = this.waiters.get(message.method);
      if (waiters?.length) {
        const waiter = waiters.shift();
        waiter(message.params);
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({id, method, params}));
    return new Promise((resolve, reject) => this.pending.set(id, {resolve, reject}));
  }

  once(method, timeout = 20000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${method}`)), timeout);
      const list = this.waiters.get(method) ?? [];
      list.push((params) => {
        clearTimeout(timer);
        resolve(params);
      });
      this.waiters.set(method, list);
    });
  }

  close() {
    this.ws.close();
  }
}

async function launchEdge() {
  const proc = spawn(
    EDGE,
    [
      '--headless=new',
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${PROFILE}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      'about:blank',
    ],
    {stdio: 'ignore'},
  );
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((target) => target.type === 'page');
        if (page) return {proc, wsUrl: page.webSocketDebuggerUrl};
      }
    } catch {
      // Edge is still starting.
    }
    await sleep(100);
  }
  throw new Error('Edge did not expose a debugging target');
}

function createHarness(cdp) {
  async function evaluate(expression) {
    const result = await cdp.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? 'Evaluation failed');
    }
    return result.result.value;
  }

  async function waitFor(expression, timeout = 8000, interval = 80) {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      if (await evaluate(expression)) return true;
      await sleep(interval);
    }
    throw new Error(`Timed out waiting for: ${expression}`);
  }

  async function screenshot(name) {
    const {data} = await cdp.send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(OUT, name), Buffer.from(data, 'base64'));
  }

  async function navigate(url) {
    const loaded = cdp.once('Page.loadEventFired');
    await cdp.send('Page.navigate', {url});
    await loaded;
    await waitFor(`document.readyState === 'complete'`);
    await waitFor(`Boolean(document.querySelector('[data-mobile-menu-trigger]'))`);
    await evaluate('document.fonts.ready.then(() => true)');
    await sleep(250);
  }

  async function setViewport(viewport) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: 2,
      mobile: viewport.width < 700,
    });
  }

  async function touch(type, points) {
    await cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((point, index) => ({
        x: point.x,
        y: point.y,
        id: index + 1,
        radiusX: 4,
        radiusY: 4,
        force: 1,
      })),
    });
  }

  async function swipe({x, y, dx = 0, dy = 0, steps = 9, stepDelay = 16, trace = null}) {
    await touch('touchStart', [{x, y}]);
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', [{x: x + (dx * i) / steps, y: y + (dy * i) / steps}]);
      await sleep(stepDelay);
      if (trace) trace.push(await panelLeft());
    }
    await touch('touchEnd', []);
  }

  function panelLeft() {
    return evaluate(`(() => {
      const panel = document.querySelector('[data-mobile-menu]');
      return panel ? Math.round(panel.getBoundingClientRect().left) : null;
    })()`);
  }

  async function pressEscape() {
    const key = {key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27};
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyDown', ...key});
    await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', ...key});
  }

  function openMenu() {
    return evaluate(`document.querySelector('[data-mobile-menu-trigger]').click()`);
  }

  const isMenuOpen = () => evaluate(`Boolean(document.querySelector('[data-mobile-menu]'))`);

  function panelRect() {
    return evaluate(`(() => {
      const panel = document.querySelector('[data-mobile-menu]');
      if (!panel) return null;
      const rect = panel.getBoundingClientRect();
      return {left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height};
    })()`);
  }

  // Samples the panel transform/opacity every frame so an instant mount would
  // show a flat series and a real animation shows interpolated values.
  function startSampler(key) {
    return evaluate(`(() => {
      window.${key} = [];
      const start = performance.now();
      function tick(now) {
        const panel = document.querySelector('[data-mobile-menu]');
        const overlay = document.querySelector('[data-mobile-menu-overlay]');
        if (panel) {
          const style = getComputedStyle(panel);
          const rect = panel.getBoundingClientRect();
          window.${key}.push({
            t: Math.round(now - start),
            opacity: Number(style.opacity).toFixed(3),
            left: Math.round(rect.left),
            scale: style.transform === 'none' ? 'none' : style.transform.split('(')[1]?.split(',')[0] ?? style.transform,
            overlay: overlay ? Number(getComputedStyle(overlay).opacity).toFixed(3) : null,
          });
        }
        if (now - start < 1200) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      return true;
    })()`);
  }

  return {
    cdp,
    evaluate,
    waitFor,
    screenshot,
    navigate,
    setViewport,
    touch,
    swipe,
    panelLeft,
    pressEscape,
    openMenu,
    isMenuOpen,
    panelRect,
    startSampler,
  };
}

function summarizeSamples(samples) {
  if (!samples?.length) return {frames: 0};
  const opacities = [...new Set(samples.map((sample) => sample.opacity))];
  const lefts = [...new Set(samples.map((sample) => sample.left))];
  const overlays = [...new Set(samples.map((sample) => sample.overlay).filter(Boolean))];
  return {
    frames: samples.length,
    distinctOpacity: opacities.length,
    distinctLeft: lefts.length,
    first: samples[0],
    last: samples.at(-1),
    opacityRange: [Math.min(...opacities.map(Number)), Math.max(...opacities.map(Number))],
    leftRange: [Math.min(...lefts), Math.max(...lefts)],
    overlayRange: overlays.length
      ? [Math.min(...overlays.map(Number)), Math.max(...overlays.map(Number))]
      : null,
  };
}

async function openAnimationCheck(h, label) {
  await h.startSampler('__openSamples');
  await h.openMenu();
  await sleep(650);
  const samples = await h.evaluate('window.__openSamples');
  return {label, open: summarizeSamples(samples)};
}

async function closeAnimationCheck(h, label) {
  await h.startSampler('__closeSamples');
  await h.pressEscape();
  await sleep(650);
  const samples = await h.evaluate('window.__closeSamples');
  const gone = !(await h.isMenuOpen());
  return {label, closed: gone, exit: summarizeSamples(samples)};
}

async function main() {
  fs.mkdirSync(OUT, {recursive: true});
  const {proc, wsUrl} = await launchEdge();
  const cdp = await CDP.connect(wsUrl);
  const h = createHarness(cdp);
  const report = {startedAt: new Date().toISOString(), base: BASE, scenarios: [], matrix: []};

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5});

    // ---- Visual matrix: phone/tablet x dark/light x ru/en -------------------
    for (const viewport of VIEWPORTS) {
      await h.setViewport(viewport);
      for (const theme of ['dark', 'light']) {
        for (const locale of ['ru', 'en']) {
          await h.navigate(`${BASE}/${locale}/`);
          await h.evaluate(
            theme === 'light'
              ? `localStorage.setItem('xyecoder-theme', 'light')`
              : `localStorage.removeItem('xyecoder-theme')`,
          );
          await h.navigate(`${BASE}/${locale}/`);
          const resolvedTheme = await h.evaluate('document.documentElement.dataset.theme ?? "dark"');
          const slug = `${viewport.name}-${theme}-${locale}`;
          await h.screenshot(`closed-${slug}.png`);
          const animation = await openAnimationCheck(h, `open-${slug}`);
          const rect = await h.panelRect();
          const overflow = await h.evaluate(
            'document.documentElement.scrollWidth - window.innerWidth',
          );
          const panelBg = await h.evaluate(
            `getComputedStyle(document.querySelector('[data-mobile-menu]')).backgroundColor`,
          );
          await h.screenshot(`open-${slug}.png`);
          report.matrix.push({
            slug,
            theme: resolvedTheme,
            locale,
            panel: rect,
            panelBg,
            horizontalOverflowPx: overflow,
            animation: animation.open,
          });
          // Close between combos and capture the exit as visual proof too.
          if (theme === 'dark' && locale === 'ru') {
            await h.screenshot(`exit-before-${slug}.png`);
          }
          await h.pressEscape();
          await sleep(450);
        }
      }
    }

    // ---- Interactions at 390x844, dark, ru ---------------------------------
    await h.setViewport(VIEWPORTS[0]);
    await h.navigate(`${BASE}/ru/`);
    await h.evaluate(`localStorage.removeItem('xyecoder-theme'); localStorage.setItem('xyecoder-motion', 'full')`);
    await h.navigate(`${BASE}/ru/`);
    await h.evaluate('window.scrollTo(0, 420)');
    await sleep(200);

    // Open: mid-animation screenshot + numeric frames.
    const openResult = await openAnimationCheck(h, 'interaction-open');
    await h.screenshot('interaction-open.png');

    // Background scroll must stay locked while the menu is open.
    const scrollBefore = await h.evaluate('window.scrollY');
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: 200,
      y: 600,
      deltaX: 0,
      deltaY: 480,
    });
    await sleep(400);
    const scrollAfter = await h.evaluate('window.scrollY');
    const scrollLocked = scrollBefore === scrollAfter;

    // Small swipe springs back and keeps the menu open. The trace proves the
    // panel follows with resistance (~0.55x) instead of 1:1 or not at all.
    let rect = await h.panelRect();
    const dragTrace = [];
    await h.swipe({x: rect.left + 24, y: rect.top + 24, dx: 48, steps: 6, trace: dragTrace});
    await sleep(600);
    const afterSmallSwipe = {
      stillOpen: await h.isMenuOpen(),
      baselineLeft: rect.left,
      leftDuringDrag: dragTrace,
      maxTravel: Math.max(...dragTrace.filter((value) => value !== null)) - rect.left,
      rawTravel: 48,
      leftSettled: await h.panelLeft(),
    };

    // Big swipe right: closes, panel leaves the DOM after the exit animation.
    rect = await h.panelRect();
    await h.swipe({x: rect.left + 24, y: rect.top + 24, dx: 150, steps: 10, stepDelay: 12});
    await sleep(120);
    const swipeClosingX = await h.panelLeft();
    await h.screenshot('interaction-swipe-closing.png');
    await sleep(600);
    const afterBigSwipe = {closed: !(await h.isMenuOpen()), leftWhileClosing: swipeClosingX};

    // A swipe must not eat the next tap: reopen and use a section row.
    await h.openMenu();
    await sleep(600);
    const scrollBeforeSection = await h.evaluate('window.scrollY');
    await h.evaluate(`(() => {
      const rows = [...document.querySelectorAll('[data-mobile-menu] nav button')];
      const target = rows.find((row) => row.textContent.includes('Projects') || row.textContent.includes('Проекты'));
      target?.click();
    })()`);
    await sleep(1100);
    const sectionNav = {
      closed: !(await h.isMenuOpen()),
      scrollBefore: scrollBeforeSection,
      scrollY: await h.evaluate('window.scrollY'),
    };

    // Esc closes and focus returns to the trigger.
    await h.openMenu();
    await sleep(500);
    const closeResult = await closeAnimationCheck(h, 'interaction-close');
    const focusReturned = await h.evaluate(
      `document.activeElement === document.querySelector('[data-mobile-menu-trigger]')`,
    );

    // Trigger state + overlay tap.
    await h.openMenu();
    await sleep(500);
    const triggerAriaLabel = await h.evaluate(
      `document.querySelector('[data-mobile-menu-trigger]').getAttribute('aria-label')`,
    );
    await h.touch('touchStart', [{x: 370, y: 40}]);
    await h.touch('touchEnd', []);
    await sleep(600);
    const closedByOverlay = !(await h.isMenuOpen());

    // Short viewport: the list overflows, vertical pan scrolls it, menu stays.
    await h.setViewport({width: 390, height: 480, name: '390x480'});
    await h.openMenu();
    await sleep(650);
    const scrollProbe = await h.evaluate(`(() => {
      const body = document.querySelector('[data-mobile-menu] .overflow-y-auto');
      return body ? {client: body.clientHeight, scroll: body.scrollHeight, top: body.scrollTop} : null;
    })()`);
    rect = await h.panelRect();
    await h.swipe({
      x: rect.left + rect.width / 2,
      y: rect.bottom - 70,
      dy: -80,
      steps: 8,
    });
    await sleep(400);
    const shortViewport = {
      stillOpen: await h.isMenuOpen(),
      probe: scrollProbe,
      after: await h.evaluate(`(() => {
        const body = document.querySelector('[data-mobile-menu] .overflow-y-auto');
        return body ? {client: body.clientHeight, scroll: body.scrollHeight, top: body.scrollTop} : null;
      })()`),
      panel: await h.panelRect(),
    };
    await h.screenshot('short-viewport-390x480.png');
    await h.pressEscape();
    await sleep(450);
    await h.setViewport(VIEWPORTS[0]);

    // Language switcher inside the menu: opens the select and switches locale.
    await h.navigate(`${BASE}/ru/`);
    await h.openMenu();
    await sleep(600);
    await h.evaluate(
      `document.querySelector('[data-mobile-menu] [data-slot="select-trigger"]')?.click()`,
    );
    await sleep(350);
    const selectOpen = await h.evaluate(
      `Boolean(document.querySelector('[data-slot="select-content"]'))`,
    );
    await h.screenshot('interaction-language-select.png');
    await h.evaluate(`(() => {
      const options = [...document.querySelectorAll('[data-slot="select-item"]')];
      const en = options.find((option) => option.textContent.trim() === 'EN');
      en?.click();
    })()`);
    await sleep(900);
    const languageSwitch = {
      selectOpen,
      url: await h.evaluate('location.pathname'),
      menuClosed: !(await h.isMenuOpen()),
    };

    // Active-page state: open the menu on /thoughts and capture it.
    await h.navigate(`${BASE}/ru/thoughts/`);
    await h.openMenu();
    await sleep(650);
    const activeRow = await h.evaluate(`(() => {
      const current = document.querySelector('[data-mobile-menu] [aria-current="page"]');
      return current ? current.textContent.trim() : null;
    })()`);
    await h.screenshot('active-thoughts-390x844-dark-ru.png');
    await h.pressEscape();
    await sleep(400);

    // ---- Reduced motion ----------------------------------------------------
    await h.navigate(`${BASE}/en/`);
    await h.evaluate(`localStorage.setItem('xyecoder-motion', 'minimal')`);
    await h.navigate(`${BASE}/en/`);
    const minimalLevel = await h.evaluate('document.documentElement.dataset.motionLevel');
    const reducedOpen = await openAnimationCheck(h, 'reduced-open');
    await h.screenshot('reduced-minimal-open.png');
    const reducedClose = await closeAnimationCheck(h, 'reduced-close');

    // System mode + emulated prefers-reduced-motion.
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{name: 'prefers-reduced-motion', value: 'reduce'}],
    });
    await h.evaluate(`localStorage.setItem('xyecoder-motion', 'system')`);
    await h.navigate(`${BASE}/en/`);
    const systemLevel = await h.evaluate('document.documentElement.dataset.motionLevel');
    const systemOpen = await openAnimationCheck(h, 'system-reduced-open');
    await h.pressEscape();
    await sleep(400);
    await cdp.send('Emulation.setEmulatedMedia', {features: []});

    report.scenarios.push({
      open: openResult.open,
      scrollLock: {before: scrollBefore, after: scrollAfter, locked: scrollLocked},
      smallSwipe: afterSmallSwipe,
      bigSwipe: afterBigSwipe,
      sectionNav,
      close: closeResult,
      focusReturned,
      triggerAriaLabel,
      closedByOverlay,
      shortViewport,
      languageSwitch,
      activeRow,
      reduced: {
        minimalLevel,
        open: reducedOpen.open,
        close: reducedClose,
        systemLevel,
        systemOpen: systemOpen.open,
      },
    });
  } finally {
    report.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
    cdp.close();
    proc.kill();
    console.log(JSON.stringify(report, null, 2));
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
