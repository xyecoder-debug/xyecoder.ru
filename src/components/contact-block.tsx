'use client';

import {useCallback, useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {useTranslations} from 'next-intl';
import {ArrowUpRight, Check, Copy, Mail, MessageCircle, Send} from 'lucide-react';
import {FaGithub} from 'react-icons/fa';
import {siteConfig} from '@/config/site';
import {MOTION_EASE} from '@/lib/motion';
import {useMotion} from '@/hooks/use-motion';

const rowClass =
  'group relative flex w-full items-center gap-3 rounded-lg border border-hairline bg-surface-1 px-3 py-2.5 text-left transition-[border-color,background-color,box-shadow,transform] duration-300 hover:border-signal/40 hover:bg-signal-soft hover:shadow-[0_10px_30px_-18px_var(--signal)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/40 active:scale-[0.98]';

const iconBoxClass =
  'icon-micro grid h-7 w-7 shrink-0 place-items-center rounded-md border border-hairline bg-surface-2 text-ink-2 transition-colors duration-300 group-hover:-translate-y-0.5 group-hover:rotate-[-4deg] group-hover:border-signal/30 group-hover:text-signal group-active:scale-90';

const labelClass = 'block truncate text-[13px] leading-tight text-ink-1';

const handleClass =
  'mt-0.5 block truncate font-mono text-[10px] tracking-[0.02em] text-ink-3 transition-colors duration-300 group-hover:text-ink-2';

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Clipboard API can be blocked (permissions, insecure context): fall through.
  }
  const area = document.createElement('textarea');
  area.value = value;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  try {
    area.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(area);
  }
}

function RowBody({icon, label, handle, trailing}: {icon: ReactNode; label: string; handle: string; trailing: ReactNode}) {
  return (
    <>
      <span aria-hidden className={iconBoxClass}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className={labelClass}>{label}</span>
        <span className={handleClass}>{handle}</span>
      </span>
      {trailing}
    </>
  );
}

export function ContactBlock({className = ''}: {className?: string}) {
  const t = useTranslations('contacts');
  const headingId = useId();
  const {durationScale} = useMotion();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onCopyEmail = useCallback(async () => {
    const ok = await copyText(siteConfig.email);
    if (!ok) return;
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <div className={`relative ${className}`}>
      <div className="mb-2.5 flex items-center gap-3">
        <h3
          id={headingId}
          className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-3"
        >
          <span aria-hidden className="text-signal/70">
            //
          </span>{' '}
          {t('heading')}
        </h3>
        <span aria-hidden className="h-px flex-1 bg-hairline" />
        <span aria-hidden className="font-mono text-[10px] tabular-nums tracking-[0.12em] text-ink-3">
          04
        </span>
      </div>

      <div role="group" aria-labelledby={headingId} className="grid gap-1.5">
        <a
          href={siteConfig.social.telegramChannel}
          target="_blank"
          rel="noopener noreferrer"
          className={rowClass}
        >
          <RowBody
            icon={<Send size={13} aria-hidden />}
            label={t('channel')}
            handle="@xyecoderaexe"
            trailing={
              <ArrowUpRight
                aria-hidden
                className="h-3.5 w-3.5 shrink-0 text-ink-3 transition-[color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-signal"
              />
            }
          />
        </a>

        <a
          href={siteConfig.social.telegram}
          target="_blank"
          rel="noopener noreferrer"
          className={rowClass}
        >
          <RowBody
            icon={<MessageCircle size={13} aria-hidden />}
            label={t('dm')}
            handle="@xyecoderexe"
            trailing={
              <ArrowUpRight
                aria-hidden
                className="h-3.5 w-3.5 shrink-0 text-ink-3 transition-[color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-signal"
              />
            }
          />
        </a>

        <a
          href={siteConfig.social.github}
          target="_blank"
          rel="noopener noreferrer"
          className={rowClass}
        >
          <RowBody
            icon={<FaGithub size={13} aria-hidden />}
            label={t('github')}
            handle="xyecoder-debug"
            trailing={
              <ArrowUpRight
                aria-hidden
                className="h-3.5 w-3.5 shrink-0 text-ink-3 transition-[color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-signal"
              />
            }
          />
        </a>

        <button type="button" onClick={onCopyEmail} className={rowClass}>
          <RowBody
            icon={<Mail size={13} aria-hidden />}
            label={t('email')}
            handle={siteConfig.email}
            trailing={
              copied ? (
                <Check aria-hidden className="h-3.5 w-3.5 shrink-0 text-signal" />
              ) : (
                <Copy
                  aria-hidden
                  className="h-3.5 w-3.5 shrink-0 text-ink-3 opacity-60 transition-[color,opacity,transform] duration-300 group-hover:scale-110 group-hover:text-signal group-hover:opacity-100"
                />
              )
            }
          />
        </button>
      </div>

      <p aria-live="polite" className="sr-only">
        {copied ? t('copied') : ''}
      </p>

      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full z-20 mb-2 flex justify-center">
        <AnimatePresence>
          {copied && (
            <motion.span
              initial={{opacity: 0, y: 6, scale: 0.94}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: 6, scale: 0.94}}
              transition={{duration: 0.22 * durationScale, ease: MOTION_EASE}}
              className="inline-flex items-center gap-1.5 rounded-full border border-signal/40 bg-[var(--surface-solid)] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-signal shadow-[0_8px_30px_-12px_var(--signal)]"
            >
              <Check className="h-3 w-3" aria-hidden />
              {t('copied')}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
