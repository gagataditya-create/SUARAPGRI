import React from 'react';

interface UserAvatarProps {
  name: string;
  photoUrl?: string;
  isAnonymous?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function UserAvatar({
  name,
  photoUrl,
  isAnonymous = false,
  className = '',
  size = 'md'
}: UserAvatarProps) {
  // Check if it is a real photo (not dicebear cartoon)
  const isRealPhoto =
    photoUrl &&
    photoUrl.trim() !== '' &&
    !photoUrl.includes('dicebear.com') &&
    !photoUrl.includes('api.dicebear.com');

  // Determine size classes
  const sizeClasses = {
    sm: 'w-6 h-6 text-[10px] rounded-lg',
    md: 'w-8 h-8 text-xs rounded-xl',
    lg: 'w-10 h-10 text-sm rounded-2xl'
  };

  if (isRealPhoto) {
    return (
      <img
        src={photoUrl}
        alt={isAnonymous ? 'Anonim' : name}
        className={`${sizeClasses[size]} object-cover border border-slate-200 bg-[#F4F6F4] flex-shrink-0 ${className}`}
        referrerPolicy="no-referrer"
        onError={(e) => {
          // If image fails to load, fallback to initial circle
          (e.currentTarget as HTMLImageElement).style.display = 'none';
          const sibling = e.currentTarget.nextElementSibling;
          if (sibling) {
            (sibling as HTMLElement).style.display = 'flex';
          }
        }}
      />
    );
  }

  // Generate a stable color based on name
  const colors = [
    { bg: 'bg-[#1565C0]', text: 'text-white' }, // Blue
    { bg: 'bg-[#2E7D32]', text: 'text-white' }, // Green
    { bg: 'bg-[#C62828]', text: 'text-white' }, // Red
    { bg: 'bg-[#E65100]', text: 'text-white' }, // Orange
    { bg: 'bg-[#6A1B9A]', text: 'text-white' }, // Purple
    { bg: 'bg-[#37474F]', text: 'text-white' }, // Slate Blue/Gray
    { bg: 'bg-[#00838F]', text: 'text-white' }, // Teal
    { bg: 'bg-[#F9A825]', text: 'text-slate-900' }, // Yellow
    { bg: 'bg-[#1A237E]', text: 'text-white' }  // Indigo
  ];

  // Hash name
  let hash = 0;
  const targetName = isAnonymous ? 'Anonim' : name || 'Warga';
  for (let i = 0; i < targetName.length; i++) {
    hash = targetName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const colorIndex = Math.abs(hash) % colors.length;
  const color = isAnonymous
    ? { bg: 'bg-[#455A64]', text: 'text-white' } // Anonymous slate gray
    : colors[colorIndex];

  // Get initials
  const getInitials = (str: string) => {
    if (isAnonymous) return '?';
    const parts = str.trim().split(/\s+/);
    if (parts.length >= 2) {
      // Avoid academic titles like S.Pd, M.Pd, Dra, Drs in initials if possible
      const cleanParts = parts.filter(p => !/^(s\.pd|m\.pd|dra|drs|h\.|hj\.|spd|mpd|dr)\.?$/i.test(p));
      const activeParts = cleanParts.length > 0 ? cleanParts : parts;
      return (activeParts[0].charAt(0) + (activeParts[1] ? activeParts[1].charAt(0) : '')).toUpperCase();
    }
    return str.substring(0, 2).toUpperCase();
  };

  const initials = getInitials(targetName);

  return (
    <div
      className={`${sizeClasses[size]} ${color.bg} ${color.text} font-bold flex items-center justify-center border border-white/10 shadow-sm flex-shrink-0 ${className}`}
      title={targetName}
    >
      {initials}
    </div>
  );
}
