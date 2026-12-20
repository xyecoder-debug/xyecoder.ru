import {describe, expect, it} from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  buildManifest,
  collectPosts,
  computeVersion,
  decodeEntities,
  hasUsablePosts,
  htmlToText,
  mergeTelegramPosts,
  parseTelegramPage,
  sanitizeTelegramHtml,
  syncTelegram,
} from '../fetch-telegram.mjs';

const fixture = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'telegram-sample.html'),
  'utf8',
);

const silentLog = {warn() {}, log() {}};

const message = (id, inner) => `
<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message text_not_supported_wrap js-widget_message" data-post="xyecoderaexe/${id}" data-view="x">
  <div class="tgme_widget_message_bubble">
    <time datetime="2026-12-0${(id % 9) + 1}T10:00:00+00:00" class="time">10:00</time>
    ${inner}
  </div>
</div></div>`;

describe('sanitizeTelegramHtml', () => {
  it('keeps the allowed formatting subset', () => {
    const html =
      '<b>b</b><strong>s</strong><i>i</i><em>e</em><u>u</u><ins>in</ins><s>s</s><strike>st</strike><del>d</del><code>c</code><pre>p</pre><blockquote>q</blockquote><br>';
    expect(sanitizeTelegramHtml(html)).toBe(
      '<b>b</b><strong>s</strong><i>i</i><em>e</em><u>u</u><ins>in</ins><s>s</s><strike>st</strike><del>d</del><code>c</code><pre>p</pre><blockquote>q</blockquote><br>',
    );
  });

  it('decodes and re-escapes entities', () => {
    expect(sanitizeTelegramHtml('a &amp; b &#x2764; &#128512; &lt;tag&gt;')).toBe(
      'a &amp; b ❤ 😀 &lt;tag&gt;',
    );
  });

  it('keeps http(s) links only and escapes the href', () => {
    expect(sanitizeTelegramHtml('<a href="https://example.com/?a=1&amp;b=2">x</a>')).toBe(
      '<a href="https://example.com/?a=1&amp;b=2">x</a>',
    );
    expect(sanitizeTelegramHtml('<a href="javascript:alert(1)">x</a>')).toBe('x');
    expect(sanitizeTelegramHtml('<a href="ftp://example.com">x</a>')).toBe('x');
    expect(sanitizeTelegramHtml('<a>no href</a>')).toBe('no href');
  });

  it('turns Telegram emoji wrappers into their inner unicode', () => {
    expect(sanitizeTelegramHtml('<i class="emoji" style="x"><b>😀</b></i>')).toBe('😀');
    expect(sanitizeTelegramHtml('<i class="emoji">❤</i>')).toBe('❤');
  });

  it('keeps spoilers and drops every other span', () => {
    expect(sanitizeTelegramHtml('<span class="tg-spoiler">secret</span>')).toBe(
      '<span class="tg-spoiler">secret</span>',
    );
    expect(sanitizeTelegramHtml('<span style="color:red">plain</span>')).toBe('plain');
  });

  it('never allows img/script/style or event-handler attributes', () => {
    const clean = sanitizeTelegramHtml(
      '<img src="x" onerror="alert(1)"><script>alert(2)</script><style>body{}</style><b onclick="alert(3)">ok</b>',
    );
    expect(clean).toBe('<b>ok</b>');
    expect(clean).not.toMatch(/onerror|onclick|<script|<style|<img/);
  });

  it('closes dangling tags so the fragment stays balanced', () => {
    expect(sanitizeTelegramHtml('<b>unclosed')).toBe('<b>unclosed</b>');
  });
});

describe('htmlToText / decodeEntities', () => {
  it('decodes named, decimal and hex entities', () => {
    expect(decodeEntities('a &amp; b &#128512; &#x2764; &unknown;')).toBe('a & b 😀 ❤ &unknown;');
  });

  it('turns markup into readable text', () => {
    expect(htmlToText('<b>bold</b><br>line &lt;2&gt;<blockquote>quote</blockquote>')).toBe(
      'bold\nline <2>\nquote',
    );
  });
});

