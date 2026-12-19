'use client';

import {useEffect, useRef} from 'react';
import {useMotion} from '@/hooks/use-motion';

const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62,
  30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31,
  55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64);

const SPHERE = 0;
const RING = 1;
const DUST = 2;

const TILT_X = 0.42;
const TILT_Z = -0.32;
const LIGHT = normalize(-0.55, 0.5, 0.67);

const SHOCK_SPEED = 3.2;
const SHOCK_LIFE = 55;
const HOLD_DELAY = 180;

const BEAM_DURATION = 3.5;
const BEAM_FADE = 0.4;
const WARP_DURATION = 2.5;

function normalize(x: number, y: number, z: number): [number, number, number] {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

function createParticles(sphereCount: number, ringCount: number, dustCount: number) {
  const total = sphereCount + ringCount + dustCount;
  const kind = new Uint8Array(total);
  const a = new Float32Array(total);
  const b = new Float32Array(total);
  const c = new Float32Array(total);
  const d = new Float32Array(total);
  let i = 0;

  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let n = 0; n < sphereCount; n++, i++) {
    const y = sphereCount > 1 ? 1 - (n / (sphereCount - 1)) * 2 : 0;
    const r = Math.sqrt(1 - y * y);
    kind[i] = SPHERE;
    a[i] = Math.cos(golden * n) * r;
    b[i] = y;
    c[i] = Math.sin(golden * n) * r;
  }

  for (let n = 0; n < ringCount; n++, i++) {
    let radius = 1.45 + Math.random() * 0.75;
    if (radius > 1.78 && radius < 1.86) radius += 0.1;
    kind[i] = RING;
    a[i] = radius;
    b[i] = Math.random() * Math.PI * 2;
    c[i] = 1.32 / Math.pow(radius, 1.5);
    d[i] = 0.22 + Math.random() * 0.3;
  }

  for (let n = 0; n < dustCount; n++, i++) {
    kind[i] = DUST;
    a[i] = 1.3 + Math.pow(Math.random(), 0.7) * 7;
    b[i] = Math.random() * Math.PI * 2;
    c[i] = 0.2 + Math.random() * 0.35;
    d[i] = (Math.random() - 0.5) * 0.4;
  }

  return {
    total,
    kind,
    a,
    b,
    c,
    d,
    ox: new Float32Array(total),
    oy: new Float32Array(total),
    vx: new Float32Array(total),
    vy: new Float32Array(total),
  };
}

