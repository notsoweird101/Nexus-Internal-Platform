
import { forwardRef } from 'react';
import { clsx } from 'clsx';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info';
  size?: 'sm' | 'md';
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'md', ...props }, ref) => {
    const variants = {
      default: 'bg-zinc-700 text-zinc-300 border-zinc-600',
      success: 'bg-green-600/20 text-green-400 border-green-500/30',
      warning: 'bg-yellow-600/20 text-yellow-400 border-yellow-500/30',
      error: 'bg-red-600/20 text-red-400 border-red-500/30',
      info: 'bg-blue-600/20 text-blue-400 border-blue-500/30'
    };

    const sizes = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-3 py-1 text-sm'
    };

    return (
      <span
        ref={ref}
        className={clsx(
          'inline-flex items-center font-medium rounded-full border',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);

Badge.displayName = 'Badge';