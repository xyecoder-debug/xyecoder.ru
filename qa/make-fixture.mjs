// QA fixture: 25 posts across several days so progressive loading and
// chronological ordering can be exercised in a real browser.
//
//   node qa/make-fixture.mjs write   -> replaces the feed data with the fixture
//   node qa/make-fixture.mjs restore -> puts the originals back
//
// The originals are kept outside the repository.

import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const backupDir = process.env.QA_BACKUP_DIR || path.join(process.env.TEMP || '', 'feed-order-qa-backup');
const targets = [
  path.join(root, 'src', 'data', 'telegram.json'),
  path.join(root, 'public', 'telegram', 'feed.json'),
  path.join(root, 'public', 'telegram', 'manifest.json'),
];

function makePosts() {
  const base = Date.UTC(2026, 11, 16, 8, 0, 0);
  const posts = [];
  for (let id = 1; id <= 25; id += 1) {
    const date = new Date(base + (id - 1) * 7 * 3600 * 1000).toISOString();
    const lines = ['Строка один.', 'Строка два.', 'Строка три.', 'Строка четыре.'].slice(
      0,
      1 + (id % 4),
    );
    const text = `Пост #${id} из QA-фикстуры.\n${lines.join('\n')}`;
    const post = {
      id,
      url: `https://t.me/xyecoderaexe/${id}`,
      date,
      edited: false,
      textHtml: text.replace(/\n/g, '<br>'),
      text,
      media: [],
    };
    if (id === 6 || id === 17) {
      post.media = [
        {type: 'photo', src: '/telegram/post-6-0.webp', width: 717, height: 362},
      ];
    }
    posts.push(post);
  }
  return posts.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

function write() {
  fs.mkdirSync(backupDir, {recursive: true});
  for (const target of targets) {
    const backup = path.join(backupDir, path.basename(target));
    if (!fs.existsSync(backup)) fs.copyFileSync(target, backup);
  }
  const posts = makePosts();
  const channel = {
    channel: 'xyecoderaexe',
    channelTitle: 'xyecoder',
    channelUrl: 'https://t.me/xyecoderaexe',
    channelDescription: 'QA fixture',
    avatar: '/telegram/avatar.webp',
    fetchedAt: '2026-12-21T00:00:00.000Z',
    windowMinId: 1,
    posts,
  };
  fs.writeFileSync(targets[0], JSON.stringify(channel, null, 2));
  fs.writeFileSync(targets[1], JSON.stringify(channel, null, 2));
  fs.writeFileSync(
    targets[2],
    JSON.stringify(
      {fetchedAt: channel.fetchedAt, latestId: 25, count: posts.length, version: 'qa-fixture-1'},
      null,
      2,
    ),
  );
  console.log(`fixture: ${posts.length} posts (${backupDir} holds the originals)`);
}

function restore() {
  if (!fs.existsSync(backupDir)) throw new Error(`no backup in ${backupDir}`);
  for (const target of targets) {
    fs.copyFileSync(path.join(backupDir, path.basename(target)), target);
  }
  console.log('originals restored');
}

const action = process.argv[2];
if (action === 'write') write();
else if (action === 'restore') restore();
else throw new Error('usage: node qa/make-fixture.mjs write|restore');
