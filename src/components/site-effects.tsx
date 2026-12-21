'use client';

import {useEffect} from 'react';
import {fxBus} from '@/components/fx';

/**
 * Global FX controls: the terminal and the command palette talk to the canvas
 * engine through `xyecoder:fx`, so nothing else has to know about the engine.
 */
export function SiteEffects() {
  useEffect(() => {
    function onFx(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      if (detail === 'pause') fxBus.setEnabled(false);
      else if (detail === 'resume') fxBus.setEnabled(true);
      else if (detail === 'pulse') fxBus.pulse();
    }

    window.addEventListener('xyecoder:fx', onFx);
    return () => window.removeEventListener('xyecoder:fx', onFx);
  }, []);

  return null;
}
