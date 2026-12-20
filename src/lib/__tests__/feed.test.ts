import {describe, expect, it} from 'vitest';
import {
  albumLayout,
  dateKey,
  escapeHtml,
  expandVisibleCount,
  externalizeLinks,
  formatDateLabel,
  formatStamp,
  formatTime,
  formatWeekday,
  groupPostsByDate,
  hostnameOf,
  isNearBottom,
  isSafeTextHtml,
  manifestSuggestsNewContent,
  mediaAspectRatio,
  mediaDimensions,
  mergeFeedPosts,
  normalizeFeedData,
  normalizeMedia,
  normalizePost,
  parseTelegramManifest,
  photoIndexOf,
  postAnchorId,
  prepareTextHtml,
  sanitizeTextHtml,
  sortPostsChronological,
  stripHtml,
  visibleCountForIndex,
  type FeedPost,
} from '@/lib/feed';

function makePost(overrides: Partial<FeedPost> = {}): FeedPost {
  return {
    id: 1,
    url: 'https://t.me/xyecoderaexe/1',
    date: '2026-12-20T13:08:31.000Z',
    edited: false,
    textHtml: 'hello',
    text: 'hello',
    media: [],
    ...overrides,
  };
}

describe('deterministic date formatting', () => {
  it('formats full dates from tables, never Intl', () => {
    expect(formatDateLabel('2026-12-20T13:08:31.000Z', 'ru')).toBe('20 декабря 2026');
    expect(formatDateLabel('2026-01-05T00:00:00.000Z', 'ru')).toBe('5 января 2026');
    expect(formatDateLabel('2026-12-20T13:08:31.000Z', 'en')).toBe('December 20, 2026');
    expect(formatDateLabel('2026-01-05T00:00:00.000Z', 'en')).toBe('January 5, 2026');
  });

  it('formats time and weekday in UTC', () => {
    expect(formatTime('2026-12-20T13:08:31.000Z')).toBe('13:08');
    expect(formatTime('2026-12-20T09:05:00.000Z')).toBe('09:05');
    expect(formatWeekday('2026-12-20T13:08:31.000Z', 'ru')).toBe('вс');
    expect(formatWeekday('2026-12-20T13:08:31.000Z', 'en')).toBe('Sun');
  });

  it('formats the updated-at stamp', () => {
    expect(formatStamp('2026-12-20T17:21:00.000Z', 'ru')).toBe('20 дек 2026, 17:21');
    expect(formatStamp('2026-12-20T17:21:00.000Z', 'en')).toBe('Dec 20, 2026, 17:21');
  });

  it('derives UTC day keys and rejects invalid dates', () => {
    expect(dateKey('2026-12-20T23:59:00.000Z')).toBe('2026-12-20');
    expect(dateKey('2027-01-01T00:01:00.000Z')).toBe('2027-01-01');
    expect(dateKey('not a date')).toBeNull();
    expect(dateKey(null)).toBeNull();
    expect(formatDateLabel('nope', 'ru')).toBe('');
    expect(formatTime(undefined)).toBe('');
  });
});

describe('groupPostsByDate', () => {
  it('groups by UTC day, newest first, undated last', () => {
    const posts = [
      makePost({id: 1, date: '2026-12-19T22:00:00.000Z'}),
      makePost({id: 2, date: '2026-12-20T08:00:00.000Z'}),
      makePost({id: 3, date: '2026-12-20T13:00:00.000Z'}),
      makePost({id: 4, date: null}),
    ];
    const groups = groupPostsByDate(posts, 'ru');
    expect(groups.map((group) => group.key)).toEqual(['2026-12-20', '2026-12-19', 'undated']);
    expect(groups[0].posts.map((post) => post.id)).toEqual([3, 2]);
    expect(groups[0].label).toBe('20 декабря 2026');
    expect(groups[0].weekday).toBe('вс');
    expect(groups[2].label).toBe('Без даты');
    expect(groupPostsByDate(posts, 'en')[2].label).toBe('Undated');
  });

  it('groups oldest first for chronological rendering, undated leading', () => {
    const posts = [
      makePost({id: 3, date: '2026-12-20T13:00:00.000Z'}),
      makePost({id: 1, date: '2026-12-19T22:00:00.000Z'}),
      makePost({id: 2, date: '2026-12-20T08:00:00.000Z'}),
      makePost({id: 4, date: null}),
    ];
    const groups = groupPostsByDate(posts, 'ru', 'oldest');
    expect(groups.map((group) => group.key)).toEqual(['undated', '2026-12-19', '2026-12-20']);
    expect(groups[1].posts.map((post) => post.id)).toEqual([1]);
    expect(groups[2].posts.map((post) => post.id)).toEqual([2, 3]);
    expect(groups[2].label).toBe('20 декабря 2026');
  });

  it('returns an empty list for an empty feed', () => {
    expect(groupPostsByDate([], 'ru')).toEqual([]);
    expect(groupPostsByDate([], 'ru', 'oldest')).toEqual([]);
  });
});