// Three parallax star layers, a few clustered nebula specks and slow drifting
// cosmic dust, all in normalized 0..1 space so they survive resizes.
function createStarfield(count: number) {
  const stars = [] as {x: number; y: number; depth: number; phase: number; speed: number}[];
  for (let i = 0; i < count; i++) {
    const depth = Math.random();
    stars.push({
      x: Math.random(),
      y: Math.random(),
      depth,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 1.4,
    });
  }
  const nebulae = [] as {x: number; y: number; spread: number; depth: number; count: number}[];
  for (let i = 0; i < 3; i++) {
    nebulae.push({
      x: 0.15 + Math.random() * 0.7,
      y: 0.15 + Math.random() * 0.5,
      spread: 0.08 + Math.random() * 0.12,
      depth: 0.15 + Math.random() * 0.2,
      count: Math.round(count * 0.25),
    });
  }
  const dust = [] as {x: number; y: number; depth: number; speed: number; phase: number}[];
  for (let i = 0; i < Math.round(count * 0.35); i++) {
    dust.push({
      x: Math.random(),
      y: Math.random(),
      depth: 0.2 + Math.random() * 0.8,
      speed: 0.02 + Math.random() * 0.05,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return {stars, nebulae, dust};
}

function readBrandColor(el: HTMLElement) {
  const [r, g, b] = getComputedStyle(el)
    .getPropertyValue('--accent-rgb')
    .split(',')
    .map((n) => Number(n.trim()));
  return {r, g, b};
}

export function DitherPlanet({className}: {className?: string}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const {detailScale, dprCap, ambientScale, reduced} = useMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pixelSize = 3 * (2 / dprCap);
    const color = readBrandColor(canvas);
    const tint = (alpha: number) => (alpha << 24) | (color.b << 16) | (color.g << 8) | color.r;

    let width = 1;
    let height = 1;
    let cx = 0;
    let cy = 0;
    let radius = 1;
    let wide = false;
    let brightness = new Float32Array(1);
    let halo = new Float32Array(1);
    let image = ctx.createImageData(1, 1);
    let pixels = new Uint32Array(image.data.buffer);

    // Adaptive detail: drops particle work when frames get expensive.
    let detail = Math.min(1, Math.max(0.35, detailScale));
    let frameMs = 16.7;
    let framesSeen = 0;

    let p = createParticles(0, 0, 0);
    let field = createStarfield(0);
    let sphereParticleCount = 0;

    const pointer = {x: -999, y: -999, px: -999, py: -999, inside: false, down: false, downAt: 0, holding: false};
    const parallax = {x: 0, y: 0, tx: 0, ty: 0};
    const shocks: {x: number; y: number; age: number; power: number}[] = [];
    const sparks: {x: number; y: number; vx: number; vy: number; age: number; life: number}[] = [];
    const shootingStars: {x: number; y: number; vx: number; vy: number; age: number; life: number}[] = [];

    const orbits = [
      {a: 1.85, b: 0.5, speed: 0.16, phase: 0.4, size: 0.085, moon: 0.32, moonSpeed: 2.6},
      {a: 2.5, b: 0.72, speed: -0.1, phase: 2.6, size: 0.06, moon: 0.22, moonSpeed: -3.4},
      {a: 1.35, b: 0.34, speed: 0.24, phase: 4.4, size: 0.045, moon: 0, moonSpeed: 0},
    ];

    const ufo = {
      x: -1,
      y: 0,
      vx: 0,
      vy: 0,
      lookX: 0,
      lookY: 0.3,
      size: 8,
      state: 'cruise' as 'cruise' | 'beam' | 'warp',
      until: 0,
      nextBeam: 6,
    };

    let time = 0;
    let last = performance.now();
    let frame = 0;
    let visible = false;
    let paused = false;
    let nextShootingStar = 4 * ambientScale;

    function meteorShower() {
      for (let i = 0; i < 3; i++) {
        const fromLeft = Math.random() < 0.5;
        shootingStars.push({
          x: fromLeft ? -10 : width * (0.3 + Math.random() * 0.6),
          y: Math.random() * height * 0.4,
          vx: fromLeft ? 2.2 + Math.random() * 1.4 : -1.6 - Math.random(),
          vy: 0.8 + Math.random() * 0.7,
          age: 0,
          life: 34 + Math.random() * 20,
        });
      }
    }

    function onSpace(event: Event) {
      const action = (event as CustomEvent<string>).detail;
      if (action === 'warp') {
        if (ufo.state === 'warp') return;
        ufo.state = 'warp';
        ufo.until = time + WARP_DURATION;
        ufo.vx = ufo.x < width / 2 ? -2.5 : 2.5;
        ufo.vy = -0.4;
        shocks.push({x: ufo.x, y: ufo.y, age: 0, power: 1.6});
        burst(ufo.x, ufo.y, 10, 0.8);
      } else if (action === 'meteor') {
        meteorShower();
      } else if (action === 'pause') {
        paused = true;
      } else if (action === 'resume') {
        paused = false;
        last = performance.now();
      }
    }

    function resize() {
      const rect = canvas!.getBoundingClientRect();
      const nextWidth = Math.max(1, Math.ceil(rect.width / pixelSize));
      const nextHeight = Math.max(1, Math.ceil(rect.height / pixelSize));
      if (nextWidth === width && nextHeight === height) return;
      width = nextWidth;
      height = nextHeight;
      canvas!.width = width;
      canvas!.height = height;
      wide = rect.width >= 900;
      if (wide) {
        cx = width * 0.84;
        cy = height * 0.6;
        radius = Math.min(width * 0.1, height * 0.2);
      } else {
        // On phones keep the scene in the top-right corner, clear of the headline.
        cx = width * 0.9;
        cy = height * 0.07;
        radius = Math.min(width * 0.11, height * 0.07);
      }
      brightness = new Float32Array(width * height);
      halo = new Float32Array(width * height);
      if (wide) {
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / radius;
            if (dist < 0.9 || dist > 1.6) continue;
            const rim = dist - 1.04;
            halo[y * width + x] = 0.32 * Math.exp(-(rim * rim) / 0.006) + 0.1 * Math.exp(-(rim * rim) / 0.08);
          }
        }
      }
      const area = width * height;
      const sphereBase = Math.round(Math.min(7000, Math.max(1200, radius * radius * 2.1)));
      const sphereCount = Math.max(360, Math.round(sphereBase * detailScale));
      sphereParticleCount = sphereCount;
      p = createParticles(sphereCount, Math.round(sphereCount * 0.35), Math.max(40, Math.round((area / 110) * detailScale)));
      field = createStarfield(Math.max(60, Math.round(Math.min(520, Math.max(140, area / 7)) * detailScale)));
      ufo.size = Math.max(7, radius * 0.4);
      if (ufo.x < 0) {
        ufo.x = width * 0.1;
        ufo.y = height * 0.3;
      }
      image = ctx!.createImageData(width, height);
      pixels = new Uint32Array(image.data.buffer);
    }

    function splat(x: number, y: number, value: number, size: number) {
      const x0 = x | 0;
      const y0 = y | 0;
      for (let dy = 0; dy < size; dy++) {
        const yy = y0 + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = 0; dx < size; dx++) {
          const xx = x0 + dx;
          if (xx < 0 || xx >= width) continue;
          const idx = yy * width + xx;
          if (brightness[idx] < value) brightness[idx] = value;
        }
      }
    }

    function drawStarfield() {
      const scroll = typeof window === 'undefined' ? 0 : window.scrollY / Math.max(1, window.innerHeight);
      for (const star of field.stars) {
        const depth = 0.25 + star.depth * 0.75;
        const px = star.x * width + parallax.x * 26 * depth;
        const py = star.y * height + parallax.y * 18 * depth - scroll * 46 * depth;
        const twinkle = 0.55 + 0.45 * Math.sin(time * star.speed + star.phase);
        splat(px, py, (0.16 + depth * 0.5) * twinkle, depth > 0.72 ? 2 : 1);
      }

      for (const nebula of field.nebulae) {
        for (let i = 0; i < nebula.count; i++) {
          const angle = i * 2.399 + nebula.depth * 10;
          const dist = Math.sqrt(i / nebula.count) * nebula.spread;
          const px = (nebula.x + Math.cos(angle) * dist) * width + parallax.x * 10 * nebula.depth;
          const py = (nebula.y + Math.sin(angle) * dist * 0.65) * height + parallax.y * 8 * nebula.depth;
          const shimmer = 0.5 + 0.5 * Math.sin(time * 0.6 + i * 0.7);
          splat(px, py, 0.07 + shimmer * 0.06, 1);
        }
      }

      for (const speck of field.dust) {
        const px = ((speck.x + time * speck.speed * 0.02) % 1) * width + parallax.x * 14 * speck.depth;
        const py = (speck.y + Math.sin(time * 0.2 + speck.phase) * 0.01) * height + parallax.y * 10 * speck.depth;
        splat(px, py, 0.1 + speck.depth * 0.12, 1);
      }
    }

    function drawOrbitBody(body: (typeof orbits)[number], angle: number, front: boolean) {
      const x = cx + Math.cos(angle) * body.a * radius;
      const y = cy + Math.sin(angle) * body.b * radius;
      const size = Math.max(2, body.size * radius);
      if (!front) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy < (radius * 0.98) ** 2) return;
      }
      for (let oy = -size; oy <= size; oy++) {
        for (let ox = -size; ox <= size; ox++) {
          const d = Math.sqrt(ox * ox + oy * oy) / size;
          if (d > 1) continue;
          const nx = ox / size;
          const ny = oy / size;
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          const lambert = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
          splat(x + ox, y + oy, 0.08 + lambert * 0.65, 1);
        }
      }
      if (body.moon) {
        const moonAngle = angle * body.moonSpeed;
        const mx = x + Math.cos(moonAngle) * size * 2.4;
        const my = y + Math.sin(moonAngle) * size * 1.4;
        splat(mx, my, 0.5, 1);
      }
    }

    function drawShootingStars(dt: number) {
      if (time > nextShootingStar && shootingStars.length < 2) {
        const fromLeft = Math.random() < 0.5;
        shootingStars.push({
          x: fromLeft ? -10 : width * (0.3 + Math.random() * 0.6),
          y: Math.random() * height * 0.4,
          vx: fromLeft ? 2.2 + Math.random() * 1.4 : -1.6 - Math.random(),
          vy: 0.8 + Math.random() * 0.7,
          age: 0,
          life: 34 + Math.random() * 20,
        });
        nextShootingStar = time + (8 + Math.random() * 10) * ambientScale;
      }
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const star = shootingStars[i];
        star.x += star.vx * dt;
        star.y += star.vy * dt;
        star.age += dt;
        const fade = 1 - star.age / star.life;
        for (let k = 0; k < 14; k++) {
          splat(star.x - star.vx * k * 0.9, star.y - star.vy * k * 0.9, fade * (1 - k / 14) * 0.8, 1);
        }
        if (star.age > star.life || star.x < -20 || star.x > width + 20 || star.y > height + 20) shootingStars.splice(i, 1);
      }
    }

    function drawSparks(dt: number) {
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        spark.vx *= Math.pow(0.96, dt);
        spark.vy *= Math.pow(0.96, dt);
        spark.age += dt;
        const fade = 1 - spark.age / spark.life;
        if (fade <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        splat(spark.x, spark.y, fade * 0.9, 1);
      }
    }

    function updateUfo(dt: number) {
      // Keep the UFO clear of the headline: right side above the terminal
      // on desktop, top-right corner on phones.
      const left = width * (wide ? 0.6 : 0.72);
      const right = width * (wide ? 0.92 : 0.95);
      const top = height * 0.08;
      const bottom = height * (wide ? 0.2 : 0.16);
      let lookX = Math.sign(ufo.vx) * 0.7;
      let lookY = 0.3;

      if (ufo.state === 'warp') {
        if (time > ufo.until) {
          ufo.state = 'cruise';
          ufo.x = wide || ufo.vx < 0 ? -ufo.size * 3 : width + ufo.size * 3;
          ufo.y = top + (bottom - top) * Math.random();
          ufo.vx = ufo.x < 0 ? 1.5 : -1.5;
          ufo.vy = 0;
          ufo.nextBeam = time + 6 + Math.random() * 6;
        } else {
          ufo.vx = Math.max(-14, Math.min(14, ufo.vx * Math.pow(1.06, dt)));
        }
      } else {
        const tx0 = left + (right - left) * (0.5 - 0.5 * Math.cos(time * 0.13));
        const ty0 = top + (bottom - top) * (0.5 + 0.5 * Math.sin(time * 0.17 + 1));
        let tx = tx0;
        let ty = ty0;

        if (pointer.inside) {
          const dx = pointer.x - ufo.x;
          const dy = pointer.y - ufo.y;
          const dist = Math.sqrt(dx * dx + dy * dy) + 0.001;
          lookX = dx / dist;
          lookY = dy / dist;
          tx = pointer.x - lookX * ufo.size * 3.5;
          ty = pointer.y - lookY * ufo.size * 3.5;
          ufo.nextBeam = Math.max(ufo.nextBeam, time + 6);
          if (ufo.state === 'beam') ufo.until = Math.min(ufo.until, time + BEAM_FADE);
          const flee = ufo.size * 2.2;
          if (dist < flee) {
            const push = (1 - dist / flee) * 0.5 * dt;
            ufo.vx -= lookX * push;
            ufo.vy -= lookY * push;
          }
        } else if (ufo.state === 'beam') {
          tx = ufo.x;
          ty = ufo.y;
          lookX = 0;
          lookY = 1;
        }

        if (ufo.state === 'beam' && time > ufo.until) {
          ufo.state = 'cruise';
          ufo.nextBeam = time + 10 + Math.random() * 8;
        } else if (ufo.state === 'cruise' && time > ufo.nextBeam) {
          ufo.state = 'beam';
          ufo.until = time + BEAM_DURATION;
        }

        tx = Math.max(left, Math.min(right, tx));
        ty = Math.max(top, Math.min(bottom, ty));
        ufo.vx += ((tx - ufo.x) * 0.002 - ufo.vx * 0.035) * dt;
        ufo.vy += ((ty - ufo.y) * 0.002 - ufo.vy * 0.035) * dt;

        for (const shock of shocks) {
          const dx = ufo.x - shock.x;
          const dy = ufo.y - shock.y;
          const dist = Math.sqrt(dx * dx + dy * dy) + 0.001;
          const front = dist - shock.age * SHOCK_SPEED;
          if (front > -12 && front < 6) {
            const power = (1 - shock.age / SHOCK_LIFE) * 0.5 * shock.power * dt;
            ufo.vx += (dx / dist) * power;
            ufo.vy += (dy / dist) * power;
          }
        }
      }

      const ease = Math.min(1, 0.12 * dt);
      ufo.lookX += (lookX - ufo.lookX) * ease;
      ufo.lookY += (lookY - ufo.lookY) * ease;
      ufo.x += ufo.vx * dt;
      ufo.y += ufo.vy * dt;

      if (ufo.state !== 'beam') return 0;
      const elapsed = time - (ufo.until - BEAM_DURATION);
      return Math.max(0, Math.min(1, elapsed / BEAM_FADE, (ufo.until - time) / BEAM_FADE));
    }

    function drawUfo(beam: number, beamTop: number, beamLength: number) {
      const s = ufo.size;
      const bob = Math.sin(time * 2.2) * s * 0.08;
      const oy = ufo.y + bob;

      if (beam > 0) {
        for (let row = 0; row < beamLength; row++) {
          const along = row / beamLength;
          const halfWidth = s * (0.35 + 1.05 * along);
          const band = 0.75 + 0.25 * Math.sin(row * 0.9 - time * 10);
          for (let col = -halfWidth; col <= halfWidth; col++) {
            const edge = 1 - Math.abs(col) / halfWidth;
            splat(ufo.x + col, beamTop + bob + row, beam * 0.62 * (1 - along * 0.8) * band * Math.sqrt(edge), 1);
          }
        }
      }

      if (ufo.state === 'warp') {
        const dir = Math.sign(ufo.vx);
        for (let k = 1; k < 24; k++) splat(ufo.x - dir * k * 2, oy, 0.7 * (1 - k / 24), 1);
      }

      const tilt = Math.max(-0.35, Math.min(0.35, ufo.vx * 0.2 + ufo.lookX * 0.12));
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const blink = Math.floor(time * 6) % 4;
      const eyeOpen = time % 4.3 > 0.14;
      const pupilX = ufo.lookX * s * 0.2;
      const pupilY = -s * 0.22 + ufo.lookY * s * 0.1;
      const pupilRadius = Math.max(1.1, s * 0.14) ** 2;
      for (let y = -s; y <= s * 0.6; y++) {
        for (let x = -s - 1; x <= s + 1; x++) {
          const rx = x * ct + y * st;
          const ry = -x * st + y * ct;
          let value = 0;
          const body = (rx / s) ** 2 + (ry / (s * 0.3)) ** 2;
          if (body < 1) value = body > 0.7 ? 0.95 : ry < 0 ? 0.8 : 0.45;
          if (ry < -s * 0.1) {
            const dome = (rx / (s * 0.42)) ** 2 + ((ry + s * 0.22) / (s * 0.36)) ** 2;
            if (dome < 1) value = 0.4;
          }
          if (eyeOpen && (rx - pupilX) ** 2 + (ry - pupilY) ** 2 < pupilRadius) value = 1;
          for (let light = 0; light < 4; light++) {
            const lx = rx - (light - 1.5) * s * 0.42;
            const ly = ry - s * 0.08;
            if (lx * lx + ly * ly < 1.6) value = light === blink ? 1 : 0.55;
          }
          if (value > 0) splat(ufo.x + x, oy + y, value, 1);
        }
      }
    }

    function step(dt: number) {
      time += dt / 60;
      const spin = time * 0.16;
      const cs = Math.cos(spin);
      const ss = Math.sin(spin);
      const ctilt = Math.cos(TILT_X);
      const stilt = Math.sin(TILT_X);
      const ctz = Math.cos(TILT_Z);
      const stz = Math.sin(TILT_Z);

      const mvx = pointer.inside ? pointer.x - pointer.px : 0;
      const mvy = pointer.inside ? pointer.y - pointer.py : 0;
      pointer.px = pointer.x;
      pointer.py = pointer.y;
      pointer.holding = pointer.down && performance.now() - pointer.downAt > HOLD_DELAY;

      parallax.tx = pointer.inside ? (pointer.x / width - 0.5) * 2 : 0;
      parallax.ty = pointer.inside ? (pointer.y / height - 0.5) * 2 : 0;
      const easeP = Math.min(1, 0.03 * dt);
      parallax.x += (parallax.tx - parallax.x) * easeP;
      parallax.y += (parallax.ty - parallax.y) * easeP;

      const beam = updateUfo(dt);
      const beamTop = ufo.y + ufo.size * 0.25;
      const beamLength = ufo.size * (wide ? 5.5 : 3);

      const repelRadius = Math.max(14, radius * 0.4);
      const wellRadius = Math.max(40, radius * 1.4);
      const damping = Math.pow(0.9, dt);

      brightness.fill(0);
      drawStarfield();

      // Orbiting bodies behind the planet.
      const orbitAngles = orbits.map((body) => body.phase + time * body.speed);
      if (wide) {
        orbits.forEach((body, i) => {
          if (Math.sin(orbitAngles[i]) < 0) drawOrbitBody(body, orbitAngles[i], false);
        });
      }

      const {ox, oy, vx, vy} = p;
      // On narrow screens render a small low-cost planet (sphere only) so the
      // space scene is visible on phones without the busy ring/dust.
      const limit = wide ? Math.floor(p.total * detail) : Math.floor(sphereParticleCount * Math.min(detail, 0.7));
      for (let i = 0; i < limit; i++) {
        const k = p.kind[i];
        let x = 0;
        let y = 0;
        let z = 0;
        let light = 0;
        let size = 2;
        let spring = 0.025;

        if (k === DUST) {
          const r = p.a[i] * radius;
          const angle = p.b[i] + time * (0.05 / Math.sqrt(p.a[i]));
          x = cx + Math.cos(angle) * r;
          y = cy + Math.sin(angle) * r * 0.45 + p.d[i] * radius;
          z = 1;
          light = p.c[i];
          size = 1;
          spring = 0.008;
        } else {
          let lx: number;
          let ly: number;
          let lz: number;
          if (k === SPHERE) {
            lx = p.a[i] * cs + p.c[i] * ss;
            ly = p.b[i];
            lz = -p.a[i] * ss + p.c[i] * cs;
          } else {
            const angle = p.b[i] + time * p.c[i];
            lx = Math.cos(angle) * p.a[i];
            ly = 0;
            lz = Math.sin(angle) * p.a[i];
          }

          const y1 = ly * ctilt - lz * stilt;
          const z1 = ly * stilt + lz * ctilt;
          const x2 = lx * ctz - y1 * stz;
          const y2 = lx * stz + y1 * ctz;

          if (k === SPHERE) {
            if (z1 < 0) continue;
            const lambert = x2 * LIGHT[0] + y2 * LIGHT[1] + z1 * LIGHT[2];
            // Surface detail in object space: it rotates with the planet, so
            // bands and maria visibly travel across the disc.
            const bands = 0.5 + 0.5 * Math.sin(y2 * 9 + Math.sin(x2 * 2.6) * 0.9 + Math.cos(z1 * 2.2) * 0.6);
            const maria =
              0.5 +
              0.5 *
                Math.sin(x2 * 4.7 + y2 * 3.1 + z1 * 2.3) *
                Math.sin(x2 * 1.7 - y2 * 5.3 + z1 * 4.7 + 1.7);
            const cap = Math.abs(y2) > 0.82 ? 0.18 : 0;
            light =
              (Math.max(0, lambert) * 0.95 + Math.pow(1 - z1, 3) * 0.25 + 0.04) *
              (0.72 + bands * 0.2 + maria * 0.16 + cap);
          } else {
            if (z1 < 0 && x2 * x2 + y2 * y2 < 1) continue;
            light = p.d[i];
            size = 1;
          }

          x = cx + x2 * radius;
          y = cy - y2 * radius;
          z = z1;
        }

        let fx = -ox[i] * spring;
        let fy = -oy[i] * spring;
        const px = x + ox[i];
        const py = y + oy[i];

        if (pointer.inside) {
          const dx = px - pointer.x;
          const dy = py - pointer.y;
          const dist = Math.sqrt(dx * dx + dy * dy) + 0.001;

          if (pointer.holding) {
            if (dist < wellRadius) {
              const pull = (1 - dist / wellRadius) * 0.9;
              fx += (-dx / dist) * pull + (-dy / dist) * pull * 0.6;
              fy += (-dy / dist) * pull + (dx / dist) * pull * 0.6;
            }
          } else if (dist < repelRadius) {
            const falloff = (1 - dist / repelRadius) ** 2;
            fx += (dx / dist) * falloff * 2.4 + mvx * falloff * 0.5;
            fy += (dy / dist) * falloff * 2.4 + mvy * falloff * 0.5;
          }
        }

        if (beam > 0) {
          const along = (py - beamTop) / beamLength;
          if (along > -0.15 && along < 1) {
            const halfWidth = ufo.size * (0.35 + 1.05 * Math.max(0, along));
            const across = px - ufo.x;
            if (Math.abs(across) < halfWidth) {
              fx -= across * 0.012 * beam;
              fy -= 0.16 * beam;
            }
          }
        }

        for (const shock of shocks) {
          const dx = px - shock.x;
          const dy = py - shock.y;
          const dist = Math.sqrt(dx * dx + dy * dy) + 0.001;
          const front = dist - shock.age * SHOCK_SPEED;
          if (front > -10 && front < 4) {
            const power = (1 - shock.age / SHOCK_LIFE) * Math.exp(-(front * front) / 18) * 3.2 * shock.power;
            fx += (dx / dist) * power;
            fy += (dy / dist) * power;
          }
        }

        vx[i] = (vx[i] + fx * dt) * damping;
        vy[i] = (vy[i] + fy * dt) * damping;
        ox[i] += vx[i] * dt;
        oy[i] += vy[i] * dt;

        const speed = Math.abs(vx[i]) + Math.abs(vy[i]);
        splat(px, py, Math.min(1, light + speed * 0.12) * (k === DUST ? 1 : 0.55 + z * 0.45), size);
      }

      // Orbiting bodies in front of the planet.
      if (wide) {
        orbits.forEach((body, i) => {
          if (Math.sin(orbitAngles[i]) >= 0) drawOrbitBody(body, orbitAngles[i], true);
        });
      }

      drawUfo(beam, beamTop, beamLength);
      drawShootingStars(dt);
      drawSparks(dt);

      for (let s = shocks.length - 1; s >= 0; s--) {
        const shock = shocks[s];
        const r = shock.age * SHOCK_SPEED;
        const fade = (1 - shock.age / SHOCK_LIFE) * 0.8;
        const steps = Math.max(24, Math.ceil(r * 6));
        for (let n = 0; n < steps; n++) {
          const angle = (n / steps) * Math.PI * 2;
          splat(shock.x + Math.cos(angle) * r, shock.y + Math.sin(angle) * r, fade, 1);
        }
        shock.age += dt;
        if (shock.age > SHOCK_LIFE) shocks.splice(s, 1);
      }
    }

    function draw() {
      const solid = tint(190);
      const dim = tint(95);
      const faint = tint(50);
      pixels.fill(0);
      for (let y = 0; y < height; y++) {
        const row = (y & 7) * 8;
        const offset = y * width;
        for (let x = 0; x < width; x++) {
          const idx = offset + x;
          const value = brightness[idx] + halo[idx];
          if (value > BAYER[row + (x & 7)]) {
            pixels[idx] = value > 0.72 ? solid : value > 0.35 ? dim : faint;
          }
        }
      }
      ctx!.putImageData(image, 0, 0);
    }

    function loop(now: number) {
      if (!visible) return;
      frame = requestAnimationFrame(loop);
      const raw = now - last;
      if (raw < 14) return; // ~60fps cap
      const dt = Math.min(2, raw / (1000 / 60));
      last = now;
      if (paused) return;

      frameMs += (raw - frameMs) * 0.05;
      const floor = reduced ? 0.35 : 0.5;
      if (++framesSeen > 90) {
        framesSeen = 0;
        if (frameMs > 24 && detail > floor) detail = Math.max(floor, detail - 0.1);
        else if (frameMs < 15 && detail < 1) detail = Math.min(1, detail + 0.05);
      }

      step(dt);
      draw();
    }

    function toLocal(e: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
      const x = (e.clientX - rect.left) / pixelSize;
      const y = (e.clientY - rect.top) / pixelSize;
      return {x, y, inside: x >= 0 && y >= 0 && x <= width && y <= height};
    }

    function onPointerMove(e: PointerEvent) {
      if (!visible) return;
      const local = toLocal(e);
      if (!pointer.inside && local.inside) {
        pointer.px = local.x;
        pointer.py = local.y;
      }
      pointer.x = local.x;
      pointer.y = local.y;
      pointer.inside = local.inside;
    }

    function burst(x: number, y: number, count: number, power: number) {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const speed = (0.4 + Math.random() * 0.9) * power;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          age: 0,
          life: 28 + Math.random() * 24,
        });
      }
    }

    function onPointerDown(e: PointerEvent) {
      onPointerMove(e);
      if (!visible || !pointer.inside) return;
      if ((e.target as Element).closest('a, button, input, textarea, select, [role="button"]')) return;
      const dx = pointer.x - ufo.x;
      const dy = pointer.y - ufo.y;
      if (ufo.state !== 'warp' && dx * dx + dy * dy < (ufo.size * 1.4) ** 2) {
        ufo.state = 'warp';
        ufo.until = time + WARP_DURATION;
        ufo.vx = ufo.x < width / 2 ? -2.5 : 2.5;
        ufo.vy = -0.4;
        shocks.push({x: ufo.x, y: ufo.y, age: 0, power: 1.6});
        burst(ufo.x, ufo.y, 10, 0.8);
        return;
      }
      pointer.down = true;
      pointer.downAt = performance.now();
      burst(pointer.x, pointer.y, 8, 0.5);
    }

    function onPointerUp() {
      if (!pointer.down) return;
      if (pointer.inside) {
        shocks.push({x: pointer.x, y: pointer.y, age: 0, power: pointer.holding ? 2.4 : 1});
        burst(pointer.x, pointer.y, pointer.holding ? 18 : 12, pointer.holding ? 1.4 : 0.9);
      }
      pointer.down = false;
      pointer.holding = false;
    }

    function onPointerLeave() {
      pointer.inside = false;
      pointer.down = false;
    }

    function onVisibility() {
      if (document.hidden) {
        cancelAnimationFrame(frame);
      } else if (visible) {
        last = performance.now();
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(loop);
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      resize();
    });
    resizeObserver.observe(canvas);
    resize();

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      visible = entry.isIntersecting && !document.hidden;
      pointer.inside = false;
      pointer.down = false;
      if (visible) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    });
    intersectionObserver.observe(canvas);

    window.addEventListener('pointermove', onPointerMove, {passive: true});
    window.addEventListener('pointerdown', onPointerDown, {passive: true});
    window.addEventListener('pointerup', onPointerUp, {passive: true});
    window.addEventListener('xyecoder:space', onSpace);
    document.addEventListener('visibilitychange', onVisibility);
    document.documentElement.addEventListener('pointerleave', onPointerLeave);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('xyecoder:space', onSpace);
      document.removeEventListener('visibilitychange', onVisibility);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [detailScale, dprCap, ambientScale, reduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{imageRendering: 'pixelated'}}
    />
  );
}
