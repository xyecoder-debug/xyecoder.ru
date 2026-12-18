import {cn} from '@/lib/utils';

type SectionHeadingProps = {
  title: string;
  subtitle?: string;
  index?: string;
  className?: string;
};

export function SectionHeading({title, subtitle, index, className}: SectionHeadingProps) {
  return (
    <div className={cn('mb-10 md:mb-12', className)}>
      <div className="flex items-end justify-between gap-6 border-b border-white/10 pb-5">
        <div className="flex min-w-0 items-baseline gap-3 md:gap-5">
          {index && <span className="shrink-0 font-mono text-[11px] tracking-[0.2em] text-brand-400">{index}</span>}
          <h2 className="truncate text-3xl font-semibold leading-none tracking-[-0.04em] md:text-5xl">{title}</h2>
        </div>
        {subtitle && (
          <p className="hidden max-w-[26ch] text-right font-mono text-[10px] uppercase leading-relaxed tracking-[0.2em] text-white/45 md:block">
            {subtitle}
          </p>
        )}
      </div>
      {subtitle && (
        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-white/45 md:hidden">{subtitle}</p>
      )}
    </div>
  );
}
