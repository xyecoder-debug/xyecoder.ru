// Fetches the public GitHub data used by the site at build time.
// Sources: the GitHub REST API and the public contribution calendar.
// No secrets are required; GITHUB_TOKEN (optional) only raises rate limits.

import fs from 'node:fs';
import path from 'node:path';

const USERNAME = process.env.GITHUB_USERNAME || 'xyecoder-debug';
const TOKEN = process.env.GITHUB_TOKEN;
const OUT_FILE = path.join(process.cwd(), 'src', 'data', 'github.json');

const headers = {
  'User-Agent': 'xyecoder-portfolio',
  Accept: 'application/vnd.github+json',
};
if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

const LANG_COLORS = {
  'C#': '#178600',
  'C++': '#f34b7d',
  C: '#555555',
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  HTML: '#e34c26',
  CSS: '#563d7c',
  SCSS: '#c6538c',
  Shell: '#89e051',
  PowerShell: '#012456',
  Go: '#00ADD8',
  Rust: '#dea584',
  Java: '#b07219',
  Kotlin: '#A97BFF',
  Swift: '#F05138',
  Ruby: '#701516',
  PHP: '#4F5D95',
  Lua: '#000080',
  Dockerfile: '#384d54',
};

async function getJson(url) {
  const res = await fetch(url, {headers});
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.json();
}

async function getText(url) {
  const res = await fetch(url, {headers: {...headers, Accept: 'text/html'}});
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.text();
}

function parseContributions(html) {
  const cells = [...html.matchAll(/<td\b[^>]*>/g)]
    .map(([tag]) => {
      const date = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(tag)?.[1];
      const id = /id="([^"]+)"/.exec(tag)?.[1];
      const pos = id ? /contribution-day-component-(\d+)-(\d+)/.exec(id) : null;
      // GitHub renders the id as contribution-day-component-{day}-{week}.
      return date && id && pos ? {date, id, week: Number(pos[2]), day: Number(pos[1])} : null;
    })
    .filter(Boolean);

  const tooltips = new Map(
    [...html.matchAll(/<tool-tip\b[^>]*for="([^"]+)"[^>]*>\s*([^<]*)<\/tool-tip>/g)].map((m) => [m[1], m[2].trim()]),
  );

  const days = cells
    .map((cell) => {
      const tip = tooltips.get(cell.id) ?? '';
      const match = /^(\d+)\s+contribution/.exec(tip);
      return {date: cell.date, count: match ? Number(match[1]) : 0, week: cell.week, day: cell.day};
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const weeks = [];
  for (const d of days) {
    if (!weeks[d.week]) weeks[d.week] = [];
    weeks[d.week][d.day] = d.count;
  }
  for (let w = 0; w < weeks.length; w++) {
    weeks[w] = Array.from({length: 7}, (_, i) => weeks[w]?.[i] ?? 0);
  }

  const totalLastYear = days.reduce((sum, d) => sum + d.count, 0);

  let busiestDay = {date: '', count: 0};
  for (const d of days) {
    if (d.count > busiestDay.count) busiestDay = {date: d.date, count: d.count};
  }

  const byDate = new Map(days.map((d) => [d.date, d.count]));
  const today = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  let cursor = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (!byDate.get(iso(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  let currentStreak = 0;
  while (byDate.get(iso(cursor))) {
    currentStreak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return {
    weeks,
    days: days.map(({date, count}) => ({date, count})),
    totalLastYear,
    currentStreak,
    busiestDay,
  };
}

function aggregateLanguages(repos) {
  const counts = new Map();
  for (const repo of repos) {
    if (!repo.language || repo.fork) continue;
    counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  if (!total) return [];
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({
      name,
      percentage: Math.round((count / total) * 1000) / 10,
      color: LANG_COLORS[name] ?? '#8b949e',
    }));
}

async function main() {
  const previous = fs.existsSync(OUT_FILE)
    ? JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'))
    : null;

  const data = {
    username: USERNAME,
    profileUrl: `https://github.com/${USERNAME}`,
    fetchedAt: new Date().toISOString(),
    user: previous?.user ?? {
      name: null,
      bio: null,
      blog: null,
      location: null,
      company: null,
      publicRepos: 0,
      followers: 0,
      following: 0,
      createdAt: null,
    },
    repos: previous?.repos ?? [],
    mergedPRs: previous?.mergedPRs ?? {total: 0, recent: []},
    contributions: previous?.contributions ?? {
      weeks: [],
      days: [],
      totalLastYear: 0,
      currentStreak: 0,
      busiestDay: {date: '', count: 0},
    },
    languages: previous?.languages ?? [],
  };

  const [userRes, reposRes, prsRes, contributionsRes] = await Promise.allSettled([
    getJson(`https://api.github.com/users/${USERNAME}`),
    getJson(`https://api.github.com/users/${USERNAME}/repos?per_page=100&sort=pushed`),
    getJson(
      `https://api.github.com/search/issues?q=${encodeURIComponent(`author:${USERNAME} is:pr is:merged`)}&sort=updated&order=desc&per_page=10`,
    ),
    getText(`https://github.com/users/${USERNAME}/contributions`),
  ]);

  let updated = false;

  if (userRes.status === 'fulfilled') {
    const user = userRes.value;
    data.user = {
      name: user.name ?? null,
      bio: user.bio ?? null,
      blog: user.blog || null,
      location: user.location ?? null,
      company: user.company ?? null,
      publicRepos: user.public_repos ?? 0,
      followers: user.followers ?? 0,
      following: user.following ?? 0,
      createdAt: user.created_at ?? null,
    };
    updated = true;
  } else {
    console.error(`[fetch-github] user: ${userRes.reason}`);
  }

  if (reposRes.status === 'fulfilled') {
    data.repos = (Array.isArray(reposRes.value) ? reposRes.value : []).map((repo) => ({
      name: repo.name,
      description: repo.description ?? null,
      url: repo.html_url,
      homepage: repo.homepage || null,
      language: repo.language ?? null,
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      stars: repo.stargazers_count ?? 0,
      forks: repo.forks_count ?? 0,
      archived: !!repo.archived,
      fork: !!repo.fork,
      createdAt: repo.created_at,
      updatedAt: repo.updated_at,
      pushedAt: repo.pushed_at,
    }));
    data.languages = aggregateLanguages(data.repos);
    updated = true;
  } else {
    console.error(`[fetch-github] repos: ${reposRes.reason}`);
  }

  if (prsRes.status === 'fulfilled' && typeof prsRes.value.total_count === 'number') {
    data.mergedPRs = {
      total: prsRes.value.total_count,
      recent: (prsRes.value.items ?? []).map((item) => ({
        title: item.title,
        url: item.html_url,
        mergedAt: item.closed_at,
      })),
    };
    updated = true;
  } else if (prsRes.status === 'rejected') {
    console.error(`[fetch-github] pull requests: ${prsRes.reason}`);
  }

  if (contributionsRes.status === 'fulfilled') {
    data.contributions = parseContributions(contributionsRes.value);
    updated = true;
  } else {
    console.error(`[fetch-github] contributions: ${contributionsRes.reason}`);
  }

  if (!updated && previous) {
    console.error('[fetch-github] Nothing was fetched. Keeping the existing data file.');
    return;
  }

  fs.mkdirSync(path.dirname(OUT_FILE), {recursive: true});
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`[fetch-github] Wrote ${OUT_FILE} for ${USERNAME}`);
}

await main();
