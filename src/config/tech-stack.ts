export type TechItem = {
  key: string;
  icon: string;
  url?: string;
};

export const techStack: TechItem[] = [
  {key: 'csharp', icon: 'csharp', url: 'https://learn.microsoft.com/dotnet/csharp/'},
  {key: 'cpp', icon: 'cpp', url: 'https://isocpp.org/'},
  {key: 'dotnet', icon: 'dotnet', url: 'https://dotnet.microsoft.com/'},
  {key: 'windows', icon: 'windows', url: 'https://www.microsoft.com/windows/'},
  {key: 'linux', icon: 'linux', url: 'https://www.linux.org/'},
  {key: 'git', icon: 'git', url: 'https://git-scm.com/'},
  {key: 'github', icon: 'github', url: 'https://github.com/'},
  {key: 'powershell', icon: 'powershell', url: 'https://learn.microsoft.com/powershell/'},
  {key: 'networking', icon: 'networking'},
  {key: 'web', icon: 'web', url: 'https://developer.mozilla.org/'},
];
