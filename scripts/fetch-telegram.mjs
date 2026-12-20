// Fetches the public Telegram channel preview (https://t.me/s/<channel>) at
// build time and turns it into the v2 feed data used by the site.
//
// Design:
// - no API key, no bot token: only the public web preview is read;
// - pages are paginated with ?before=<oldest id> until exhausted or ~100 posts;
// - every piece of untrusted Telegram HTML goes through sanitizeTelegramHtml,
//   the single entry point for the allowed subset;
// - media is downloaded into public/telegram (photos -> webp, videos only when
//   small enough) within a total byte budget;
// - previous data is merged (dedupe by id, archive, edit detection) and on ANY
//   failure the previous json files stay untouched (last good version).
//
// All pure helpers are exported so scripts/__tests__ can test them directly.

import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const CHANNEL = process.env.TELEGRAM_CHANNEL || 'xyecoderaexe';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_PAGES = 10;
const MAX_POSTS = 100;
const MEDIA_BUDGET = 60 * 1024 * 1024;
const VIDEO_LIMIT = 6 * 1024 * 1024;
const VOICE_LIMIT = 8 * 1024 * 1024;
const IMAGE_MAX_WIDTH = 1280;
const IMAGE_QUALITY = 80;

const ENTITIES = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0'};

export function decodeEntities(value) {
  return String(value ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

function safeCodePoint(code) {
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function attributeValue(attributes, name) {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const match = re.exec(attributes ?? '');
  if (!match) return null;
  return match[2] ?? match[3] ?? match[4] ?? null;
}

const ALLOWED_TAGS = new Set([
  'a',
  'b',
  'strong',
  'i',
  'em',
  'u',
  'ins',
  's',
  'strike',
  'del',
  'code',
  'pre',
  'blockquote',
  'br',
  'span',
]);

// The only place untrusted Telegram HTML is turned into the allowed subset:
// a[href] http(s) only, b/strong/i/em/u/ins/s/strike/del/code/pre/blockquote/br,
// span.tg-spoiler. Telegram emoji wrappers (<i class="emoji"><b>😀</b></i>)
// become their inner unicode. Everything else is dropped and text is escaped.
export function sanitizeTelegramHtml(fragment) {
  let source = String(fragment ?? '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<i\b[^>]*class="[^"]*\bemoji\b[^"]*"[^>]*>\s*<b>([\s\S]*?)<\/b>\s*<\/i>/gi, '$1')
    .replace(/<i\b[^>]*class="[^"]*\bemoji\b[^"]*"[^>]*>([\s\S]*?)<\/i>/gi, '$1');

  let out = '';
  let last = 0;
  const stack = [];
  const pushText = (raw) => {
    out += escapeHtml(decodeEntities(raw));
  };

  const tagRe = /<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g;
  for (const match of source.matchAll(tagRe)) {
    pushText(source.slice(last, match.index));
    last = match.index + match[0].length;
    const closing = match[1] === '/';
    const name = match[2].toLowerCase();
    const attributes = match[3] ?? '';
    if (!ALLOWED_TAGS.has(name)) continue;

    if (name === 'br') {
      if (!closing) out += '<br>';
      continue;
    }

    if (closing) {
      const index = stack.lastIndexOf(name);
      if (index !== -1) {
        while (stack.length > index) out += `</${stack.pop()}>`;
      }
      continue;
    }

    if (name === 'a') {
      const href = attributeValue(attributes, 'href');
      const decoded = href ? decodeEntities(href).trim() : '';
      if (/^https?:\/\//i.test(decoded)) {
        out += `<a href="${escapeAttribute(decoded)}">`;
        stack.push('a');
      }
      continue;
    }

    if (name === 'span') {
      const className = attributeValue(attributes, 'class') ?? '';
      if (/\btg-spoiler\b/.test(className)) {
        out += '<span class="tg-spoiler">';
        stack.push('span');
      }
      continue;
    }

    out += `<${name}>`;
    stack.push(name);
  }
  pushText(source.slice(last));
  while (stack.length > 0) out += `</${stack.pop()}>`;
  return out;
}

// Plain-text fallback. Works on sanitized HTML (entities are escaped there) and
// on raw Telegram markup alike.
export function htmlToText(fragment) {
  return decodeEntities(
    String(fragment ?? '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<blockquote\b[^>]*>/gi, '\n')
      .replace(/<\/(p|div|blockquote|pre)>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\u00a0/g, ' ')
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Extracts the balanced inner HTML of a <div> starting at openIndex.
function extractDiv(source, openIndex) {
  const openEnd = source.indexOf('>', openIndex);
  if (openEnd === -1) return null;
  let depth = 1;
  const re = /<div\b|<\/div\s*>/gi;
  re.lastIndex = openEnd + 1;
  let match;
  while ((match = re.exec(source))) {
    if (match[0][1] === '/') {
      depth -= 1;
      if (depth === 0) return source.slice(openEnd + 1, match.index);
    } else {
      depth += 1;
    }
  }
  return source.slice(openEnd + 1);
}

function findOpenTagByClass(source, className) {
  const re = new RegExp(`<div\\b[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*>`, 'i');
  const match = re.exec(source);
  return match ? {index: match.index, tag: match[0]} : null;
}

function divInnerByClass(source, className) {
  const open = findOpenTagByClass(source, className);
  return open ? extractDiv(source, open.index) : null;
}

function textByClass(source, className) {
  const inner = divInnerByClass(source, className);
  return inner == null ? null : htmlToText(inner);
}

function firstMatch(source, regex) {
  return regex.exec(source)?.[1] ?? null;
}

export function parseChannelInfo(html) {
  const header = divInnerByClass(html, 'tgme_channel_info_header');
  const title =
    textByClass(html, 'tgme_channel_info_header_title') ?? textByClass(html, 'tgme_header_title') ?? null;
  const description = textByClass(html, 'tgme_channel_info_description');
  const avatar =
    (header && /<img\b[^>]*src="([^"]+)"/i.exec(header)?.[1]) ??
    firstMatch(html, /<meta property="og:image" content="([^"]+)"/i) ??
    null;
  return {title, description, avatarUrl: avatar};
}

function backgroundImage(style) {
  const match = /background-image\s*:\s*url\('([^']+)'\)/i.exec(style ?? '');
  return match ? decodeEntities(match[1]) : null;
}

function parsePhotoAnchor(block, index, attributes) {
  const style = attributeValue(attributes, 'style') ?? '';
  const sourceUrl = backgroundImage(style);
  if (!sourceUrl) return null;
  const width = Number(/width\s*:\s*(\d+)px/i.exec(style)?.[1] ?? 0) || 0;
  const explicitHeight = Number(/height\s*:\s*(\d+)px/i.exec(style)?.[1] ?? 0) || 0;
  let height = explicitHeight;
  if (!height) {
    const tail = block.slice(index, index + 1200);
    const ratio = Number(
      /tgme_widget_message_photo\b[^>]*style="[^"]*padding-top\s*:\s*([\d.]+)%/i.exec(tail)?.[1] ??
        /padding-top\s*:\s*([\d.]+)%/i.exec(tail)?.[1] ??
        0,
    );
    if (width > 0 && ratio > 0) height = Math.round((width * ratio) / 100);
  }
  return {type: 'photo', sourceUrl, width, height};
}

function parseVideoAnchor(block, index, attributes) {
  const tail = block.slice(index, index + 5000);
  const posterUrl = backgroundImage(
    /class="[^"]*\btgme_widget_message_video_thumb\b[^"]*"[^>]*style="([^"]*)"/i.exec(tail)?.[1] ?? '',
  );
  const videoTag = /<video\b[^>]*>/i.exec(tail)?.[0] ?? '';
  const sourceUrl = videoTag ? attributeValue(videoTag.slice(6), 'src') : null;
  const wrapStyle =
    /class="[^"]*\btgme_widget_message_video_wrap\b[^"]*"[^>]*style="([^"]*)"/i.exec(tail)?.[1] ?? '';
  const width = Number(/width\s*:\s*(\d+)px/i.exec(wrapStyle)?.[1] ?? 0) || 0;
  const ratio = Number(/padding-top\s*:\s*([\d.]+)%/i.exec(wrapStyle)?.[1] ?? 0) || 0;
  const isGif =
    /\bgif\b/i.test(attributes) || /\bloop\b/i.test(videoTag) || /\.gif(?:$|\?)/i.test(sourceUrl ?? '');
  return {
    type: isGif ? 'gif' : 'video',
    sourceUrl: sourceUrl ? decodeEntities(sourceUrl) : '',
    posterUrl,
    width,
    height: width > 0 && ratio > 0 ? Math.round((width * ratio) / 100) : 0,
  };
}

