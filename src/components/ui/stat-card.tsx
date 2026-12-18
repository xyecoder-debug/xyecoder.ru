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
          'h-full flex flex-col p-5 md:p-6',
          className
        )}
      >
        {children}
      </div>
    );
  }
);