describe('parseTelegramPage', () => {
  it('parses the real preview markup: service messages skipped, rich text/media/date kept', () => {
    const {posts} = parseTelegramPage(fixture, 'xyecoderaexe');
    expect(posts).toHaveLength(1);
    const [first] = posts;
    expect(first.id).toBe(6);
    expect(first.url).toBe('https://t.me/xyecoderaexe/6');
    expect(first.date).toBe('2026-12-20T13:08:31.000Z');
    expect(first.edited).toBe(false);
    expect(first.textHtml).toBe(
      'Привет, <b>мир</b> &amp; <a href="https://example.com">ссылка</a><br>вторая строка ❤',
    );
    expect(first.text).toBe('Привет, мир & ссылка\nвторая строка ❤');
    expect(first.media).toEqual([
      {
        type: 'photo',
        sourceUrl: 'https://cdn1.telesco.pe/file/hFNtouJkk8yTbnJ8iv6jjOdhUWOiL1C2Pa7Ba.jpg',
        width: 717,
        height: 362,
      },
    ]);
  });

  it('returns nothing usable for an error page', () => {
    const {posts} = parseTelegramPage('<html><body><h1>404</h1></body></html>', 'xyecoderaexe');
    expect(posts).toEqual([]);
    expect(hasUsablePosts(posts)).toBe(false);
  });

  it('detects edited posts and channel metadata', () => {
    const html = `<div class="tgme_channel_info_header"><div class="tgme_channel_info_header_title"><span>xyecoder</span></div><i><img src="https://cdn/avatar.jpg"></i></div>
      <div class="tgme_channel_info_description">about <a href="https://t.me/x">@x</a></div>
      ${message(7, '<div class="tgme_widget_message_text">edited text</div><div class="tgme_widget_message_meta">edited &nbsp;<a class="tgme_widget_message_date" href="#"><time datetime="2026-12-01T10:00:00+00:00"></time></a></div>')}`;
    const {channel, posts} = parseTelegramPage(html, 'xyecoderaexe');
    expect(channel).toEqual({title: 'xyecoder', description: 'about @x', avatarUrl: 'https://cdn/avatar.jpg'});
    expect(posts[0].edited).toBe(true);
  });

  it('groups an album into several media items of one post', () => {
    const album = message(
      10,
      `<div class="tgme_widget_message_text">album</div>
       <div class="tgme_widget_message_grouped_wrap js-message_grouped_wrap">
         <div class="tgme_widget_message_grouped js-message_grouped">
           <a class="tgme_widget_message_photo_wrap grouped_media_wrap" style="left:0;width:225px;height:225px;background-image:url('https://cdn/1.jpg')" href="https://t.me/xyecoderaexe/10?single"></a>
           <a class="tgme_widget_message_photo_wrap grouped_media_wrap" style="left:227px;width:226px;height:225px;background-image:url('https://cdn/2.jpg')" href="https://t.me/xyecoderaexe/11?single"></a>
         </div>
       </div>`,
    );
    const [post] = parseTelegramPage(album, 'xyecoderaexe').posts;
    expect(post.media.map((item) => item.type)).toEqual(['photo', 'photo']);
    expect(post.media.map((item) => item.sourceUrl)).toEqual(['https://cdn/1.jpg', 'https://cdn/2.jpg']);
    expect(post.media.map((item) => [item.width, item.height])).toEqual([
      [225, 225],
      [226, 225],
    ]);
  });

  it('parses video, gif and link previews', () => {
    const video = (loop, id) => message(
      id,
      `<a class="tgme_widget_message_video_player js-message_video_player" href="https://t.me/x/${id}">
         <i class="tgme_widget_message_video_thumb" style="background-image:url('https://cdn/poster.jpg')"></i>
         <div class="tgme_widget_message_video_wrap" style="width:1920px;padding-top:100%">
           <video src="https://cdn/video.mp4" class="tgme_widget_message_video js-message_video" ${loop ? 'loop' : ''}></video>
         </div>
       </a>`,
    );
    const [videoPost] = parseTelegramPage(video(false, 20), 'xyecoderaexe').posts;
    expect(videoPost.media[0]).toMatchObject({
      type: 'video',
      sourceUrl: 'https://cdn/video.mp4',
      posterUrl: 'https://cdn/poster.jpg',
      width: 1920,
      height: 1920,
    });
    const [gifPost] = parseTelegramPage(video(true, 21), 'xyecoderaexe').posts;
    expect(gifPost.media[0].type).toBe('gif');

    const preview = message(
      22,
      `<a class="tgme_widget_message_link_preview" href="https://example.com/post">
         <div class="link_preview_site_name accent_color">Example</div>
         <i class="link_preview_image" style="background-image:url('https://cdn/preview.jpg');padding-top:50%"></i>
         <div class="link_preview_title">Title &amp; more</div>
         <div class="link_preview_description">Description</div>
       </a>`,
    );
    const [previewPost] = parseTelegramPage(preview, 'xyecoderaexe').posts;
    expect(previewPost.linkPreview).toEqual({
      url: 'https://example.com/post',
      title: 'Title & more',
      description: 'Description',
      siteName: 'Example',
      imageUrl: 'https://cdn/preview.jpg',
    });
  });
});