// "0:12" / "1:02:03" -> seconds.
export function parseDuration(value) {
  const text = String(value ?? '').trim();
  if (!text) return 0;
  const parts = text.split(':').map((part) => Number(part));
  if (parts.some((part) => !Number.isFinite(part) || part < 0)) return 0;
  return Math.round(parts.reduce((total, part) => total * 60 + part, 0));
}

// Telegram embeds the voice waveform in data-waveform as a list of amplitudes.
// The exact scale differs between web clients, so values are normalised to
// 0..100 and the raw shape is preserved.
export function parseWaveform(value) {
  const numbers = String(value ?? '')
    .split(/[,\s;]+/)
    .map((part) => Number(part))
    .filter((part) => Number.isFinite(part) && part >= 0);
  if (numbers.length < 4) return undefined;
  const max = Math.max(...numbers);
  if (max <= 0) return undefined;
  const scale = max <= 1 ? 100 : max <= 100 ? 1 : 100 / max;
  return numbers.slice(0, 120).map((part) => Math.max(1, Math.round(part * scale)));
}

function parseVoiceTag(block, index, attributes) {
  const src = attributeValue(attributes, 'src');
  if (!src) return null;
  const tail = block.slice(index, index + 4000);
  const durationText = textByClass(tail, 'tgme_widget_message_voice_duration') ?? '';
  const waveform = parseWaveform(attributeValue(attributes, 'data-waveform'));
  return {
    type: 'voice',
    sourceUrl: decodeEntities(src).trim(),
    duration: parseDuration(durationText),
    ...(waveform ? {waveform} : {}),
  };
}

