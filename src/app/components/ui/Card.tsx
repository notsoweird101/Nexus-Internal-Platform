import { forwardRef } from 'react';
import { clsx } from 'clsx';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'outline' | 'glass';
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', ...props }, ref) => {
    const variants = {
      default: 'bg-zinc-900 border border-zinc-800',
      outline: 'border border-zinc-700 bg-transparent',
      glass: 'bg-zinc-900/50 backdrop-blur border border-zinc-800'
    };

    return (
      <div
        ref={ref}
        className={clsx(
          'rounded-xl p-6',
          variants[variant],
          className
        )}
        {...props}
      />
    );
  }
);

Card.displayName = 'Card';