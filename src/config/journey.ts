export type JourneyEntry = {
  key: string;
  icon?: 'terminal' | 'rocket' | 'shield' | 'code' | 'network';
};

export const journeyEntries: JourneyEntry[] = [
  {key: 'systems', icon: 'terminal'},
  {key: 'security', icon: 'shield'},
  {key: 'networks', icon: 'network'},
  {key: 'web', icon: 'code'},
];
