// Fetches the latest public posts of the Telegram channel at build time.
// Source: the public web preview (https://t.me/s/<channel>) - free, no API key,
// no bot token. On any failure the previously saved JSON (and its images) is kept.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const CHANNEL = process.env.TELEGRAM_CHANNEL || 'xyecoderaexe';
const CHANNEL_URL = `https://t.me/${CHANNEL}`;
const SOURCE_URL = `https://t.me/s/${CHANNEL}`;
const OUT_FILE = path.join(process.cwd(), 'src', 'data', 'telegram.json');
const IMAGE_DIR = path.join(process.cwd(), 'public', 'telegram');
const MAX_POSTS = 3;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const ENTITIES = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '};

export function decodeEntities(value) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

// Telegram renders post text as a small HTML fragment: links, bold spans and
// emoji wrappers. The site only needs readable plain text, so tags are dropped
// and block boundaries become newlines.
export function htmlToText(fragment) {
  return decodeEntities(
    fragment
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|blockquote|pre)>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function firstMatch(source, regex) {
  return regex.exec(source)?.[1] ?? null;
}

// Parses the channel preview page into posts, newest first. Service messages
// ("Channel created", pinned notices, ...) are skipped: they are not posts.
export function parseTelegramHtml(html, channel = CHANNEL) {
  const starts = [...html.matchAll(/<div class="tgme_widget_message\b[^"]*"[^>]*data-post="([^"]+)"/g)];
  const posts = [];

  for (let i = 0; i < starts.length; i++) {
    const start = starts[i];
    const block = html.slice(start.index, starts[i + 1]?.index ?? html.length);
    const openTag = block.slice(0, block.indexOf('>') + 1);
    if (/service_message/.test(openTag)) continue;

    const slug = start[1];
    const id = Number(slug.split('/').pop());
    if (!Number.isInteger(id)) continue;

    const date = firstMatch(block, /<time[^>]*datetime="([^"]+)"/);
    const textMatch = /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/.exec(block);
    const text = textMatch ? htmlToText(textMatch[1]) : '';

    const images = [];
    for (const match of block.matchAll(/background-image:url\('([^']+)'\)/g)) {
      if (match[1].startsWith('http') && !images.includes(match[1])) images.push(match[1]);
    }

    if (!text && images.length === 0) continue;
    posts.push({
      id,
      url: `https://t.me/${channel}/${id}`,
      date: date ? new Date(date).toISOString() : null,
      text,
      sourceImages: images,
    });
  }

  posts.sort((a, b) => a.id - b.id);
  return posts.slice(-MAX_POSTS).reverse();
}

// Previous saved data is the fallback: a post that still exists keeps its old
// local image when the new download fails, so a partial outage never empties a
// card that was already rendered successfully.
export function mergeTelegramPosts(previous, posts, downloaded) {
  const previousById = new Map((previous?.posts ?? []).map((post) => [post.id, post]));
  return posts.map((post) => {
    const old = previousById.get(post.id);
    const images = post.sourceImages
      .map((source, index) => downloaded.get(`${post.id}:${index}`))
      .filter(Boolean);
    return {
      id: post.id,
      url: post.url,
      date: post.date,
      text: post.text,
      images: images.length > 0 ? images : post.sourceImages.length === 0 ? [] : (old?.images ?? []),
    };
  });
}

export function hasUsablePosts(posts) {
  return Array.isArray(posts) && posts.length > 0 && posts.every((post) => Number.isInteger(post.id));
}

async function fetchText(url) {
  const res = await fetch(url, {headers: {'User-Agent': UA, Accept: 'text/html'}});
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.text();
}

async function fetchImage(url) {
  const res = await fetch(url, {headers: {'User-Agent': UA, Referer: 'https://t.me/'}});
  if (!res.ok) throw new Error(`GET image -> ${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!type.startsWith('image/')) throw new Error(`image content-type: ${type || 'unknown'}`);
  return Buffer.from(await res.arrayBuffer());
}

async function saveImage(buffer, id, index) {
  fs.mkdirSync(IMAGE_DIR, {recursive: true});
  const base = `post-${id}-${index}`;
  try {
    const {default: sharp} = await import('sharp');
    const webp = await sharp(buffer).resize({width: 720, height: 720, fit: 'inside', withoutEnlargement: true}).webp({quality: 78}).toBuffer();
    const file = `${base}.webp`;
    fs.writeFileSync(path.join(IMAGE_DIR, file), webp);
    return `/telegram/${file}`;
  } catch (error) {
    console.warn(`[fetch-telegram] sharp unavailable (${error.message}); keeping the original image`);
    const ext = /png/.test(buffer.subarray(0, 4).toString()) ? 'png' : 'jpg';
    const file = `${base}.${ext}`;
    fs.writeFileSync(path.join(IMAGE_DIR, file), buffer);
    return `/telegram/${file}`;
  }
}

function removeUnusedImages(used) {
  if (!fs.existsSync(IMAGE_DIR)) return;
  for (const file of fs.readdirSync(IMAGE_DIR)) {
    if (!used.has(`/telegram/${file}`)) fs.rmSync(path.join(IMAGE_DIR, file), {force: true});
  }
}

async function main() {
  let previous = null;
  if (fs.existsSync(OUT_FILE)) {
    try {
      previous = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
    } catch {
      console.warn('[fetch-telegram] previous data file is unreadable; it will be replaced on success');
    }
  }

  let posts;
  try {
    const html = await fetchText(SOURCE_URL);
    posts = parseTelegramHtml(html, CHANNEL);
    if (!hasUsablePosts(posts)) throw new Error('no posts found in the channel preview');
  } catch (error) {
    console.warn(`[fetch-telegram] ${error.message}. Keeping the previous data.`);
    return;
  }

  const downloaded = new Map();
  for (const post of posts) {
    for (const [index, url] of post.sourceImages.entries()) {
      try {
        downloaded.set(`${post.id}:${index}`, await saveImage(await fetchImage(url), post.id, index));
      } catch (error) {
        console.warn(`[fetch-telegram] post ${post.id} image ${index}: ${error.message}`);
      }
    }
  }

  const merged = mergeTelegramPosts(previous, posts, downloaded);
  const data = {
    channel: CHANNEL,
    channelUrl: CHANNEL_URL,
    fetchedAt: new Date().toISOString(),
    posts: merged,
  };
  fs.mkdirSync(path.dirname(OUT_FILE), {recursive: true});
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(data, null, 2)}\n`);
  removeUnusedImages(new Set(merged.flatMap((post) => post.images)));
  console.log(`[fetch-telegram] Wrote ${merged.length} posts to ${OUT_FILE}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
