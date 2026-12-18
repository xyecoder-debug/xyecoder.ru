export const siteConfig = {
  name: 'Николай',
  alias: 'xyecoder',
  title: 'Разработчик · C# · Кибербезопасность',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://xyecoder.ru',
  avatar: '/avatar.svg',
  terminal: {
    user: 'xyecoder',
    host: 'dev',
  },
  social: {
    github: 'https://github.com/xyecoder-debug',
  },
  sections: ['about', 'projects', 'openSource', 'path', 'stats'] as const,
} as const;
