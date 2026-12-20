// Shared, DOM-free helpers for the Telegram feed page.
//
// Everything here is deterministic on purpose: the feed is prerendered and
// then hydrated, so dates are formatted from hand-written tables (never Intl,
// whose output can differ between Node and the browser) and always in UTC.
// The client also re-runs these helpers when it hot-swaps feed.json, so they
// must stay pure.

export type FeedLocale = 'ru' | 'en';

export type FeedMediaType =
  | 'photo'
  | 'video'
  | 'gif'
  | 'voice'
  | 'video_note'
  | 'document';

export type FeedMedia = {
  type: FeedMediaType;
  /** Local URL. May be '' when the public source does not expose the bytes. */
  src: string;
  poster?: string;
  width: number;
  height: number;
  /** Voice / video note length in seconds. */
  duration?: number;
  /** Normalised 0..100 voice waveform, when Telegram exposes it. */
  waveform?: number[];
  /** Document card metadata. */
  title?: string;
  fileSize?: number;
  ext?: string;
  /** Direct source link, when it is public and safe to expose. */
  href?: string;
};

export type FeedLinkPreview = {
  url: string;
  title?: string;
  description?: string;
  siteName?: string;
  image?: string;
};

export type FeedPost = {
  id: number;
  url: string;
  date: string | null;
  edited: boolean;
  textHtml: string;
  text: string;
  media: FeedMedia[];
  linkPreview?: FeedLinkPreview;
};

export type FeedChannel = {
  channel: string;
  channelTitle: string;
  channelUrl: string;
  channelDescription?: string;
  avatar: string | null;
  fetchedAt: string;
  posts: FeedPost[];
  /** Lowest id covered by the last complete history fetch (older ids are archive). */
  windowMinId?: number;
};

export type FeedManifest = {
  version: string;
  latestId: number;
  count: number;
  fetchedAt: string;
};

export type FeedMergeResult = {
  posts: FeedPost[];
  addedIds: number[];
  editedIds: number[];
  removedIds: number[];
};

export const FEED_INITIAL_BATCH = 10;
export const FEED_BATCH_SIZE = 10;
export const FEED_MANIFEST_URL = '/telegram/manifest.json';
export const FEED_DATA_URL = '/telegram/feed.json';
export const FEED_POLL_INTERVAL = 60_000;
/** Distance from the bottom that still counts as "reading the newest posts". */
export const FEED_BOTTOM_THRESHOLD = 160;

// ---- Deterministic locale tables ----------------------------------------

