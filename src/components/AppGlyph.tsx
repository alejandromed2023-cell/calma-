import {
  Camera,
  Clapperboard,
  Compass,
  Gamepad2,
  Globe,
  Hash,
  MessageSquare,
  Play,
  Smartphone,
} from 'lucide-react';

export const APP_ICON_OPTIONS = [
  { key: 'instagram', label: 'Instagram' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'youtube', label: 'Video' },
  { key: 'x', label: 'Feed' },
  { key: 'reddit', label: 'Foro' },
  { key: 'game', label: 'Juego' },
  { key: 'chat', label: 'Mensajes' },
  { key: 'web', label: 'Web' },
] as const;

export function AppGlyph({ iconKey, locked = false }: { iconKey: string; locked?: boolean }) {
  const iconClass = 'h-4.5 w-4.5';
  const renderIcon = () => {
    switch (iconKey) {
      case 'instagram':
        return <Camera className={iconClass} strokeWidth={1.7} />;
      case 'tiktok':
        return <Clapperboard className={iconClass} strokeWidth={1.7} />;
      case 'youtube':
        return <Play className={iconClass} strokeWidth={1.7} />;
      case 'x':
        return <Hash className={iconClass} strokeWidth={1.7} />;
      case 'reddit':
        return <Compass className={iconClass} strokeWidth={1.7} />;
      case 'game':
        return <Gamepad2 className={iconClass} strokeWidth={1.7} />;
      case 'chat':
        return <MessageSquare className={iconClass} strokeWidth={1.7} />;
      case 'web':
        return <Globe className={iconClass} strokeWidth={1.7} />;
      default:
        return <Smartphone className={iconClass} strokeWidth={1.7} />;
    }
  };

  return (
    <div
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
        locked
          ? 'border-[#D4A359]/35 bg-[#D4A359]/10 text-[#F0C885]'
          : 'border-white/[0.11] bg-white/[0.05] text-[#DCE6F5]'
      }`}
    >
      {renderIcon()}
    </div>
  );
}
