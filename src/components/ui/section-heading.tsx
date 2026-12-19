import {cn} from '@/lib/utils';

type SectionHeadingProps = {
  title: string;
  subtitle?: string;
  className?: string;
};

export function SectionHeading({title, subtitle, className}: SectionHeadingProps) {
  return (
    <div className={cn('mb-8 md:mb-10', className)}>
      <div className="relative flex flex-wrap items-end justify-between gap-x-6 gap-y-2 pb-4">
        <h2 className="text-3xl font-semibold leading-none tracking-[-0.04em] md:text-4xl">{title}</h2>
        {subtitle && (
          <p className="max-w-[38ch] font-mono text-[11px] leading-relaxed text-white/50 md:text-right">{subtitle}</p>
        )}
        <span aria-hidden className="rule-draw absolute inset-x-0 bottom-0 h-px bg-white/10" />
      </div>
    </div>
  );
}