function parseRoundVideoAnchor(block, index) {
  const tail = block.slice(index, index + 5000);
  const videoTag = /<video\b[^>]*class="[^"]*\btgme_widget_message_roundvideo\b[^"]*"[^>]*>/i.exec(tail)?.[0] ??
    /<video\b[^>]*>/i.exec(tail)?.[0] ??
    '';
  const sourceUrl = videoTag ? attributeValue(videoTag.slice(6), 'src') : null;
  const posterUrl = backgroundImage(
    /class="[^"]*\btgme_widget_message_roundvideo_thumb\b[^"]*"[^>]*style="([^"]*)"/i.exec(tail)?.[1] ?? '',
  );
  const durationText =
    firstMatch(tail, /class="[^"]*\btgme_widget_message_roundvideo_duration\b[^"]*"[^>]*>([^<]*)</i) ??
    textByClass(tail, 'tgme_widget_message_roundvideo_duration') ??
    '';
  return {
    type: 'video_note',
    sourceUrl: sourceUrl ? decodeEntities(sourceUrl) : '',
    posterUrl,
    width: 0,
    height: 0,
    duration: parseDuration(durationText),
  };
}

function parseDocumentAnchor(block, index, attributes) {
  const href = attributeValue(attributes, 'href');
  const end = block.indexOf('</a>', index);
  const inner = block.slice(index, end === -1 ? index + 4000 : end);
  const title = textByClass(inner, 'tgme_widget_message_document_title') ?? '';
  const extra = textByClass(inner, 'tgme_widget_message_document_extra') ?? '';
  const sizeMatch = /(\d+(?:[.,]\d+)?)\s*(b|kb|kib|mb|mib|gb|gib)\b/i.exec(extra);
  const units = {b: 1, kb: 1024, kib: 1024, mb: 1024 ** 2, mib: 1024 ** 2, gb: 1024 ** 3, gib: 1024 ** 3};
  const fileSize = sizeMatch
    ? Math.round(Number(sizeMatch[1].replace(',', '.')) * (units[sizeMatch[2].toLowerCase()] ?? 1))
    : 0;
  const mask = /class="[^"]*\btgme_widget_message_document_icon\b[^"]*"[^>]*style="[^"]*mask-image\s*:\s*url\('([^']+)'\)/i.exec(inner)?.[1];
  const ext =
    (/\.([a-z0-9]{1,5})(?:$|[?"'])/i.exec(title)?.[1] ??
      (mask && /\.([a-z0-9]{1,5})(?:$|[?"'])/i.exec(mask)?.[1]) ??
      '')
      .toLowerCase();
  const decodedHref = href ? decodeEntities(href).trim() : '';
  return {
    type: 'document',
    sourceUrl: '',
    href: /^https?:\/\//i.test(decodedHref) ? decodedHref : '',
    title: title || extra || 'document',
    fileSize,
    ext,
    width: 0,
    height: 0,
  };
}

function parseLinkPreviewAnchor(block, index, attributes) {
  const url = attributeValue(attributes, 'href');
  if (!url) return null;
  const end = block.indexOf('</a>', index);
  const inner = block.slice(index, end === -1 ? index + 5000 : end);
  const siteName = textByClass(inner, 'link_preview_site_name') ?? undefined;
  const title = textByClass(inner, 'link_preview_title') ?? undefined;
  const description = textByClass(inner, 'link_preview_description') ?? undefined;
  const imageUrl =
    backgroundImage(
      /class="[^"]*\blink_preview_image\b[^"]*"[^>]*style="([^"]*)"/i.exec(inner)?.[1] ?? '',
    ) ?? firstMatch(inner, /<img\b[^>]*src="([^"]+)"/i);
  return {
    url: decodeEntities(url).trim(),
    ...(title ? {title} : {}),
    ...(description ? {description} : {}),
    ...(siteName ? {siteName} : {}),
    ...(imageUrl ? {imageUrl: decodeEntities(imageUrl)} : {}),
  };
}

function postEdited(block) {
  return (
    /class="tgme_widget_message_meta[^"]*"[^>]*>\s*edited\b/i.test(block) ||
    /\bedited\s*(?:&nbsp;|\s)*<a\b[^>]*tgme_widget_message_date/i.test(block)
  );
}

