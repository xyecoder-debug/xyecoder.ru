import {githubData} from '@/data/github';

export type Project = {
  title: string;
  description: string | null;
  descriptionKey?: 'tgratDescription' | 'siteDescription';
  url: string | null;
  homepage: string | null;
  language: string | null;
  tech: string[];
  date: string;
  stars: number;
  forks: number;
  fork: boolean;
  archived: boolean;
  github?: boolean;
  // Captured screenshot of the real interface (public/projects/*), used as the
  // project cover. Only set when the asset genuinely exists.
  preview?: string;
};

export const githubUsername: string = githubData.username;
export const githubProfileUrl: string = githubData.profileUrl;
export const githubUser = githubData.user;

// Single canonical public-repository count: the repositories list when it is
// available (it excludes forks), otherwise the profile counter from the API.
export const publicRepoCount: number =
  githubData.repos.length > 0
    ? githubData.repos.filter((repo) => !repo.fork).length
    : githubData.user.publicRepos;

// Projects that are not (or not only) represented by a GitHub repository.
// Descriptions live in messages/*.json as `projects.<descriptionKey>`.
const manualProjects: Project[] = [
  {
    title: 'TGRAT',
    description: null,
    descriptionKey: 'tgratDescription',
    url: null,
    homepage: null,
    language: 'C#',
    tech: ['C#', 'Windows'],
    date: '',
    stars: 0,
    forks: 0,
    fork: false,
    archived: false,
  },
  {
    title: 'xyecoder.ru',
    description: null,
    descriptionKey: 'siteDescription',
    url: 'https://xyecoder.ru',
    homepage: 'https://xyecoder.ru',
    language: 'TypeScript',
    tech: ['Next.js', 'TypeScript', 'Tailwind CSS'],
    date: '',
    stars: 0,
    forks: 0,
    fork: false,
    archived: false,
    preview: '/projects/xyecoder-preview.webp',
  },
];

const manualTitles = new Set(manualProjects.map((project) => project.title.toLowerCase()));

export const projects: Project[] = [
  ...manualProjects,
  ...githubData.repos
    .filter((repo) => !manualTitles.has(repo.name.toLowerCase()))
    .map((repo) => ({
      title: repo.name,
      description: repo.description,
      url: repo.url,
      homepage: repo.homepage,
      language: repo.language,
      tech: [...new Set([repo.language, ...repo.topics].filter((v): v is string => Boolean(v)))],
      date: repo.pushedAt ? repo.pushedAt.slice(0, 7) : repo.updatedAt.slice(0, 7),
      stars: repo.stars,
      forks: repo.forks,
      fork: repo.fork,
      archived: repo.archived,
      github: true,
    })),
];