describe('chronological order', () => {
  it('sorts oldest first, ties by id, undated leading', () => {
    const posts = [
      makePost({id: 9, date: '2026-12-20T13:00:00.000Z'}),
      makePost({id: 2, date: '2026-12-18T09:00:00.000Z'}),
      makePost({id: 5, date: '2026-12-20T13:00:00.000Z'}),
      makePost({id: 7, date: null}),
    ];
    expect(sortPostsChronological(posts).map((post) => post.id)).toEqual([7, 2, 5, 9]);
  });

  it('renders the newest posts last and prepends older batches above', () => {
    // 25 posts newest first, the way the feed keeps them in state.
    const posts = Array.from({length: 25}, (_, index) => {
      const id = 25 - index;
      const day = String(id).padStart(2, '0');
      return makePost({id, date: `2026-12-${day}T10:00:00.000Z`});
    });
    const flatten = (batch: number) =>
      groupPostsByDate(posts.slice(0, batch), 'ru', 'oldest').flatMap((group) =>
        group.posts.map((post) => post.id),
      );

    const first = flatten(10);
    expect(first).toEqual([16, 17, 18, 19, 20, 21, 22, 23, 24, 25]);
    expect(first[first.length - 1]).toBe(25);

    const second = flatten(20);
    // Growing `visible` only ever PREPENDS: the first window stays the tail.
    expect(second.slice(second.length - first.length)).toEqual(first);
    expect(second[0]).toBe(6);

    const dates = groupPostsByDate(posts.slice(0, 20), 'ru', 'oldest').map((group) => group.key);
    expect([...dates].sort()).toEqual(dates);
  });
});

describe('mergeFeedPosts', () => {
  it('adds new posts and keeps every existing one', () => {
    const current = [makePost({id: 3}), makePost({id: 2}), makePost({id: 1})];
    const incoming = [makePost({id: 4, date: '2026-12-21T10:00:00.000Z'})];
    const result = mergeFeedPosts(current, incoming);
    expect(result.posts.map((post) => post.id)).toEqual([4, 3, 2, 1]);
    expect(result.addedIds).toEqual([4]);
    expect(result.editedIds).toEqual([]);
  });

  it('replaces edited posts in place instead of duplicating them', () => {
    const current = [makePost({id: 2, textHtml: 'old', text: 'old'}), makePost({id: 1})];
    const incoming = [makePost({id: 2, textHtml: 'new', text: 'new'})];
    const result = mergeFeedPosts(current, incoming);
    expect(result.posts).toHaveLength(2);
    expect(result.posts.find((post) => post.id === 2)?.text).toBe('new');
    expect(result.addedIds).toEqual([]);
    expect(result.editedIds).toEqual([2]);
  });

  it('ignores identical copies and duplicates inside one batch', () => {
    const current = [makePost({id: 1})];
    const same = mergeFeedPosts(current, [makePost({id: 1})]);
    expect(same.addedIds).toEqual([]);
    expect(same.editedIds).toEqual([]);

    const duplicated = mergeFeedPosts([], [makePost({id: 5}), makePost({id: 5, text: 'v2'})]);
    expect(duplicated.posts).toHaveLength(1);
    expect(duplicated.posts[0].text).toBe('v2');
  });

  it('never drops posts when the incoming copy is empty', () => {
    const current = [makePost({id: 1}), makePost({id: 2})];
    expect(mergeFeedPosts(current, []).posts).toHaveLength(2);
  });

  it('removes deleted posts only inside the authoritative window', () => {
    const current = [makePost({id: 9}), makePost({id: 8}), makePost({id: 3})];
    const incoming = [makePost({id: 9})];

    const result = mergeFeedPosts(current, incoming, {windowMinId: 8});
    expect(result.posts.map((post) => post.id)).toEqual([9, 3]);
    expect(result.removedIds).toEqual([8]);

    // Without a window (a queued batch, an older feed.json) nothing is removed.
    expect(mergeFeedPosts(current, incoming).posts.map((post) => post.id)).toEqual([9, 8, 3]);
  });
});

