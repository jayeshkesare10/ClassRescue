import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#397FC1]/35 disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#397FC1] text-white hover:bg-[#2E6DA8] shadow-sm shadow-[#397FC1]/20 active:scale-[0.99]',
    secondary: 'bg-[#EAF3FF] text-[#193451] hover:bg-[#CFE4FF] border border-[#CFE4FF]',
    outline: 'bg-white text-[#193451] hover:bg-[#F4F8FF] border border-[#CFE4FF]',
    ghost: 'bg-transparent text-[#71839B] hover:bg-[#EAF3FF] hover:text-[#193451]',
    danger: 'bg-[#FFE4E4] text-[#991B1B] hover:bg-[#fdd1d1] border border-[#f5c2c2]',
    success: 'bg-[#DDF5E8] text-[#166534] hover:bg-[#c8eed9] border border-[#b4e4ca]',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3 text-sm sm:text-base',
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'neutral' | 'blue' | 'success' | 'warning' | 'error';
  className?: string;
}

export function Badge({ children, variant = 'neutral', className }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    neutral: 'bg-[#F4F8FF] text-[#71839B] border border-[#CFE4FF]/80',
    blue: 'bg-[#EAF3FF] text-[#397FC1] border border-[#CFE4FF]',
    success: 'bg-[#DDF5E8] text-[#166534] border border-[#b9e7ce]',
    warning: 'bg-[#FFF0D6] text-[#92400E] border border-[#f5dcb0]',
    error: 'bg-[#FFE4E4] text-[#991B1B] border border-[#f5c2c2]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-[#EAF3FF]', className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CFE4FF] bg-[#F4F8FF]/60 px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#397FC1]">
        {icon}
      </div>
      <h3 className="text-base font-bold text-[#193451]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#71839B]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
