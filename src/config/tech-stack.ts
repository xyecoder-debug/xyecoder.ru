export type TechItem = {
  key: string;
  icon: string;
  url?: string;
};

export const techStack: TechItem[] = [
  {key: 'csharp', icon: 'csharp', url: 'https://learn.microsoft.com/dotnet/csharp/'},
  {key: 'dotnet', icon: 'dotnet', url: 'https://dotnet.microsoft.com/'},
  {key: 'git', icon: 'git', url: 'https://git-scm.com/'},
  {key: 'github', icon: 'github', url: 'https://github.com/'},
  {key: 'windows', icon: 'windows', url: 'https://www.microsoft.com/windows/'},
  {key: 'linux', icon: 'linux', url: 'https://www.linux.org/'},
  {key: 'rider', icon: 'rider', url: 'https://www.jetbrains.com/rider/'},
  {key: 'vscode', icon: 'vscode', url: 'https://code.visualstudio.com/'},
  {key: 'networking', icon: 'networking'},
  {key: 'automation', icon: 'automation'},
];
