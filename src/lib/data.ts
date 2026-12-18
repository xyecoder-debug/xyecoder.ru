import {githubData} from '@/data/github';

export type Project = {
  title: string;
  description: string | null;
  url: string;
  homepage: string | null;
  language: string | null;
  tech: string[];
  date: string;
  stars: number;
  forks: number;
  fork: boolean;
  archived: boolean;
};

export const githubUsername: string = githubData.username;
export const githubProfileUrl: string = githubData.profileUrl;
export const githubUser = githubData.user;

export const projects: Project[] = githubData.repos.map((repo) => ({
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
}));
