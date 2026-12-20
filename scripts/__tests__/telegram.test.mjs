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
  fetchChannelPages,
  hasUsablePosts,
  htmlToText,
  mergeTelegramPosts,
  parseDuration,
  parseTelegramPage,
  parseWaveform,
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

  it('parses voice messages with duration and waveform', () => {
    const voice = message(
      30,
      `<div class="tgme_widget_message_voice_player">
         <audio class="tgme_widget_message_voice" src="https://cdn/voice.ogg" data-waveform="4,20,100,32,16"></audio>
         <div class="tgme_widget_message_voice_duration">1:02</div>
       </div>`,
    );
    const [post] = parseTelegramPage(voice, 'xyecoderaexe').posts;
    expect(post.media[0]).toMatchObject({
      type: 'voice',
      sourceUrl: 'https://cdn/voice.ogg',
      duration: 62,
    });
    expect(post.media[0].waveform).toHaveLength(5);
    expect(Math.max(...post.media[0].waveform)).toBe(100);
  });

  it('parses round video notes', () => {
    const note = message(
      31,
      `<a class="tgme_widget_message_roundvideo_player js-message_roundvideo_player" href="https://t.me/x/31">
         <i class="tgme_widget_message_roundvideo_thumb" style="background-image:url('https://cdn/round.jpg')"></i>
         <video class="tgme_widget_message_roundvideo js-message_roundvideo" src="https://cdn/round.mp4"></video>
         <div class="tgme_widget_message_roundvideo_duration">0:09</div>
       </a>`,
    );
    const [post] = parseTelegramPage(note, 'xyecoderaexe').posts;
    expect(post.media[0]).toMatchObject({
      type: 'video_note',
      sourceUrl: 'https://cdn/round.mp4',
      posterUrl: 'https://cdn/round.jpg',
      duration: 9,
    });
  });

  it('parses the real round video markup: div player, nested video/thumb and time duration', () => {
    // Shape copied from https://t.me/s/xyecoderaexe post 9: no text, the
    // player is a div and the duration is a <time>, not a <div>.
    const note = message(
      33,
      `<div class="tgme_widget_message_roundvideo_player js-message_roundvideo_player">
         <div class="tgme_widget_message_roundvideo_wrap">
           <i class="tgme_widget_message_roundvideo_thumb" style="background-image:url('https://cdn/round.jpg')"></i>
           <video class="tgme_widget_message_roundvideo js-message_roundvideo" src="https://cdn/round.mp4?token=abc" width="100%" height="100%" preload muted autoplay loop playsinline></video>
           <div class="tgme_widget_message_roundvideo_muted"></div>
           <div class="tgme_widget_message_roundvideo_border"></div>
         </div>
         <div class="message_media_not_supported_wrap js-message_roundvideo_not_supported">
           <a href="https://t.me/xyecoderaexe/33" class="message_media_view_in_telegram">VIEW IN TELEGRAM</a>
         </div>
         <svg class="tgme_widget_message_roundvideo_progress_wrap" viewPort="0 0 256 256">
           <circle class="tgme_widget_message_roundvideo_progress js-message_roundvideo_progress" r="126.5" cx="50%" cy="50%" fill="transparent"></circle>
         </svg>
         <div class="tgme_widget_message_roundvideo_play js-message_roundvideo_play"></div>
         <time class="tgme_widget_message_roundvideo_duration js-message_roundvideo_duration">0:04</time>
       </div>`,
    );
    const {posts} = parseTelegramPage(note, 'xyecoderaexe');
    expect(posts).toHaveLength(1);
    expect(posts[0].id).toBe(33);
    expect(posts[0].text).toBe('');
    expect(posts[0].media).toEqual([
      {
        type: 'video_note',
        sourceUrl: 'https://cdn/round.mp4?token=abc',
        posterUrl: 'https://cdn/round.jpg',
        width: 0,
        height: 0,
        duration: 4,
      },
    ]);
  });

  it('parses document cards without pretending the bytes are public', () => {
    const doc = message(
      32,
      `<a class="tgme_widget_message_document_wrap" href="https://t.me/xyecoderaexe/32">
         <div class="tgme_widget_message_document_icon" style="mask-image:url('https://telegram.org/file.pdf')"></div>
         <div class="tgme_widget_message_document_title">report.pdf</div>
         <div class="tgme_widget_message_document_extra">2.4 MB</div>
       </a>`,
    );
    const [post] = parseTelegramPage(doc, 'xyecoderaexe').posts;
    expect(post.media[0]).toMatchObject({
      type: 'document',
      sourceUrl: '',
      href: 'https://t.me/xyecoderaexe/32',
      title: 'report.pdf',
      ext: 'pdf',
    });
    expect(post.media[0].fileSize).toBe(Math.round(2.4 * 1024 * 1024));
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

describe('parseDuration / parseWaveform', () => {
  it('reads Telegram clock labels', () => {
    expect(parseDuration('0:12')).toBe(12);
    expect(parseDuration('2:03')).toBe(123);
    expect(parseDuration('1:02:03')).toBe(3723);
    expect(parseDuration('')).toBe(0);
    expect(parseDuration('nope')).toBe(0);
  });

  it('normalises waveform amplitudes and rejects too-short data', () => {
    expect(parseWaveform('0.1,0.5,1,0.25')).toEqual([10, 50, 100, 25]);
    expect(parseWaveform('10,50,100,25')).toEqual([10, 50, 100, 25]);
    expect(parseWaveform('1,2,3')).toBeUndefined();
    expect(parseWaveform('0,0,0,0')).toBeUndefined();
  });
});

describe('history completeness', () => {
  const pageOf = (ids) =>
    ids
      .map(
        (id) =>
          `<div class="tgme_widget_message" data-post="xyecoderaexe/${id}"><div class="tgme_widget_message_bubble"><div class="tgme_widget_message_text">p${id}</div></div></div>`,
      )
      .join('');

  it('is complete when an empty page ends the history', async () => {
    const calls = [];
    const result = await fetchChannelPages({
      channel: 'x',
      maxPages: 5,
      fetchText: async (url) => {
        calls.push(url);
        if (!url.includes('before=')) return pageOf([3, 2]);
        if (url.includes('before=2')) return pageOf([1]);
        return pageOf([]);
      },
    });
    expect(result.complete).toBe(true);
    expect(result.reason).toBe('history-start');
    expect(result.coveredMinId).toBe(1);
    expect(calls).toHaveLength(3);
  });

  it('is complete at the page cap and reports the bounded window', async () => {
    const result = await fetchChannelPages({
      channel: 'x',
      maxPages: 2,
      fetchText: async () => pageOf([5, 4]),
    });
    expect(result.complete).toBe(true);
    expect(result.reason).toBe('cap');
    expect(result.coveredMinId).toBe(4);
  });

  it('is incomplete when pagination stops making progress', async () => {
    const result = await fetchChannelPages({
      channel: 'x',
      maxPages: 5,
      fetchText: async () => pageOf([5, 4]),
    });
    expect(result.complete).toBe(false);
    expect(result.reason).toBe('no-progress');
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

  it('removes posts missing from a complete fetch window and keeps the older archive', () => {
    const postOf = (id) => ({
      id,
      url: `https://t.me/x/${id}`,
      date: null,
      edited: false,
      textHtml: `p${id}`,
      text: `p${id}`,
      media: [],
    });
    const old = [postOf(9), postOf(8), postOf(3)];
    const fresh = [postOf(9)];
    expect(
      mergeTelegramPosts(old, fresh, {complete: true, coveredMinId: 8}).map((post) => post.id),
    ).toEqual([9, 3]);
    expect(
      mergeTelegramPosts(old, fresh, {complete: false, coveredMinId: 8}).map((post) => post.id),
    ).toEqual([9, 8, 3]);
    expect(
      mergeTelegramPosts(old, fresh, {complete: true, coveredMinId: null}).map((post) => post.id),
    ).toEqual([9, 8, 3]);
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
      fetchText: async (url) =>
        url.includes('before=') ? '<section class="tgme_channel_history"></section>' : fixture,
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

  const postOf = (id, extra = {}) => ({
    id,
    url: `https://t.me/xyecoderaexe/${id}`,
    date: null,
    edited: false,
    textHtml: `p${id}`,
    text: `p${id}`,
    media: [],
    ...extra,
  });

  const pageHtml = (ids, text = (id) => `p${id}`) =>
    ids
      .map(
        (id) =>
          `<div class="tgme_widget_message" data-post="xyecoderaexe/${id}"><div class="tgme_widget_message_bubble"><div class="tgme_widget_message_text">${text(id)}</div></div></div>`,
      )
      .join('');

  const seed = (root, posts) => {
    const data = {
      channel: 'xyecoderaexe',
      channelTitle: 'xyecoder',
      channelUrl: 'https://t.me/xyecoderaexe',
      avatar: null,
      fetchedAt: '2026-12-20T00:00:00.000Z',
      posts,
    };
    const mediaDir = path.join(root, 'public', 'telegram');
    fs.mkdirSync(path.join(root, 'src', 'data'), {recursive: true});
    fs.mkdirSync(mediaDir, {recursive: true});
    const json = `${JSON.stringify(data)}\n`;
    fs.writeFileSync(path.join(root, 'src', 'data', 'telegram.json'), json);
    fs.writeFileSync(path.join(mediaDir, 'feed.json'), json);
    fs.writeFileSync(path.join(mediaDir, 'manifest.json'), '{"version":"old"}\n');
    for (const post of posts) {
      for (const item of post.media ?? []) {
        if (item.src) fs.writeFileSync(path.join(mediaDir, path.basename(item.src)), 'x');
      }
    }
    return data;
  };

  it('deletes posts and unused media only after a complete history fetch', async () => {
    const root = tempRoot();
    seed(root, [
      postOf(6, {media: [{type: 'photo', src: '/telegram/post-6-0.webp', width: 1, height: 1}]}),
      postOf(5, {media: [{type: 'photo', src: '/telegram/post-5-0.webp', width: 1, height: 1}]}),
      postOf(2, {media: [{type: 'photo', src: '/telegram/post-2-0.webp', width: 1, height: 1}]}),
    ]);
    const result = await syncTelegram({
      root,
      fetchText: async (url) => {
        if (!url.includes('before=')) return pageHtml([8, 7]);
        if (url.includes('before=7')) return pageHtml([4]);
        return '';
      },
      log: silentLog,
    });

    expect(result.ok).toBe(true);
    const data = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'telegram.json'), 'utf8'));
    expect(data.posts.map((post) => post.id)).toEqual([8, 7, 4, 2]);
    const mediaDir = path.join(root, 'public', 'telegram');
    expect(fs.existsSync(path.join(mediaDir, 'post-6-0.webp'))).toBe(false);
    expect(fs.existsSync(path.join(mediaDir, 'post-5-0.webp'))).toBe(false);
    expect(fs.existsSync(path.join(mediaDir, 'post-2-0.webp'))).toBe(true);
  });

  it('keeps the previous data when the history fetch is incomplete', async () => {
    const root = tempRoot();
    seed(root, [postOf(6)]);
    const file = path.join(root, 'src', 'data', 'telegram.json');
    const before = fs.readFileSync(file, 'utf8');

    const result = await syncTelegram({
      root,
      fetchText: async () => pageHtml([8, 7]),
      log: silentLog,
    });

    expect(result.ok).toBe(false);
    expect(fs.readFileSync(file, 'utf8')).toBe(before);
  });

  it('updates an edited post in place', async () => {
    const root = tempRoot();
    seed(root, [postOf(6, {textHtml: 'old', text: 'old'})]);

    const result = await syncTelegram({
      root,
      fetchText: async (url) => (url.includes('before=') ? '' : pageHtml([6], () => 'new')),
      log: silentLog,
    });

    expect(result.ok).toBe(true);
    const data = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'telegram.json'), 'utf8'));
    expect(data.posts).toHaveLength(1);
    expect(data.posts[0]).toMatchObject({id: 6, textHtml: 'new', text: 'new', edited: true});
  });

  it('downloads voice audio and keeps the waveform metadata', async () => {
    const root = tempRoot();
    const html = message(
      40,
      `<div class="tgme_widget_message_voice_player">
         <audio class="tgme_widget_message_voice" src="https://cdn/voice.ogg" data-waveform="10,50,100,20"></audio>
         <div class="tgme_widget_message_voice_duration">0:12</div>
       </div>`,
    );
    const result = await syncTelegram({
      root,
      fetchText: async (url) => (url.includes('before=') ? '' : html),
      fetchBinary: async () => ({buffer: Buffer.from('ogg'), contentType: 'audio/ogg'}),
      log: silentLog,
    });

    expect(result.ok).toBe(true);
    const data = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'telegram.json'), 'utf8'));
    expect(data.posts[0].media[0]).toMatchObject({
      type: 'voice',
      src: '/telegram/post-40-0.ogg',
      duration: 12,
      waveform: [10, 50, 100, 20],
    });
    expect(fs.existsSync(path.join(root, 'public', 'telegram', 'post-40-0.ogg'))).toBe(true);
  });

  it('keeps document cards even though the public source exposes no bytes', async () => {
    const root = tempRoot();
    const html = message(
      41,
      `<a class="tgme_widget_message_document_wrap" href="https://t.me/xyecoderaexe/41">
         <div class="tgme_widget_message_document_title">report.pdf</div>
         <div class="tgme_widget_message_document_extra">2.4 MB</div>
       </a>`,
    );
    const result = await syncTelegram({
      root,
      fetchText: async (url) => (url.includes('before=') ? '' : html),
      log: silentLog,
    });

    expect(result.ok).toBe(true);
    const data = JSON.parse(fs.readFileSync(path.join(root, 'src', 'data', 'telegram.json'), 'utf8'));
    expect(data.posts[0].media[0]).toMatchObject({
      type: 'document',
      src: '',
      title: 'report.pdf',
      ext: 'pdf',
    });
  });
});
