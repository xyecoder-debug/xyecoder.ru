export const siteConfig = {
  name: 'xyecoder',
  alias: 'xyecoder',
  title: 'Разработчик · C# · Кибербезопасность',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://xyecoder.ru',
  avatar: '/avatar-cat.svg',
  terminal: {
    user: 'xyecoder',
    host: 'dev',
  },
  email: 'xyecoder@gmail.com',
  social: {
    github: 'https://github.com/xyecoder-debug',
    telegram: 'https://t.me/xyecoderexe',
    telegramChannel: 'https://t.me/xyecoderaexe',
  },
  sections: ['about', 'projects', 'openSource', 'path', 'stats'] as const,
} as const;
