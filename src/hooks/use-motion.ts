'use client';

import {useMemo, useSyncExternalStore} from 'react';
import {
  getMotionSnapshot,
  getServerMotionSnapshot,
  parseMotionSnapshot,
  subscribeMotion,
  type MotionLevel,
  type MotionMode,
  type MotionSettings,
} from '@/lib/motion';

export function useMotion(): MotionSettings {
  const snapshot = useSyncExternalStore(subscribeMotion, getMotionSnapshot, getServerMotionSnapshot);
  return useMemo(() => parseMotionSnapshot(snapshot), [snapshot]);
}

export function useMotionMode(): MotionMode {
  return useMotion().mode;
}

export function useMotionLevel(): MotionLevel {
  return useMotion().level;
}
