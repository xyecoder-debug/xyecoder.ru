import {cn} from '@/lib/utils';

type SectionHeadingProps = {
  title: string;
  subtitle?: string;
  className?: string;
};

export function SectionHeading({title, subtitle, className}: SectionHeadingProps) {
  return (
    <div className={cn('mb-10 md:mb-14', className)}>
      <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-3 pb-5">
        <h2 className="display text-[clamp(1.9rem,3.6vw,3rem)]">{title}</h2>
        {subtitle && (
          <p className="max-w-[42ch] font-mono text-[10px] uppercase leading-[1.7] tracking-[0.16em] text-ink-2 md:text-right">
            {subtitle}
          </p>
        )}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-hairline" />
        <span
          aria-hidden
          className="rule-draw absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-signal/60 via-hairline-strong to-transparent"
        />
      </div>
    </div>
  );
}