describe('collectPosts', () => {
  it('dedupes overlapping pages and keeps newest first', () => {
    const pages = [
      {posts: [{id: 12}, {id: 11}]},
      {posts: [{id: 11}, {id: 10}]},
      {posts: []},
    ];
    expect(collectPosts(pages).map((post) => post.id)).toEqual([12, 11, 10]);
  });

  it('caps the list', () => {
    const pages = [{posts: Array.from({length: 5}, (_, index) => ({id: index + 1}))}];
    expect(collectPosts(pages, 2).map((post) => post.id)).toEqual([5, 4]);
  });
});

describe('mergeTelegramPosts', () => {
  const oldMedia = {type: 'photo', src: '/telegram/post-6-0.webp', width: 100, height: 50};
  const previous = [
    {id: 6, url: 'https://t.me/x/6', date: null, edited: false, textHtml: '<b>old</b>', text: 'old', media: [oldMedia]},
    {id: 5, url: 'https://t.me/x/5', date: null, edited: false, textHtml: 'archived', text: 'archived', media: []},
  ];

  it('dedupes by id, archives posts that scrolled out and updates edited content', () => {
    const fresh = [
      {id: 6, url: 'https://t.me/x/6', date: null, edited: false, textHtml: '<b>new</b>', text: 'new', media: [{type: 'photo', sourceUrl: 'https://cdn/x.jpg', width: 100, height: 50}]},
    ];
    const merged = mergeTelegramPosts(previous, fresh, {downloaded: new Map()});
    expect(merged.map((post) => post.id)).toEqual([6, 5]);
    expect(merged.filter((post) => post.id === 6)).toHaveLength(1);
    expect(merged[0]).toMatchObject({id: 6, edited: true, textHtml: '<b>new</b>', text: 'new'});
    expect(merged[0].media).toEqual([oldMedia]);
    expect(merged[1]).toMatchObject({id: 5, textHtml: 'archived'});
  });

  it('does not flag an unchanged post as edited', () => {
    const fresh = [
      {id: 6, url: 'https://t.me/x/6', date: null, edited: false, textHtml: '<b>old</b>', text: 'old', media: [{type: 'photo', width: 100, height: 50}]},
    ];
    expect(mergeTelegramPosts(previous, fresh)[0].edited).toBe(false);
  });

  it('uses freshly downloaded media and keeps the old one when a download fails', () => {
    const fresh = [
      {id: 6, url: 'https://t.me/x/6', date: null, edited: false, textHtml: 'x', text: 'x', media: [{type: 'photo', sourceUrl: 'https://cdn/x.jpg', width: 1, height: 1}, {type: 'photo', sourceUrl: 'https://cdn/y.jpg', width: 1, height: 1}]},
    ];
    const downloaded = new Map([['6:0', {type: 'photo', src: '/telegram/new.webp', width: 2, height: 2}]]);
    const [post] = mergeTelegramPosts(previous, fresh, {downloaded});
    expect(post.media[0].src).toBe('/telegram/new.webp');
    expect(post.media[1]).toEqual(oldMedia);
  });

  it('normalizes v1 posts (images array) to the v2 media shape', () => {
    const v1 = [{id: 9, url: 'https://t.me/x/9', date: null, text: 'legacy', images: ['/telegram/a.webp']}];
    const [post] = mergeTelegramPosts(v1, []);
    expect(post.media).toEqual([{type: 'photo', src: '/telegram/a.webp', width: 0, height: 0}]);
    expect(post.textHtml).toBe('');
    expect(post.text).toBe('legacy');
  });
});

