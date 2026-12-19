'use client';

import {useMotion} from '@/hooks/use-motion';

// Deprecated wrapper kept for compatibility: new code uses useMotion() directly.
export function useHydratedReducedMotion() {
  return useMotion().reduced;
}
