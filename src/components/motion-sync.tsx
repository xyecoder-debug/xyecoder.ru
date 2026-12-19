'use client';

import {useLayoutEffect} from 'react';
import {applyMotionToDocument, getMotionSnapshot, parseMotionSnapshot} from '@/lib/motion';
import {useMotion} from '@/hooks/use-motion';

// The inline script sets the attributes before first paint; this re-applies the
// live client value after hydration and after React's development remount.
export function MotionSync() {
  const settings = useMotion();

  useLayoutEffect(() => {
    applyMotionToDocument(parseMotionSnapshot(getMotionSnapshot()));
  }, [settings]);

  return null;
}