// Parses one t.me/s page. Returns channel metadata plus posts, newest first.
export function parseTelegramPage(html, channel = CHANNEL) {
  const channelInfo = parseChannelInfo(html);
  const starts = [];
  const messageRe = /<div\b[^>]*class="[^"]*\btgme_widget_message\b[^"]*"[^>]*>/g;
  for (const match of html.matchAll(messageRe)) starts.push({index: match.index, tag: match[0]});

  const posts = [];
  const messageIds = [];
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i];
    const block = html.slice(start.index, starts[i + 1]?.index ?? html.length);

    const slug = firstMatch(start.tag, /data-post="([^"]+)"/);
    if (!slug) continue;
    const id = Number(slug.split('/').pop());
    if (!Number.isInteger(id)) continue;
    // Service messages are not posts, but they still prove which ids exist in
    // the fetched window - the deletion check needs them.
    messageIds.push(id);
    if (/service_message/.test(start.tag)) continue;

    const dateRaw = firstMatch(block, /<time[^>]*datetime="([^"]+)"/);
    const parsedDate = dateRaw ? new Date(dateRaw) : null;
    const date = parsedDate && !Number.isNaN(parsedDate.valueOf()) ? parsedDate.toISOString() : null;

    const textDiv = findOpenTagByClass(block, 'tgme_widget_message_text');
    const textHtml = textDiv ? sanitizeTelegramHtml(extractDiv(block, textDiv.index) ?? '') : '';
    const text = htmlToText(textHtml);

    const media = [];
    let linkPreview;
    const order = [];
    // The round-video player is a <div> in the real preview markup (an <a> in
    // older/fixture shapes); every other media wrapper is an <a>/<audio>.
    for (const anchor of block.matchAll(/<(a|audio|div)\b([^>]*)>/g)) {
      const tag = anchor[1].toLowerCase();
      const attributes = anchor[2] ?? '';
      const className = attributeValue(attributes, 'class') ?? '';
      if (tag === 'div' && !/\btgme_widget_message_roundvideo_player\b/.test(className)) continue;
      if (tag === 'audio') {
        if (/\btgme_widget_message_voice\b/.test(className)) {
          const item = parseVoiceTag(block, anchor.index, attributes);
          if (item) order.push({index: anchor.index, kind: 'media', item});
        }
      } else if (/\btgme_widget_message_photo_wrap\b/.test(className)) {
        const item = parsePhotoAnchor(block, anchor.index, attributes);
        if (item) order.push({index: anchor.index, kind: 'media', item});
      } else if (/\btgme_widget_message_roundvideo_player\b/.test(className)) {
        const item = parseRoundVideoAnchor(block, anchor.index);
        if (item && (item.posterUrl || item.sourceUrl)) order.push({index: anchor.index, kind: 'media', item});
      } else if (/\btgme_widget_message_video_player\b/.test(className)) {
        const item = parseVideoAnchor(block, anchor.index, attributes);
        if (item && (item.posterUrl || item.sourceUrl)) order.push({index: anchor.index, kind: 'media', item});
      } else if (/\btgme_widget_message_document_wrap\b/.test(className)) {
        const item = parseDocumentAnchor(block, anchor.index, attributes);
        if (item) order.push({index: anchor.index, kind: 'media', item});
      } else if (/\btgme_widget_message_link_preview\b/.test(className) && !linkPreview) {
        const item = parseLinkPreviewAnchor(block, anchor.index, attributes);
        if (item) order.push({index: anchor.index, kind: 'link', item});
      }
    }
    for (const entry of order.sort((a, b) => a.index - b.index)) {
      if (entry.kind === 'media') media.push(entry.item);
      else linkPreview = entry.item;
    }

    if (!text && media.length === 0 && !linkPreview) continue;
    posts.push({
      id,
      url: `https://t.me/${channel}/${id}`,
      date,
      edited: postEdited(block),
      textHtml,
      text,
      media,
      ...(linkPreview ? {linkPreview} : {}),
    });
  }

  posts.sort((a, b) => b.id - a.id);
  return {channel: channelInfo, posts, messageIds};
}

export function hasUsablePosts(posts) {
  return (
    Array.isArray(posts) && posts.length > 0 && posts.every((post) => Number.isInteger(post?.id))
  );
}

function sourceUrl(channel = CHANNEL) {
  return `https://t.me/s/${channel}`;
}