describe('progressive loading', () => {
  it('expands by one batch and clamps to the total', () => {
    expect(expandVisibleCount(10, 25)).toBe(20);
    expect(expandVisibleCount(20, 25)).toBe(25);
    expect(expandVisibleCount(0, 5)).toBe(5);
    expect(expandVisibleCount(10, 10)).toBe(10);
  });

  it('computes enough batches for a deep link', () => {
    expect(visibleCountForIndex(0, 100)).toBe(10);
    expect(visibleCountForIndex(9, 100)).toBe(10);
    expect(visibleCountForIndex(10, 100)).toBe(20);
    expect(visibleCountForIndex(23, 100)).toBe(30);
    expect(visibleCountForIndex(99, 100)).toBe(100);
    expect(visibleCountForIndex(-1, 3)).toBe(3);
  });

  it('knows when the end of the feed is at the viewport bottom', () => {
    expect(isNearBottom(900, 900)).toBe(true);
    expect(isNearBottom(1050, 900)).toBe(true);
    expect(isNearBottom(1100, 900)).toBe(false);
    // The feed scrolled above the viewport (footer) still counts as the end.
    expect(isNearBottom(300, 900)).toBe(true);
  });
});

describe('normalisation', () => {
  it('reads the v2 contract', () => {
    const channel = normalizeFeedData({
      channel: 'xyecoderaexe',
      channelTitle: 'xyecoder',
      channelUrl: 'https://t.me/xyecoderaexe',
      channelDescription: 'notes',
      avatar: '/telegram/avatar.webp',
      fetchedAt: '2026-12-20T17:21:37.678Z',
      windowMinId: 4,
      posts: [
        {
          id: 7,
          url: 'https://t.me/xyecoderaexe/7',
          date: '2026-12-20T13:08:31.000Z',
          edited: true,
          textHtml: '<b>hi</b>',
          text: 'hi',
          media: [{type: 'photo', src: '/telegram/p.webp', width: 800, height: 600}],
          linkPreview: {url: 'https://example.com', title: 'Example'},
        },
      ],
    });
    expect(channel.channelTitle).toBe('xyecoder');
    expect(channel.avatar).toBe('/telegram/avatar.webp');
    expect(channel.channelDescription).toBe('notes');
    expect(channel.windowMinId).toBe(4);
    expect(channel.posts).toHaveLength(1);
    expect(channel.posts[0].media[0]).toMatchObject({type: 'photo', width: 800, height: 600});
    expect(channel.posts[0].linkPreview?.title).toBe('Example');
    expect(channel.posts[0].edited).toBe(true);
  });

  it('upgrades the v1 shape and fills v2 defaults', () => {
    const channel = normalizeFeedData({
      channel: 'xyecoderaexe',
      channelUrl: 'https://t.me/xyecoderaexe',
      fetchedAt: '2026-12-20T17:21:37.678Z',
      posts: [
        {
          id: 6,
          url: 'https://t.me/xyecoderaexe/6',
          date: '2026-12-20T13:08:31.000Z',
          text: 'a < b',
          images: ['/telegram/post-6-0.webp'],
        },
      ],
    });
    expect(channel.channelTitle).toBe('xyecoder');
    expect(channel.avatar).toBeNull();
    expect(channel.posts[0].media).toEqual([
      {type: 'photo', src: '/telegram/post-6-0.webp', width: 0, height: 0},
    ]);
    expect(channel.posts[0].textHtml).toBe('a &lt; b');
    expect(channel.posts[0].linkPreview).toBeUndefined();
  });

  it('survives garbage input', () => {
    const channel = normalizeFeedData(null);
    expect(channel.channel).toBe('xyecoderaexe');
    expect(channel.channelUrl).toBe('https://t.me/xyecoderaexe');
    expect(channel.posts).toEqual([]);
    expect(normalizePost({id: 'x'})).toBeNull();
    expect(normalizePost({id: 0})).toBeNull();
    expect(normalizePost(null)).toBeNull();
  });

  it('drops duplicate ids and backfills missing post urls', () => {
    const channel = normalizeFeedData({
      channel: 'chan',
      channelUrl: 'https://t.me/chan',
      posts: [{id: 3, text: 'a'}, {id: 3, text: 'b'}, {id: 4, text: 'c'}],
    });
    expect(channel.posts.map((post) => post.id)).toEqual([4, 3]);
    expect(channel.posts[0].url).toBe('https://t.me/chan/4');
    expect(channel.posts[1].text).toBe('a');
  });
});