describe('version and manifest', () => {
  const base = {
    channel: 'xyecoderaexe',
    channelTitle: 'xyecoder',
    channelUrl: 'https://t.me/xyecoderaexe',
    avatar: null,
    fetchedAt: '2026-12-20T00:00:00.000Z',
    posts: [{id: 6, url: 'https://t.me/x/6', date: null, edited: false, textHtml: 'a', text: 'a', media: []}],
  };

  it('is stable when only fetchedAt changes and changes with content', () => {
    const later = {...base, fetchedAt: '2026-12-21T00:00:00.000Z'};
    expect(computeVersion(base)).toBe(computeVersion(later));
    expect(computeVersion(base)).not.toBe(
      computeVersion({...base, posts: [{...base.posts[0], textHtml: 'b', text: 'b'}]}),
    );
  });

  it('builds the manifest from the newest post', () => {
    const manifest = buildManifest(base);
    expect(manifest).toMatchObject({latestId: 6, count: 1, fetchedAt: base.fetchedAt});
    expect(manifest.version).toBe(computeVersion(base));
  });
});

describe('syncTelegram', () => {
  const tempRoot = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fetch-telegram-'));

  it('keeps every previous file untouched when the fetch fails', async () => {
    const root = tempRoot();
    const files = {
      [path.join(root, 'src', 'data', 'telegram.json')]: '{"previous":"data"}\n',
      [path.join(root, 'public', 'telegram', 'feed.json')]: '{"previous":"feed"}\n',
      [path.join(root, 'public', 'telegram', 'manifest.json')]: '{"previous":"manifest"}\n',
    };
    for (const [file, content] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, content);
    }

    const result = await syncTelegram({
      root,
      fetchText: async () => {
        throw new Error('network down');
      },
      log: silentLog,
    });

    expect(result.ok).toBe(false);
    for (const [file, content] of Object.entries(files)) {
      expect(fs.readFileSync(file, 'utf8')).toBe(content);
    }
  });

  it('writes telegram.json, feed.json, manifest.json and media on success', async () => {
    const root = tempRoot();
    const result = await syncTelegram({
      root,
      fetchText: async () => fixture,
      fetchBinary: async () => ({buffer: Buffer.from('fake-image'), contentType: 'image/jpeg'}),
      processImage: async () => ({buffer: Buffer.from('webp'), width: 100, height: 50}),
      now: () => new Date('2026-12-20T12:00:00.000Z'),
      log: silentLog,
    });

    expect(result.ok).toBe(true);
    const data = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'telegram.json'), 'utf8'));
    const feed = JSON.parse(fs.readFileSync(path.join(root, 'public', 'telegram', 'feed.json'), 'utf8'));
    const manifest = JSON.parse(
      fs.readFileSync(path.join(root, 'public', 'telegram', 'manifest.json'), 'utf8'),
    );
    expect(data).toEqual(feed);
    expect(data.channel).toBe('xyecoderaexe');
    expect(data.channelTitle).toBe('xyecoder');
    expect(data.posts).toHaveLength(1);
    expect(data.posts[0].media[0]).toEqual({type: 'photo', src: '/telegram/post-6-0.webp', width: 100, height: 50});
    expect(fs.existsSync(path.join(root, 'public', 'telegram', 'post-6-0.webp'))).toBe(true);
    expect(manifest).toMatchObject({latestId: 6, count: 1, version: result.version});
  });
});
