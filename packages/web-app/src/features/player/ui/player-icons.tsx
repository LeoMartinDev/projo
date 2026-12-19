import type { ReactNode } from 'react'

// One icon family for the player chrome (§10.7): stroke 1.75, a 24-unit box
// drawn at 20px (the check at 18px, the chevrons at 16px), never filled except
// for the play and pause glyphs.

type IconProps = { size?: number; stroke?: number }

const svg = (size: number, stroke: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: stroke,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
})

const MenuIcon = ({ size = 20, stroke = 1.75, children }: IconProps & { children: ReactNode }) => (
  <svg {...svg(size, stroke)}>{children}</svg>
)

export const ExitArrowIcon = ({ size = 20, stroke = 1.75 }: IconProps) => (
  <MenuIcon size={size} stroke={stroke}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </MenuIcon>
)

export const PlayIcon = ({ size = 20 }: IconProps) => (
  <svg {...svg(size, 1.75)}>
    <path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none" />
  </svg>
)

export const PauseIcon = ({ size = 20 }: IconProps) => (
  <svg {...svg(size, 1.75)}>
    <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
    <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
  </svg>
)

export const Rewind10Icon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
    <text
      x="12"
      y="15.5"
      fontSize="7.5"
      fontWeight="700"
      textAnchor="middle"
      fill="currentColor"
      stroke="none"
      fontFamily="system-ui, sans-serif"
    >
      10
    </text>
  </MenuIcon>
)

export const Forward10Icon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <path d="M21 12a9 9 0 1 1-3-6.7" />
    <path d="M21 4v5h-5" />
    <text
      x="12"
      y="15.5"
      fontSize="7.5"
      fontWeight="700"
      textAnchor="middle"
      fill="currentColor"
      stroke="none"
      fontFamily="system-ui, sans-serif"
    >
      10
    </text>
  </MenuIcon>
)

export const VolumeIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <path d="M11 5L6 9H3v6h3l5 4V5z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    <path d="M18.5 5.5a9 9 0 0 1 0 13" />
  </MenuIcon>
)

export const MutedIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <path d="M11 5L6 9H3v6h3l5 4V5z" />
    <path d="M16 9.5l5 5M21 9.5l-5 5" />
  </MenuIcon>
)

export const NextEpisodeIcon = ({ size = 20 }: IconProps) => (
  <svg {...svg(size, 1.75)}>
    <path d="M6 5l10 7-10 7z" fill="currentColor" stroke="none" />
    <rect x="17" y="5" width="2.5" height="14" rx="1" fill="currentColor" stroke="none" />
  </svg>
)

export const EpisodesIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <path d="M4 6h16M4 12h16M4 18h10" />
  </MenuIcon>
)

export const SubtitlesIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M7 12h3M13 12h4M7 15h6M15 15h2" />
  </MenuIcon>
)

export const SettingsIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </MenuIcon>
)

export const ChaptersIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <path d="M9 6.5h11M9 12h11M9 17.5h11" />
    <path d="M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" strokeWidth={2.4} />
  </MenuIcon>
)

export const CornersIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
  </MenuIcon>
)

export const CornersInIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <path d="M9 3v4a2 2 0 0 1-2 2H3M15 3v4a2 2 0 0 0 2 2h4M3 15h4a2 2 0 0 1 2 2v4M21 15h-4a2 2 0 0 0-2 2v4" />
  </MenuIcon>
)

export const CheckIcon = ({ size = 18, stroke = 2 }: IconProps) => (
  <svg {...svg(size, stroke)}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

export const ChevronRightIcon = ({ size = 16, stroke = 1.75 }: IconProps) => (
  <svg {...svg(size, stroke)}>
    <path d="M9.5 6l6 6-6 6" />
  </svg>
)

export const ChevronLeftIcon = ({ size = 20, stroke = 1.75 }: IconProps) => (
  <svg {...svg(size, stroke)}>
    <path d="M14.5 6l-6 6 6 6" />
  </svg>
)

export const CloseIcon = ({ size = 18, stroke = 1.75 }: IconProps) => (
  <svg {...svg(size, stroke)}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

export const MinusIcon = ({ size = 16, stroke = 2 }: IconProps) => (
  <svg {...svg(size, stroke)}>
    <path d="M6 12h12" />
  </svg>
)

export const PlusIcon = ({ size = 16, stroke = 2 }: IconProps) => (
  <svg {...svg(size, stroke)}>
    <path d="M12 6v12M6 12h12" />
  </svg>
)

export const ResetIcon = ({ size = 16, stroke = 2 }: IconProps) => (
  <svg {...svg(size, stroke)}>
    <path d="M4 12a8 8 0 1 0 2.4-5.7" />
    <path d="M4 4.5V9h4.5" />
  </svg>
)

export const PictureInPictureIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <rect x="12" y="11.5" width="6.5" height="5" rx="1.2" />
  </MenuIcon>
)

export const AirPlayIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <path d="M6 17H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-1" />
    <path d="M12 15l5 6H7z" />
  </MenuIcon>
)

export const ChannelStepIcon = ({
  size = 20,
  direction,
}: IconProps & { direction: 'previous' | 'next' }) => (
  <MenuIcon size={size}>
    <g transform={direction === 'previous' ? 'matrix(-1 0 0 1 24 0)' : undefined}>
      <path d="M6 5l10 7-10 7z" fill="currentColor" stroke="none" />
      <rect x="17" y="5" width="2.5" height="14" rx="1" fill="currentColor" stroke="none" />
    </g>
  </MenuIcon>
)

export const ChannelListIcon = ({ size = 20 }: IconProps) => (
  <MenuIcon size={size}>
    <rect x="3" y="4.5" width="6" height="4.5" rx="1" />
    <rect x="3" y="15" width="6" height="4.5" rx="1" />
    <path d="M12.5 6.75H21M12.5 17.25H21M3 12h18" />
  </MenuIcon>
)

export const SeekArrowsIcon = ({
  size = 22,
  direction,
}: IconProps & { direction: 'back' | 'forward' }) => (
  <svg {...svg(size, 1.5)} fill="currentColor">
    <path
      d={
        direction === 'back'
          ? 'M11.5 6.5 4 12l7.5 5.5zM20 6.5 12.5 12l7.5 5.5z'
          : 'M12.5 6.5 20 12l-7.5 5.5zM4 6.5l7.5 5.5L4 17.5z'
      }
    />
  </svg>
)