describe('manifest', () => {
  it('parses a manifest and rejects a shapeless one', () => {
    expect(parseTelegramManifest({version: 'abc', latestId: 6, count: 1})).toEqual({
      version: 'abc',
      latestId: 6,
      count: 1,
      fetchedAt: '',
    });
    expect(parseTelegramManifest({latestId: 6})).toBeNull();
    expect(parseTelegramManifest('nope')).toBeNull();
  });

  it('detects new content only when the manifest knows more', () => {
    const manifest = {version: 'v2', latestId: 8, count: 2, fetchedAt: ''};
    expect(manifestSuggestsNewContent(manifest, [makePost({id: 6})])).toBe(true);
    expect(manifestSuggestsNewContent(manifest, [makePost({id: 8}), makePost({id: 7})])).toBe(false);
  });
});

describe('text html', () => {
  it('accepts the documented Telegram subset', () => {
    const html =
      '<b>bold</b> <strong>s</strong> <i>i</i> <em>e</em> <u>u</u> <ins>in</ins> <s>s</s> <strike>st</strike> <del>d</del>' +
      ' <code>c()</code> <pre><code>x</code></pre> <blockquote>q</blockquote> <br> <br/>' +
      ' <a href="https://example.com/a?b=1">link</a> <span class="tg-spoiler">secret</span>';
    expect(isSafeTextHtml(html)).toBe(true);
  });

  it('rejects scripts, images, handlers and javascript urls', () => {
    expect(isSafeTextHtml('<script>alert(1)</script>')).toBe(false);
    expect(isSafeTextHtml('<img src=x onerror=alert(1)>')).toBe(false);
    expect(isSafeTextHtml('<b onclick="x()">y</b>')).toBe(false);
    expect(isSafeTextHtml('<a href="javascript:alert(1)">x</a>')).toBe(false);
    expect(isSafeTextHtml('<a href="data:text/html,x">x</a>')).toBe(false);
    expect(isSafeTextHtml('<iframe src="https://x"></iframe>')).toBe(false);
  });

  it('falls back to escaped plain text for unsafe html', () => {
    expect(sanitizeTextHtml('<b>ok</b>')).toBe('<b>ok</b>');
    expect(sanitizeTextHtml('<script>x</script>', 'a < b')).toBe('a &lt; b');
    expect(sanitizeTextHtml('<img src=x>')).toBe('');
  });

  it('escapes and strips text', () => {
    expect(escapeHtml('<b>&"\'')).toBe('&lt;b&gt;&amp;&quot;&#39;');
    expect(stripHtml('<b>a</b><br>b<br/><code>c</code>')).toBe('a\nb\nc');
    expect(stripHtml('&lt;tag&gt; &amp; more')).toBe('<tag> & more');
  });

  it('externalizes links and labels spoilers', () => {
    expect(externalizeLinks('<a href="https://a.dev">a</a>')).toBe(
      '<a href="https://a.dev" target="_blank" rel="noopener noreferrer">a</a>',
    );
    expect(externalizeLinks('<a href="#local">a</a>')).toBe('<a href="#local">a</a>');
    const prepared = prepareTextHtml('<span class="tg-spoiler">x</span>', 'Спойлер: "показать"');
    expect(prepared).toContain('tabindex="0"');
    expect(prepared).toContain('role="button"');
    expect(prepared).toContain('aria-pressed="false"');
    expect(prepared).toContain('aria-label="Спойлер: &quot;показать&quot;"');
  });
});

