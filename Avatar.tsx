import React from 'react';
import { getInitials, getPastelAvatar } from '../utils/bengali';

interface AvatarProps {
  name: string;
  variant?: 'pastel' | 'solid';
  size?: 'sm' | 'md' | 'lg';
}

export const Avatar: React.FC<AvatarProps> = ({ name, variant = 'pastel', size = 'md' }) => {
  const initials = getInitials(name);
  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9 text-[13px]'
      : size === 'lg'
      ? 'w-11 h-11 text-[15px]'
      : 'w-11 h-11 text-[15px]';

  if (variant === 'solid') {
    return (
      <div
        className={`${sizeClass} rounded-full bg-[#0E5A95] text-white font-semibold flex items-center justify-center shrink-0 select-none tracking-tight`}
        aria-hidden="true"
      >
        {initials}
      </div>
    );
  }

  const palette = getPastelAvatar(name);
  return (
    <div
      className={`${sizeClass} rounded-full font-medium flex items-center justify-center shrink-0 select-none`}
      style={{ backgroundColor: palette.bg, color: palette.text }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
};
