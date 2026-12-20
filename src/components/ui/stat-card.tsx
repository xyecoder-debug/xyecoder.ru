import {forwardRef, type ReactNode} from 'react';
import {cn} from '@/lib/utils';

type StatCardProps = {
  children: ReactNode;
  className?: string;
  /** Tighter padding for short cards that share a row with taller ones. */
  compact?: boolean;
};

export const StatCard = forwardRef<HTMLDivElement, StatCardProps>(
  function StatCard({children, className, compact = false}, ref) {
    return (
      <div
        ref={ref}
        data-spotlight
        className={cn(
          'group/stat card-lift relative flex h-full flex-col overflow-visible rounded-2xl border border-hairline bg-[var(--surface-solid)] hover:border-hairline-strong focus-within:border-signal/40',
          compact ? 'p-4 md:p-5' : 'p-5 md:p-6',
          className
        )}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-hairline-strong to-transparent"
        />
        {children}
      </div>
    );
  }
);
