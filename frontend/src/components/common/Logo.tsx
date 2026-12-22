import { CalendarCheck2 } from 'lucide-react';
import { cn } from '../../utils/cn';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showTagline?: boolean;
}

export function Logo({ size = 'md', className, showTagline = false }: LogoProps) {
  const iconBox =
    size === 'sm' ? 'h-8 w-8 rounded-xl' : size === 'lg' ? 'h-11 w-11 rounded-2xl' : 'h-9 w-9 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  const titleSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'flex shrink-0 items-center justify-center bg-[#397FC1] text-white shadow-sm shadow-[#397FC1]/30',
          iconBox
        )}
      >
        <CalendarCheck2 className={iconSize} strokeWidth={2.2} />
      </div>
      <div className="leading-tight">
        <div className={cn('font-bold tracking-tight text-[#193451]', titleSize)}>
          Class<span className="text-[#397FC1]">Rescue</span>
        </div>
        {showTagline && (
          <p className="text-[11px] font-medium text-[#71839B]">Smart Timetable Recovery</p>
        )}
      </div>
    </div>
  );
}

