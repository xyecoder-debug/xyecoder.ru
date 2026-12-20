'use client';

import {useState} from 'react';
import {Send} from 'lucide-react';

// The channel avatar may not exist yet (the sync pipeline writes it), so a
// failed load quietly falls back to the send glyph instead of a broken image.
export function StripAvatar({src}: {src: string | null}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span
        aria-hidden
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-2 text-signal"
      >
        <Send className="h-3.5 w-3.5" />
      </span>
    );
  }

  return (
    <img
      src={src}
      alt=""
      width={36}
      height={36}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="h-9 w-9 shrink-0 rounded-full border border-hairline object-cover"
    />
  );
}
