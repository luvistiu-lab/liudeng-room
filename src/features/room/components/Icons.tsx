import type { ReactNode } from 'react';

export interface IconProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

function Svg({ children, size = 18, className, strokeWidth = 1.6 }: IconProps & { children: ReactNode }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function SunIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="3.7" />
      <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M18.6 5.4l-1.5 1.5M6.9 17.1l-1.5 1.5" />
    </Svg>
  );
}

export function RainIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M7.2 15.2h9.6a4 4 0 0 0 .5-7.97A5.8 5.8 0 0 0 6.2 8.8a3.3 3.3 0 0 0 1 6.4Z" />
      <path d="M8.5 18.2l-.7 2.1M12.5 18.2l-.7 2.1M16.5 18.2l-.7 2.1" />
    </Svg>
  );
}

export function MoonIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M20.3 14.6A8.4 8.4 0 0 1 9.4 3.7a8.4 8.4 0 1 0 10.9 10.9Z" />
    </Svg>
  );
}

export function HelpIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.2a2.6 2.6 0 1 1 3.9 2.3c-.9.5-1.4 1-1.4 2" />
      <circle cx="12" cy="17" r=".7" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function LockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.6" />
      <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7M12 14.4v2.4" />
    </Svg>
  );
}

export function UnlockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.6" />
      <path d="M8 10.5V7.8a4 4 0 0 1 7.5-1.9M12 14.4v2.4" />
    </Svg>
  );
}

export function CloseIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  );
}

export function ArrowLeftIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Svg>
  );
}

export function ArrowRightIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Svg>
  );
}

export function PlusIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

export function TrashIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.5 7h15M9.5 7V4.8h5V7M6.8 7l.9 12.2h8.6L17.2 7M10 11v5M14 11v5" />
    </Svg>
  );
}

export function EditIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.5 19.5l4.6-1L19 8.6l-3.6-3.6L5.5 14.9l-1 4.6ZM13.8 6.6l3.6 3.6" />
    </Svg>
  );
}

export function CheckIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5 12.5l4.6 4.5L19 6.8" />
    </Svg>
  );
}

export function SoundIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4 10v4M8 6.8v10.4M12 4v16M16 8.2v7.6M20 10.5v3" />
    </Svg>
  );
}

export function PlayIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M8.2 5.2l10.2 6.8-10.2 6.8V5.2Z" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function PauseIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M8.2 5.5v13M15.8 5.5v13" strokeWidth={2.6} />
    </Svg>
  );
}

export function ResetIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4.8 11.2A7.4 7.4 0 1 1 7 17" />
      <path d="M4.4 6.5v5h5" />
    </Svg>
  );
}

export function TimerIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="13.2" r="7.6" />
      <path d="M12 9v4.4l2.8 1.7M9.2 2.8h5.6M12 2.8v2.7" />
    </Svg>
  );
}

export function DrawerIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4 8.5h16v9.2a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 17.7V8.5Z" />
      <path d="M4 8.5l1.8-3.8h12.4L20 8.5M9.2 13h5.6" />
    </Svg>
  );
}

export function PenIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5 19l1-4.3L17.6 3.1a1.4 1.4 0 0 1 2 0l1.3 1.3a1.4 1.4 0 0 1 0 2L9.3 18 5 19Z" />
      <path d="M15.3 5.4l3.3 3.3M6 14.7l3.3 3.3" />
    </Svg>
  );
}

export function CapsuleIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="4" y="9" width="16" height="11" rx="2.8" />
      <path d="M4 13.2h16M12 6.5v2.5M7.5 6.5l1.1 2.5M16.5 6.5l-1.1 2.5" />
      <circle cx="12" cy="16.7" r="1.1" fill="currentColor" stroke="none" />
    </Svg>
  );
}

export function ShelfIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M5 3.8v16.4M19 3.8v16.4M5 8.4h14M5 13.4h14M5 18.6h14M8 8.4V5.6h2.2v2.8M13.4 8.4V6.2H16v2.2M8 13.4V9.8h2.4v3.6M15.2 13.4v-2.2H17v2.2" />
    </Svg>
  );
}

export function DownloadIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 4v11M7.5 10.8l4.5 4.5 4.5-4.5M5 19.5h14" />
    </Svg>
  );
}

export function UploadIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 16V5M7.5 9.2 12 4.7l4.5 4.5M5 19.5h14" />
    </Svg>
  );
}

export function ImageIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="3.5" y="5" width="17" height="14" rx="2.4" />
      <circle cx="8.6" cy="9.6" r="1.4" />
      <path d="M4.2 16.6l4.5-4.2 3.4 3.1 2.7-2.3 5 4.4" />
    </Svg>
  );
}

export function PlantIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 21V10M12 13c-3.3 0-5.6-2.2-5.8-5.8 3.3-.2 5.7 2.2 5.8 5.8ZM12 9.5c.2-3.5 2.4-5.7 5.7-5.7.1 3.4-2.2 5.7-5.7 5.7ZM8.3 21h7.4l-1 2H9.3l-1-2Z" />
    </Svg>
  );
}

export function LampIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M8.2 8.6 12 3.5l3.8 5.1-2.2 4.6h-3.2L8.2 8.6ZM12 13.2V20M8 20.5h8" />
      <path d="M5 11.8 2.8 10.6M19 11.8l2.2-1.2M6 16.5H3.7M18 16.5h2.3" />
    </Svg>
  );
}

export function ShieldIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 3.2 5 6v5.6c0 4.4 2.9 7.6 7 9.2 4.1-1.6 7-4.8 7-9.2V6l-7-2.8Z" />
      <path d="M9 12l2.2 2.2L15.4 10" />
    </Svg>
  );
}

export function KeyIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="8" cy="15.5" r="4" />
      <path d="M11 12.5 20 3.5M16.3 7.2l2.7 2.7M13.8 9.7l2.1 2.1" />
    </Svg>
  );
}

export function SparkIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M12 3.2c.5 4.9 3.6 8 8.8 8.8-5.2.8-8.3 3.9-8.8 8.8-.5-4.9-3.6-8-8.8-8.8 5.2-.8 8.3-3.9 8.8-8.8Z" />
    </Svg>
  );
}

export function CompassIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z" />
    </Svg>
  );
}

export function LeaveIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M10 4.5H6.2A1.7 1.7 0 0 0 4.5 6.2v11.6A1.7 1.7 0 0 0 6.2 19.5H10M14.5 8l4 4-4 4M18.5 12H9.2" />
    </Svg>
  );
}