const MONTHS_FULL: Record<FeedLocale, readonly string[]> = {
  ru: [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

const MONTHS_SHORT: Record<FeedLocale, readonly string[]> = {
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

const WEEKDAYS: Record<FeedLocale, readonly string[]> = {
  ru: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

const UNDATED: Record<FeedLocale, string> = {
  ru: 'Без даты',
  en: 'Undated',
};

export function localeKey(locale: string | undefined | null): FeedLocale {
  return locale === 'ru' ? 'ru' : 'en';
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  return new Date(time);
}

/** `YYYY-MM-DD` in UTC, or null for a missing/invalid date. */
export function dateKey(iso: string | null | undefined): string | null {
  const date = parseIsoDate(iso);
  if (!date) return null;
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function formatDateLabel(iso: string | null | undefined, locale: string): string {
  const date = parseIsoDate(iso);
  if (!date) return '';
  const key = localeKey(locale);
  const day = date.getUTCDate();
  const month = MONTHS_FULL[key][date.getUTCMonth()];
  const year = date.getUTCFullYear();
  return key === 'ru' ? `${day} ${month} ${year}` : `${month} ${day}, ${year}`;
}

export function formatWeekday(iso: string | null | undefined, locale: string): string {
  const date = parseIsoDate(iso);
  if (!date) return '';
  return WEEKDAYS[localeKey(locale)][date.getUTCDay()];
}

export function formatTime(iso: string | null | undefined): string {
  const date = parseIsoDate(iso);
  if (!date) return '';
  return `${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`;
}

/** Short date + time, used for "updated at" labels. */
export function formatStamp(iso: string | null | undefined, locale: string): string {
  const date = parseIsoDate(iso);
  if (!date) return '';
  const key = localeKey(locale);
  const day = date.getUTCDate();
  const month = MONTHS_SHORT[key][date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const time = `${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`;
  return key === 'ru' ? `${day} ${month} ${year}, ${time}` : `${month} ${day}, ${year}, ${time}`;
}

// ---- Ordering & grouping ------------------------------------------------

function postTimestamp(post: FeedPost): number {
  if (!post.date) return Number.NEGATIVE_INFINITY;
  const time = Date.parse(post.date);
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
}

export function comparePosts(a: FeedPost, b: FeedPost): number {
  const ta = postTimestamp(a);
  const tb = postTimestamp(b);
  if (ta !== tb) return tb - ta;
  return b.id - a.id;
}

/** Newest first; undated posts sink to the bottom; ties break on id. */
export function sortPosts(posts: FeedPost[]): FeedPost[] {
  return [...posts].sort(comparePosts);
}

/** Oldest first (reading order); undated posts lead; ties break on id. */
export function sortPostsChronological(posts: FeedPost[]): FeedPost[] {
  return [...posts].sort((a, b) => comparePosts(b, a));
}

export type FeedDayGroup = {
  key: string;
  iso: string | null;
  label: string;
  weekday: string;
  posts: FeedPost[];
};

/**
 * Day groups in the requested order. The feed keeps its posts newest first
 * internally; `order: 'oldest'` is what the page renders, so the newest post
 * ends up at the bottom like a normal chronological feed.
 */
export function groupPostsByDate(
  posts: FeedPost[],
  locale: string,
  order: 'newest' | 'oldest' = 'newest',
): FeedDayGroup[] {
  const key = localeKey(locale);
  const groups: FeedDayGroup[] = [];
  const byKey = new Map<string, FeedDayGroup>();

  for (const post of order === 'oldest' ? sortPostsChronological(posts) : sortPosts(posts)) {
    const dayKey = dateKey(post.date) ?? 'undated';
    let group = byKey.get(dayKey);
    if (!group) {
      group = {
        key: dayKey,
        iso: post.date,
        label: post.date ? formatDateLabel(post.date, locale) : UNDATED[key],
        weekday: post.date ? formatWeekday(post.date, locale) : '',
        posts: [],
      };
      byKey.set(dayKey, group);
      groups.push(group);
    }
    group.posts.push(post);
  }

  return groups;
}

// ---- Merge / dedupe for hot updates -------------------------------------

function postFingerprint(post: FeedPost): string {
  return JSON.stringify([
    post.url,
    post.date,
    post.edited,
    post.textHtml,
    post.text,
    post.media,
    post.linkPreview ?? null,
  ]);
}

export function isSamePost(a: FeedPost, b: FeedPost): boolean {
  return a.id === b.id && postFingerprint(a) === postFingerprint(b);
}

/**
 * Merge a freshly fetched feed into the one on screen.
 * - dedupe by id (the incoming copy wins for the same id);
 * - edited posts are replaced in place, not appended;
 * - when the caller passes the window covered by the last complete fetch, a
 *   post inside it that is missing from incoming was deleted upstream and is
 *   removed; posts older than the window are an archive and stay (feed.json is
 *   capped, so its tail is not a deletion);
 * - an empty incoming copy never drops anything;
 * - the result is re-sorted newest first.
 */
export function mergeFeedPosts(
  current: FeedPost[],
  incoming: FeedPost[],
  {windowMinId = null}: {windowMinId?: number | null} = {},
): FeedMergeResult {
  const byId = new Map<number, FeedPost>();
  for (const post of current) byId.set(post.id, post);

  const addedIds: number[] = [];
  const editedIds: number[] = [];
  const removedIds: number[] = [];
  const incomingIds = new Set<number>();

  for (const post of incoming) {
    incomingIds.add(post.id);
    const existing = byId.get(post.id);
    if (!existing) {
      byId.set(post.id, post);
      addedIds.push(post.id);
    } else if (!isSamePost(existing, post)) {
      byId.set(post.id, post);
      editedIds.push(post.id);
    }
  }

  // Only a complete upstream history proves a deletion: the window comes from
  // feed.json, not from the ids that happened to survive in this batch.
  const windowMin =
    typeof windowMinId === 'number' && Number.isFinite(windowMinId) ? windowMinId : null;
  if (incoming.length > 0 && windowMin !== null) {
    for (const post of current) {
      if (post.id >= windowMin && !incomingIds.has(post.id)) {
        byId.delete(post.id);
        removedIds.push(post.id);
      }
    }
  }

  return {posts: sortPosts([...byId.values()]), addedIds, editedIds, removedIds};
}

// ---- Progressive loading ------------------------------------------------

export function expandVisibleCount(
  current: number,
  total: number,
  step = FEED_BATCH_SIZE,
): number {
  return Math.min(Math.max(0, total), Math.max(0, current) + step);
}

/** How many posts must be rendered so the post at `index` is included. */
export function visibleCountForIndex(
  index: number,
  total: number,
  initial = FEED_INITIAL_BATCH,
  step = FEED_BATCH_SIZE,
): number {
  if (index < 0 || index < initial) return Math.min(total, initial);
  const batches = Math.ceil((index + 1 - initial) / step);
  return Math.min(total, initial + batches * step);
}

/**
 * Is the bottom of the feed close to (or above) the bottom edge of the
 * viewport? `feedBottom` is the feed's bottom edge in viewport coordinates.
 */
export function isNearBottom(
  feedBottom: number,
  viewportHeight: number,
  threshold = FEED_BOTTOM_THRESHOLD,
): boolean {
  return feedBottom - viewportHeight <= threshold;
}

// ---- Manifest ----------------------------------------------------------

export function parseTelegramManifest(raw: unknown): FeedManifest | null {
  const record = recordOf(raw);
  if (!record) return null;
  const version = stringOf(record.version);
  if (!version) return null;
  return {
    version,
    latestId: typeof record.latestId === 'number' && Number.isFinite(record.latestId) ? record.latestId : 0,
    count: typeof record.count === 'number' && Number.isFinite(record.count) ? record.count : 0,
    fetchedAt: stringOf(record.fetchedAt) ?? '',
  };
}

/**
 * First poll after a static load: does the manifest differ from what we have?
 * A lower count means deletions, a lower latest id means the newest post was
 * deleted; edits are only visible through the version, so the feed client
 * fetches once on its first poll regardless and uses this for quick checks.
 */
export function manifestSuggestsNewContent(manifest: FeedManifest, posts: FeedPost[]): boolean {
  const maxId = posts.reduce((max, post) => Math.max(max, post.id), 0);
  return manifest.latestId !== maxId || manifest.count !== posts.length;
}

// ---- Defensive normalisation ------------------------------------------
// The JSON is regenerated by the sync pipeline; the page must also survive the
// older v1 shape ({images} instead of {media}, no channelTitle/avatar).

function recordOf(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function stringOf(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function numberOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

function httpUrl(value: unknown): string | null {
  const text = stringOf(value);
  return text && /^https?:\/\//i.test(text) ? text : null;
}

const MEDIA_TYPES: readonly FeedMediaType[] = [
  'photo',
  'video',
  'gif',
  'voice',
  'video_note',
  'document',
];

export function normalizeMedia(raw: unknown): FeedMedia | null {
  const record = recordOf(raw);
  if (!record) return null;

  const rawType = typeof record.type === 'string' ? record.type : '';
  const type: FeedMediaType = MEDIA_TYPES.includes(rawType as FeedMediaType)
    ? (rawType as FeedMediaType)
    : 'photo';
  const poster = stringOf(record.poster) ?? undefined;
  let src = stringOf(record.src) ?? '';
  if (!src && type === 'photo' && poster) src = poster;
  // Metadata-only items (documents, voice, round video) still render a card or
  // a link to the original post, so they are kept without bytes.
  const metadataOnly = type === 'document' || type === 'voice' || type === 'video_note';
  if (!src && !poster && !metadataOnly) return null;

  const width = numberOf(record.width) ?? 0;
  const height = numberOf(record.height) ?? 0;
  const media: FeedMedia = {type, src, width: Math.round(width), height: Math.round(height)};
  if (poster) media.poster = poster;

  const duration = numberOf(record.duration);
  if (duration && duration > 0) media.duration = Math.round(duration);

  if (Array.isArray(record.waveform)) {
    const waveform = record.waveform
      .map((value) => numberOf(value))
      .filter((value): value is number => value !== null)
      .slice(0, 120)
      .map((value) => Math.max(1, Math.round(value)));
    if (waveform.length >= 4) media.waveform = waveform;
  }

  const title = stringOf(record.title);
  if (title) media.title = title.slice(0, 200);
  const fileSize = numberOf(record.fileSize);
  if (fileSize) media.fileSize = Math.round(fileSize);
  const ext = stringOf(record.ext);
  if (ext && /^[a-z0-9]{1,8}$/i.test(ext)) media.ext = ext.toLowerCase();
  const href = httpUrl(record.href);
  if (href) media.href = href;
  return media;
}

export function normalizeLinkPreview(raw: unknown): FeedLinkPreview | undefined {
  const record = recordOf(raw);
  if (!record) return undefined;
  const url = httpUrl(record.url);
  if (!url) return undefined;

  const preview: FeedLinkPreview = {url};
  const title = stringOf(record.title);
  const description = stringOf(record.description);
  const siteName = stringOf(record.siteName);
  const image = stringOf(record.image);
  if (title) preview.title = title;
  if (description) preview.description = description;
  if (siteName) preview.siteName = siteName;
  if (image) preview.image = image;
  return preview;
}

export function normalizePost(raw: unknown): FeedPost | null {
  const record = recordOf(raw);
  if (!record) return null;

  const rawId = record.id;
  const id =
    typeof rawId === 'number' && Number.isInteger(rawId) && rawId > 0 ? rawId : null;
  if (id === null) return null;

  const rawDate = typeof record.date === 'string' ? record.date : null;
  const date = parseIsoDate(rawDate) ? rawDate : null;
  const text = typeof record.text === 'string' ? record.text : '';

  const media: FeedMedia[] = [];
  if (Array.isArray(record.media)) {
    for (const item of record.media) {
      const normalized = normalizeMedia(item);
      if (normalized) media.push(normalized);
    }
  }
  // v1 shape: a flat list of image URLs.
  if (media.length === 0 && Array.isArray(record.images)) {
    for (const image of record.images) {
      const src = stringOf(image);
      if (src) media.push({type: 'photo', src, width: 0, height: 0});
    }
  }

  const rawHtml = typeof record.textHtml === 'string' ? record.textHtml : '';
  const candidate = rawHtml || text ? sanitizeTextHtml(rawHtml, text) : '';
  const textHtml = candidate.trim() === '' ? '' : candidate;
  const linkPreview = normalizeLinkPreview(record.linkPreview);

  const post: FeedPost = {
    id,
    url: httpUrl(record.url) ?? '',
    date,
    edited: record.edited === true,
    textHtml,
    text: text || stripHtml(textHtml),
    media,
  };
  if (linkPreview) post.linkPreview = linkPreview;
  return post;
}

export function normalizeFeedData(raw: unknown): FeedChannel {
  const record = recordOf(raw) ?? {};
  const channel = stringOf(record.channel) ?? 'xyecoderaexe';
  const channelUrl = httpUrl(record.channelUrl) ?? `https://t.me/${channel}`;
  const channelTitle = stringOf(record.channelTitle) ?? 'xyecoder';
  const channelDescription = stringOf(record.channelDescription)?.trim() ?? undefined;
  const avatar = stringOf(record.avatar);
  const fetchedAt = stringOf(record.fetchedAt) ?? '';

  const posts: FeedPost[] = [];
  const seen = new Set<number>();
  if (Array.isArray(record.posts)) {
    for (const item of record.posts) {
      const post = normalizePost(item);
      if (!post || seen.has(post.id)) continue;
      seen.add(post.id);
      posts.push({...post, url: post.url || `${channelUrl}/${post.id}`});
    }
  }

  const normalized: FeedChannel = {
    channel,
    channelTitle,
    channelUrl,
    avatar,
    fetchedAt,
    posts: sortPosts(posts),
  };
  if (channelDescription) normalized.channelDescription = channelDescription;
  const windowMinId = numberOf(record.windowMinId);
  if (windowMinId && windowMinId > 0) normalized.windowMinId = Math.round(windowMinId);
  return normalized;
}

// ---- Text HTML (sanitized upstream, validated again here) ---------------

// The exact subset the fetch pipeline is allowed to keep.
const ALLOWED_TAG =
  /<\/?(?:b|strong|i|em|u|ins|s|strike|del|code|pre|blockquote)>|<br\s*\/?>|<a href="https?:\/\/[^"<>]*">|<\/a>|<span class="tg-spoiler">|<\/span>/gi;

/**
 * Defence in depth: the pipeline sanitizes textHtml, but a malformed or stale
 * feed.json must never inject markup. Anything outside the allowlist falls
 * back to escaped plain text in `sanitizeTextHtml`.
 */
export function isSafeTextHtml(html: string): boolean {
  if (!html) return true;
  if (/\son[a-z]+\s*=/i.test(html)) return false;
  if (/javascript\s*:/i.test(html)) return false;
  if (/(?:src|href)\s*=\s*["']?\s*(?:data|vbscript):/i.test(html)) return false;
  const rest = html.replace(ALLOWED_TAG, '');
  return !/<[a-z!/]/i.test(rest);
}

export function sanitizeTextHtml(html: string, fallbackText = ''): string {
  if (html && isSafeTextHtml(html)) return html;
  return escapeHtml(fallbackText || stripHtml(html));
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:pre|blockquote|p|div)>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&')
    .trim();
}

/** External links in post text open in a new tab, never window.opener. */
export function externalizeLinks(html: string): string {
  return html.replace(
    /<a href="(https?:\/\/[^"]*)">/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer">',
  );
}

/** Make spoilers keyboard reachable and label them for screen readers. */
export function prepareTextHtml(html: string, spoilerLabel = ''): string {
  const linked = externalizeLinks(html);
  const label = escapeAttribute(spoilerLabel);
  return linked.replace(
    /<span class="tg-spoiler">/g,
    `<span class="tg-spoiler" role="button" tabindex="0" aria-pressed="false"${
      label ? ` aria-label="${label}"` : ''
    }>`,
  );
}

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

// ---- Media layout ------------------------------------------------------

export function mediaDimensions(media: {width?: number; height?: number}): {
  width: number;
  height: number;
} {
  const width = media.width && media.width > 0 ? Math.round(media.width) : 1280;
  const height = media.height && media.height > 0 ? Math.round(media.height) : 800;
  return {width, height};
}

export function mediaAspectRatio(media: {width?: number; height?: number}): string | null {
  if (!media.width || !media.height) return null;
  return `${Math.round(media.width)} / ${Math.round(media.height)}`;
}

/** Albums show at most four tiles; the fourth carries the overflow count. */
export function albumLayout(count: number): {tiles: number; overflow: number} {
  if (count <= 0) return {tiles: 0, overflow: 0};
  if (count <= 4) return {tiles: count, overflow: 0};
  return {tiles: 4, overflow: count - 4};
}

export function photoMedia(media: FeedMedia[]): FeedMedia[] {
  return media.filter((item) => item.type === 'photo');
}

export function photoIndexOf(media: FeedMedia[], target: FeedMedia): number {
  const photos = photoMedia(media);
  const index = photos.indexOf(target);
  return index < 0 ? 0 : index;
}

export function postAnchorId(id: number): string {
  return `post-${id}`;
}