async function defaultFetchText(url) {
  const res = await fetch(url, {
    headers: {'User-Agent': UA, Accept: 'text/html'},
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.text();
}

async function defaultFetchBinary(url, {maxBytes} = {}) {
  const res = await fetch(url, {
    headers: {'User-Agent': UA, Referer: 'https://t.me/'},
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  const contentType = res.headers.get('content-type') ?? '';
  const declared = Number(res.headers.get('content-length') ?? 0);
  if (maxBytes && declared > maxBytes) throw new Error(`too large (${declared} bytes)`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (maxBytes && buffer.length > maxBytes) throw new Error(`too large (${buffer.length} bytes)`);
  return {buffer, contentType};
}

async function defaultProcessImage(buffer, {maxWidth = IMAGE_MAX_WIDTH, quality = IMAGE_QUALITY, fit = 'inside'} = {}) {
  const {default: sharp} = await import('sharp');
  const result = await sharp(buffer)
    .rotate()
    .resize({width: maxWidth, height: maxWidth, fit, withoutEnlargement: true})
    .webp({quality})
    .toBuffer({resolveWithObject: true});
  return {buffer: result.data, width: result.info.width, height: result.info.height};
}

// Fetches the preview and its older pages. Stops when the history is
// exhausted (an empty page), when the page stops making progress, or at the
// page/post caps. `complete` means the id range [coveredMinId, newest] was
// fetched in full: only then is an absent id proof of deletion. A cap-limited
// run is still complete for that bounded window; older ids are an archive.
export async function fetchChannelPages({
  channel = CHANNEL,
  fetchText = defaultFetchText,
  maxPages = MAX_PAGES,
  maxPosts = MAX_POSTS,
} = {}) {
  const pages = [];
  const seen = new Set();
  const allIds = [];
  let before = null;
  let complete = false;
  let reason = 'incomplete';
  for (let index = 0; index < maxPages; index++) {
    const url = before == null ? sourceUrl(channel) : `${sourceUrl(channel)}?before=${before}`;
    const html = await fetchText(url);
    const parsed = parseTelegramPage(html, channel);
    pages.push({url, channel: parsed.channel, posts: parsed.posts});
    allIds.push(...parsed.messageIds);
    for (const post of parsed.posts) seen.add(post.id);

    if (parsed.messageIds.length === 0) {
      complete = true;
      reason = 'history-start';
      break;
    }
    if (seen.size >= maxPosts || index === maxPages - 1) {
      complete = true;
      reason = 'cap';
      break;
    }
    const oldest = Math.min(...parsed.messageIds);
    if (before != null && oldest >= before) {
      reason = 'no-progress';
      break;
    }
    before = oldest;
  }
  const ids = [...allIds, ...seen];
  const coveredMinId = ids.length > 0 ? Math.min(...ids) : null;
  return {pages, complete, coveredMinId, reason};
}

// Flattens paginated pages into one newest-first list, deduped by post id.
export function collectPosts(pages, maxPosts = MAX_POSTS) {
  const byId = new Map();
  for (const page of pages ?? []) {
    for (const post of page?.posts ?? []) {
      if (!byId.has(post.id)) byId.set(post.id, post);
    }
  }
  return [...byId.values()].sort((a, b) => b.id - a.id).slice(0, maxPosts);
}

export function contentSignature(post) {
  return JSON.stringify([
    post?.date ?? null,
    post?.textHtml ?? post?.text ?? '',
    (post?.media ?? []).map((item) => [
      item.type,
      item.width ?? 0,
      item.height ?? 0,
      item.duration ?? 0,
      item.title ?? '',
      item.fileSize ?? 0,
      item.ext ?? '',
      item.waveform ? item.waveform.join(',') : '',
    ]),
    post?.linkPreview ? [post.linkPreview.url, post.linkPreview.title ?? '', post.linkPreview.siteName ?? ''] : null,
  ]);
}

// Normalizes an older saved post (v1 had `images: string[]`) to the v2 shape.
export function toV2Post(post) {
  if (!post) return post;
  if (Array.isArray(post.media) && typeof post.textHtml === 'string') return post;
  const media = Array.isArray(post.media)
    ? post.media
    : (post.images ?? []).map((src) => ({type: 'photo', src, width: 0, height: 0}));
  return {
    id: post.id,
    url: post.url,
    date: post.date ?? null,
    edited: Boolean(post.edited),
    textHtml: post.textHtml ?? '',
    text: post.text ?? '',
    media,
    ...(post.linkPreview ? {linkPreview: post.linkPreview} : {}),
  };
}

// Keeps the useful metadata of a media item that could not be downloaded, so
// the UI can show a document card or a link to the original post instead of an
// empty player.
function undownloadedMedia(item) {
  const base = {
    type: item.type,
    src: '',
    width: item.width ?? 0,
    height: item.height ?? 0,
  };
  if (item.type === 'document') {
    return {
      ...base,
      title: item.title ?? 'document',
      fileSize: item.fileSize ?? 0,
      ext: item.ext ?? '',
      ...(item.href ? {href: item.href} : {}),
    };
  }
  if (item.type === 'voice' || item.type === 'video_note' || item.type === 'video' || item.type === 'gif') {
    return {
      ...base,
      ...(item.duration ? {duration: item.duration} : {}),
      ...(item.waveform ? {waveform: item.waveform} : {}),
    };
  }
  return null;
}

// Merges freshly parsed posts with the previous feed:
// - dedupe by id (fresh wins),
// - posts that scrolled out of the preview are kept as an archive,
// - when the fetch was COMPLETE, a post absent from the fetched id window is a
//   real deletion and is dropped (with its media, cleaned up by the caller);
//   posts older than the window stay archived,
// - edits are detected with a content hash and the content is updated,
// - a media item whose download failed falls back to the previous local file.
export function mergeTelegramPosts(
  previousPosts,
  freshPosts,
  {downloaded = new Map(), maxPosts = MAX_POSTS, complete = false, coveredMinId = null} = {},
) {
  const previousById = new Map(
    (previousPosts ?? [])
      .filter((post) => post && Number.isInteger(post.id))
      .map((post) => [post.id, toV2Post(post)]),
  );
  const freshIds = new Set();
  const merged = freshPosts.map((post) => {
    freshIds.add(post.id);
    const old = previousById.get(post.id);

    const media = [];
    const oldPool = old?.media ?? [];
    const usedOld = new Set();
    (post.media ?? []).forEach((item, index) => {
      const got = downloaded.get(`${post.id}:${index}`);
      if (got) {
        media.push(got);
        return;
      }
      // Download failed: reuse the first unused previous media of the same type
      // (indices may shift when a post gains or loses media).
      const fallback = oldPool.findIndex((entry, oldIndex) => !usedOld.has(oldIndex) && entry.type === item.type);
      if (fallback !== -1) {
        usedOld.add(fallback);
        media.push(oldPool[fallback]);
        return;
      }
      const undownloaded = undownloadedMedia(item);
      if (undownloaded) media.push(undownloaded);
    });

    let linkPreview;
    if (post.linkPreview) {
      linkPreview = {...post.linkPreview};
      delete linkPreview.imageUrl;
      const image = downloaded.get(`${post.id}:preview`) ?? old?.linkPreview?.image;
      if (image) linkPreview.image = image;
      else delete linkPreview.image;
    }

    const oldSignature =
      old && typeof old.textHtml === 'string' && old.textHtml ? contentSignature(old) : null;
    const edited = Boolean(post.edited) || (oldSignature != null && oldSignature !== contentSignature(post));

    return {
      id: post.id,
      url: post.url,
      date: post.date ?? null,
      edited,
      textHtml: post.textHtml ?? '',
      text: post.text ?? '',
      media,
      ...(linkPreview ? {linkPreview} : {}),
    };
  });

  const archived = [...previousById.values()].filter((post) => {
    if (freshIds.has(post.id)) return false;
    if (!complete || coveredMinId == null) return true;
    // Inside the fully fetched window and absent => deleted. Below it => the
    // post merely fell out of the archive window, keep it.
    return post.id < coveredMinId;
  });
  return [...merged, ...archived].sort((a, b) => b.id - a.id).slice(0, maxPosts);
}

export function computeVersion(data) {
  const content = JSON.stringify({
    channel: data.channel,
    channelTitle: data.channelTitle,
    channelUrl: data.channelUrl,
    channelDescription: data.channelDescription ?? null,
    avatar: data.avatar ?? null,
    windowMinId: data.windowMinId ?? null,
    posts: data.posts,
  });
  return createHash('sha256').update(content).digest('hex').slice(0, 16);
}

export function buildManifest(data) {
  return {
    fetchedAt: data.fetchedAt,
    latestId: data.posts[0]?.id ?? 0,
    count: data.posts.length,
    version: computeVersion(data),
  };
}

function readJson(file, log) {
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    log?.warn?.(`[fetch-telegram] ${path.basename(file)} is unreadable; it will be replaced on success`);
    return null;
  }
}

function writeFileAtomic(file, content) {
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, file);
}

function mediaBasename(url) {
  return url && url.startsWith('/telegram/') ? path.basename(url) : null;
}

function cleanupOrphanMedia(mediaDir, used) {
  if (!fs.existsSync(mediaDir)) return;
  for (const file of fs.readdirSync(mediaDir)) {
    if (file === 'feed.json' || file === 'manifest.json') continue;
    if (!used.has(file)) fs.rmSync(path.join(mediaDir, file), {force: true});
  }
}

// Full pipeline. Everything is fetched and processed in memory first: the
// previous src/data/telegram.json, public/telegram/feed.json and manifest.json
// are only replaced after the whole run succeeded.
export async function syncTelegram(options = {}) {
  const {
    channel = CHANNEL,
    root = process.cwd(),
    fetchText = defaultFetchText,
    fetchBinary = defaultFetchBinary,
    processImage = defaultProcessImage,
    now = () => new Date(),
    maxPages = MAX_PAGES,
    maxPosts = MAX_POSTS,
    mediaBudget = MEDIA_BUDGET,
    log = console,
  } = options;

  const dataDir = path.join(root, 'src', 'data');
  const mediaDir = path.join(root, 'public', 'telegram');
  const outFile = path.join(dataDir, 'telegram.json');
  const feedFile = path.join(mediaDir, 'feed.json');
  const manifestFile = path.join(mediaDir, 'manifest.json');

  const previous = readJson(outFile, log);

  let history;
  try {
    history = await fetchChannelPages({channel, fetchText, maxPages, maxPosts});
  } catch (error) {
    log?.warn?.(`[fetch-telegram] ${error.message}. Keeping the previous data.`);
    return {ok: false, reason: error.message};
  }

  const {pages, complete, coveredMinId, reason: historyReason} = history;
  if (!complete) {
    // A partial history cannot prove a deletion and may be missing posts:
    // keep the last successful version instead of writing a guess.
    const reason = `incomplete history (${historyReason})`;
    log?.warn?.(`[fetch-telegram] ${reason}. Keeping the previous data.`);
    return {ok: false, reason};
  }

  const posts = collectPosts(pages, maxPosts);
  if (!hasUsablePosts(posts)) {
    const reason = 'no posts found in the channel preview';
    log?.warn?.(`[fetch-telegram] ${reason}. Keeping the previous data.`);
    return {ok: false, reason};
  }

  const channelInfo =
    pages.find((page) => page.channel?.title)?.channel ?? pages[0]?.channel ?? {};

  const mediaWrites = new Map();
  let budgetUsed = 0;
  const addFile = (name, buffer) => {
    if (budgetUsed + buffer.length > mediaBudget) {
      log?.warn?.(`[fetch-telegram] media budget reached; skipping ${name}`);
      return null;
    }
    mediaWrites.set(name, buffer);
    budgetUsed += buffer.length;
    return `/telegram/${name}`;
  };

  const downloaded = new Map();
  for (const post of posts) {
    for (const [index, item] of (post.media ?? []).entries()) {
      try {
        const media = await downloadMedia({
          item,
          postId: post.id,
          index,
          fetchBinary,
          processImage,
          addFile,
          log,
        });
        if (media) downloaded.set(`${post.id}:${index}`, media);
      } catch (error) {
        log?.warn?.(`[fetch-telegram] post ${post.id} media ${index}: ${error.message}`);
      }
    }

    if (post.linkPreview?.imageUrl) {
      try {
        const res = await fetchBinary(post.linkPreview.imageUrl);
        const image = await processImage(res.buffer, {maxWidth: 640, quality: 78});
        const saved = addFile(`post-${post.id}-preview.webp`, image.buffer);
        if (saved) downloaded.set(`${post.id}:preview`, saved);
      } catch (error) {
        log?.warn?.(`[fetch-telegram] post ${post.id} link preview image: ${error.message}`);
      }
    }
  }

  let avatar = previous?.avatar === undefined ? null : previous.avatar;
  if (channelInfo.avatarUrl) {
    try {
      const res = await fetchBinary(channelInfo.avatarUrl);
      const image = await processImage(res.buffer, {maxWidth: 320, fit: 'cover'});
      const saved = addFile('avatar.webp', image.buffer);
      if (saved) avatar = saved;
    } catch (error) {
      log?.warn?.(`[fetch-telegram] channel avatar: ${error.message}`);
    }
  }

  const mergedPosts = mergeTelegramPosts(previous?.posts ?? [], posts, {
    downloaded,
    maxPosts,
    complete,
    coveredMinId,
  });
  const previousIds = new Set((previous?.posts ?? []).map((post) => post.id));
  const mergedIds = new Set(mergedPosts.map((post) => post.id));
  const deletedIds = [...previousIds].filter((id) => !mergedIds.has(id));
  if (deletedIds.length > 0) {
    log?.log?.(`[fetch-telegram] deleted ${deletedIds.length} post(s): ${deletedIds.join(', ')}`);
  }
  const fetchedAt = now().toISOString();
  const data = {
    channel,
    channelTitle: channelInfo.title || 'xyecoder',
    channelUrl: `https://t.me/${channel}`,
    ...(channelInfo.description ? {channelDescription: channelInfo.description} : {}),
    avatar: avatar ?? null,
    fetchedAt,
    ...(coveredMinId != null ? {windowMinId: coveredMinId} : {}),
    posts: mergedPosts,
  };
  const manifest = buildManifest(data);

  fs.mkdirSync(mediaDir, {recursive: true});
  fs.mkdirSync(dataDir, {recursive: true});
  for (const [name, buffer] of mediaWrites) fs.writeFileSync(path.join(mediaDir, name), buffer);

  const feedJson = `${JSON.stringify(data, null, 2)}\n`;
  const manifestJson = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileAtomic(outFile, feedJson);
  writeFileAtomic(feedFile, feedJson);
  writeFileAtomic(manifestFile, manifestJson);

  const used = new Set();
  const use = (url) => {
    const base = mediaBasename(url);
    if (base) used.add(base);
  };
  use(data.avatar);
  for (const post of data.posts) {
    for (const item of post.media ?? []) {
      use(item.src);
      use(item.poster);
    }
    use(post.linkPreview?.image);
  }
  cleanupOrphanMedia(mediaDir, used);

  log?.log?.(
    `[fetch-telegram] Wrote ${data.posts.length} posts (${mediaWrites.size} media files, ${(
      budgetUsed /
      (1024 * 1024)
    ).toFixed(2)} MB), version ${manifest.version}`,
  );
  return {ok: true, posts: data.posts, mediaFiles: mediaWrites.size, bytes: budgetUsed, version: manifest.version};
}

function audioExtension(contentType) {
  const type = String(contentType ?? '').toLowerCase();
  if (type.includes('mpeg') || type.includes('mp3')) return 'mp3';
  if (type.includes('mp4') || type.includes('m4a')) return 'm4a';
  if (type.includes('wav')) return 'wav';
  return 'ogg';
}

async function downloadMedia({item, postId, index, fetchBinary, processImage, addFile, log}) {
  if (item.type === 'photo') {
    const res = await fetchBinary(item.sourceUrl);
    const image = await processImage(res.buffer, {maxWidth: IMAGE_MAX_WIDTH});
    const src = addFile(`post-${postId}-${index}.webp`, image.buffer);
    if (!src) return null;
    return {type: 'photo', src, width: image.width, height: image.height};
  }

  // The public preview only links documents to the Telegram post, it never
  // exposes the file bytes: keep the card metadata and the link.
  if (item.type === 'document') {
    return {
      type: 'document',
      src: '',
      title: item.title ?? 'document',
      fileSize: item.fileSize ?? 0,
      ext: item.ext ?? '',
      ...(item.href ? {href: item.href} : {}),
      width: 0,
      height: 0,
    };
  }

  if (item.type === 'voice') {
    let src = '';
    if (item.sourceUrl) {
      try {
        const res = await fetchBinary(item.sourceUrl, {maxBytes: VOICE_LIMIT});
        const saved = addFile(
          `post-${postId}-${index}.${audioExtension(res.contentType)}`,
          res.buffer,
        );
        if (saved) src = saved;
      } catch (error) {
        log?.warn?.(`[fetch-telegram] post ${postId} voice: ${error.message}`);
      }
    }
    return {
      type: 'voice',
      src,
      duration: item.duration ?? 0,
      ...(item.waveform ? {waveform: item.waveform} : {}),
      width: 0,
      height: 0,
    };
  }

  let poster;
  let size = {width: item.width || 0, height: item.height || 0};
  if (item.posterUrl) {
    try {
      const res = await fetchBinary(item.posterUrl);
      const image = await processImage(res.buffer, {maxWidth: IMAGE_MAX_WIDTH});
      const saved = addFile(`post-${postId}-${index}-poster.webp`, image.buffer);
      if (saved) {
        poster = saved;
        size = {width: image.width, height: image.height};
      }
    } catch (error) {
      log?.warn?.(`[fetch-telegram] post ${postId} video poster: ${error.message}`);
    }
  }

  let src = '';
  if (item.sourceUrl) {
    try {
      const res = await fetchBinary(item.sourceUrl, {maxBytes: VIDEO_LIMIT});
      const saved = addFile(`post-${postId}-${index}.mp4`, res.buffer);
      if (saved) src = saved;
    } catch (error) {
      log?.warn?.(`[fetch-telegram] post ${postId} video: ${error.message}`);
    }
  }

  if (!poster && !src) return null;
  return {
    type: item.type,
    src,
    ...(poster ? {poster} : {}),
    width: size.width,
    height: size.height,
    ...(item.duration ? {duration: item.duration} : {}),
  };
}

async function main() {
  const result = await syncTelegram();
  if (!result.ok) {
    // The previous (last good) data stays in place; the build must not fail.
    process.exitCode = 0;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
