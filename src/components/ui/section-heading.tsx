import {cn} from '@/lib/utils';
import {TextReveal} from '@/components/ui/text-reveal';

type SectionHeadingProps = {
  title: string;
  subtitle?: string;
  className?: string;
};

export function SectionHeading({title, subtitle, className}: SectionHeadingProps) {
  return (
    <div className={cn('mb-8 md:mb-10', className)}>
      <div className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-4">
        <TextReveal as="h2" text={title} className="display text-[clamp(1.9rem,3.6vw,3rem)]" />
        {subtitle && (
          <TextReveal
            as="p"
            text={subtitle}
            index={2}
            className="max-w-[42ch] font-mono text-[10px] uppercase leading-[1.7] tracking-[0.16em] text-ink-2 md:text-right"
          />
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
