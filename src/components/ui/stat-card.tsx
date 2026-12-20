import {forwardRef, type ReactNode} from 'react';
import {cn} from '@/lib/utils';

type StatCardProps = {
  children: ReactNode;
  className?: string;
};

export const StatCard = forwardRef<HTMLDivElement, StatCardProps>(
  function StatCard({children, className}, ref) {
    return (
      <div
        ref={ref}
        data-spotlight
        className={cn(
          'group/stat relative flex h-full flex-col overflow-visible rounded-2xl border border-hairline bg-[var(--surface-solid)] p-5 transition-colors duration-300 hover:border-hairline-strong md:p-6',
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
