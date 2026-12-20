import {describe, expect, it} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  decodeEntities,
  hasUsablePosts,
  htmlToText,
  mergeTelegramPosts,
  parseTelegramHtml,
} from '../fetch-telegram.mjs';

const fixture = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'telegram-sample.html'),
  'utf8',
);

const post = (id, extra = '') => `
<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message text_not_supported_wrap js-widget_message" data-post="xyecoderaexe/${id}" data-view="x">
  <div class="tgme_widget_message_bubble">
    <div class="tgme_widget_message_text js-message_text" dir="auto">post ${id}</div>
    <a class="tgme_widget_message_date" href="https://t.me/xyecoderaexe/${id}"><time datetime="2026-12-0${id % 9}T10:00:00+00:00" class="time">10:00</time></a>
    ${extra}
  </div>
</div></div>`;

describe('parseTelegramHtml', () => {
  it('parses the real preview markup: service messages skipped, text/date/image kept', () => {
    const posts = parseTelegramHtml(fixture, 'xyecoderaexe');
    expect(posts).toHaveLength(1);
    const [first] = posts;
    expect(first.id).toBe(6);
    expect(first.url).toBe('https://t.me/xyecoderaexe/6');
    expect(first.date).toBe('2026-12-20T13:08:31.000Z');
    expect(first.text).toBe('Привет, мир & ссылка\nвторая строка ❤');
    expect(first.sourceImages).toEqual(['https://cdn1.telesco.pe/file/hFNtouJkk8yTbnJ8iv6jjOdhUWOiL1C2Pa7Ba.jpg']);
  });

  it('keeps only the three newest posts, newest first', () => {
    const html = [10, 11, 12, 13].map((id) => post(id)).join('');
    expect(parseTelegramHtml(html, 'xyecoderaexe').map((p) => p.id)).toEqual([13, 12, 11]);
  });

  it('returns nothing usable for an error page', () => {
    const posts = parseTelegramHtml('<html><body><h1>404</h1></body></html>', 'xyecoderaexe');
    expect(posts).toEqual([]);
    expect(hasUsablePosts(posts)).toBe(false);
  });

  it('skips posts with neither text nor media', () => {
    const html = `<div class="tgme_widget_message" data-post="xyecoderaexe/9">
      <div class="tgme_widget_message_bubble"><time datetime="2026-12-09T10:00:00+00:00"></time></div>
    </div>`;
    expect(parseTelegramHtml(html, 'xyecoderaexe')).toEqual([]);
  });
});

describe('mergeTelegramPosts', () => {
  const previous = {
    posts: [{id: 6, url: 'https://t.me/x/6', date: '2026-12-20T13:08:31.000Z', text: 'old', images: ['/telegram/post-6-0.webp']}],
  };

  it('keeps the previous local image when a new download fails', () => {
    const fresh = [{id: 6, url: 'https://t.me/x/6', date: '2026-12-20T13:08:31.000Z', text: 'new', sourceImages: ['https://cdn/x.jpg']}];
    const merged = mergeTelegramPosts(previous, fresh, new Map());
    expect(merged[0]).toMatchObject({id: 6, text: 'new', images: ['/telegram/post-6-0.webp']});
  });

  it('uses the freshly downloaded image when it succeeds', () => {
    const fresh = [{id: 6, url: 'https://t.me/x/6', date: null, text: 'new', sourceImages: ['https://cdn/x.jpg']}];
    const merged = mergeTelegramPosts(previous, fresh, new Map([['6:0', '/telegram/post-6-0-new.webp']]));
    expect(merged[0].images).toEqual(['/telegram/post-6-0-new.webp']);
  });

  it('does not invent images for a text-only post', () => {
    const fresh = [{id: 7, url: 'https://t.me/x/7', date: null, text: 'text', sourceImages: []}];
    expect(mergeTelegramPosts(previous, fresh, new Map())[0].images).toEqual([]);
  });
});

describe('text helpers', () => {
  it('decodes named, decimal and hex entities', () => {
    expect(decodeEntities('a &amp; b &#128512; &#x2764;')).toBe('a & b 😀 ❤');
  });

  it('turns markup into readable text', () => {
    expect(htmlToText('<b>bold</b><br>line &lt;2&gt;')).toBe('bold\nline <2>');
  });
});
