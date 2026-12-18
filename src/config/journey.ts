export type JourneyEntry = {
  key: string;
  title: string;
  url?: string;
  icon?: 'terminal' | 'rocket' | 'shield' | 'code';
};

export const journeyEntries: JourneyEntry[] = [
  {
    key: 'path0',
    title: 'xyecoder',
    icon: 'terminal',
  },
];