describe('media formats', () => {
  it('normalizes voice, round video and document metadata', () => {
    const voice = normalizeMedia({
      type: 'voice',
      src: '/telegram/v.ogg',
      duration: 12.6,
      waveform: [10, 50, 100, 20],
      width: 0,
      height: 0,
    });
    expect(voice).toMatchObject({
      type: 'voice',
      src: '/telegram/v.ogg',
      duration: 13,
      waveform: [10, 50, 100, 20],
    });
    expect(normalizeMedia({type: 'voice', width: 0, height: 0})).not.toBeNull();
    expect(normalizeMedia({type: 'voice', waveform: [1, 2]})?.waveform).toBeUndefined();

    const note = normalizeMedia({
      type: 'video_note',
      src: '/telegram/n.mp4',
      poster: '/telegram/n.webp',
      width: 100,
      height: 100,
      duration: 9,
    });
    expect(note).toMatchObject({type: 'video_note', poster: '/telegram/n.webp', duration: 9});

    const doc = normalizeMedia({
      type: 'document',
      title: 'report.pdf',
      fileSize: 2516582,
      ext: 'PDF',
      href: 'https://t.me/x/1',
    });
    expect(doc).toMatchObject({
      type: 'document',
      src: '',
      title: 'report.pdf',
      ext: 'pdf',
      href: 'https://t.me/x/1',
    });
    expect(normalizeMedia({type: 'document', href: 'javascript:alert(1)'})?.href).toBeUndefined();

    expect(normalizeMedia({type: 'video'})).toBeNull();
    expect(normalizeMedia({type: 'unknown', src: '/x.webp'})?.type).toBe('photo');
  });
});

describe('media helpers', () => {
  it('lays out albums with an overflow tile', () => {
    expect(albumLayout(0)).toEqual({tiles: 0, overflow: 0});
    expect(albumLayout(1)).toEqual({tiles: 1, overflow: 0});
    expect(albumLayout(4)).toEqual({tiles: 4, overflow: 0});
    expect(albumLayout(7)).toEqual({tiles: 4, overflow: 3});
  });

  it('reserves a box for media with unknown dimensions', () => {
    expect(mediaDimensions({width: 0, height: 0})).toEqual({width: 1280, height: 800});
    expect(mediaDimensions({width: 800.4, height: 600.6})).toEqual({width: 800, height: 601});
    expect(mediaAspectRatio({width: 800, height: 600})).toBe('800 / 600');
    expect(mediaAspectRatio({width: 0, height: 0})).toBeNull();
  });

  it('maps an album item to its lightbox photo index', () => {
    const media = [
      {type: 'photo' as const, src: 'a', width: 1, height: 1},
      {type: 'video' as const, src: 'v', width: 1, height: 1},
      {type: 'photo' as const, src: 'b', width: 1, height: 1},
    ];
    expect(photoIndexOf(media, media[0])).toBe(0);
    expect(photoIndexOf(media, media[2])).toBe(1);
  });

  it('builds stable anchors and host names', () => {
    expect(postAnchorId(42)).toBe('post-42');
    expect(hostnameOf('https://www.example.com/x')).toBe('example.com');
    expect(hostnameOf('https://t.me/xyecoderaexe/6')).toBe('t.me');
    expect(hostnameOf('nope')).toBe('');
  });
});
