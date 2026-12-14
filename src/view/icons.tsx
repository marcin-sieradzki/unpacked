// The design's line icons (home-repo designs/unpacked), all decorative.
const PATHS = {
  mark: 'M7 10.5l7-3.5 7 3.5v7.5l-7 3.5-7-3.5v-7.5zM7 10.5l7 3.5 7-3.5M14 14v7.5',
  search: 'M16 16l4.5 4.5',
  flask: 'M9 3h6M10 3v6.5L4.8 18a2 2 0 001.7 3h11a2 2 0 001.7-3L14 9.5V3M7.5 15h9',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  sun: 'M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 100 8 4 4 0 000-8z',
  moon: 'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z',
  coins:
    'M12 3c-4.4 0-8 1.3-8 3s3.6 3 8 3 8-1.3 8-3-3.6-3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  shield: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zM9 12l2 2 4-4',
  clock: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z',
  lock: 'M7 11V8a5 5 0 0110 0v3M5 11h14v10H5z',
  chevron: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  refresh: 'M20 12a8 8 0 11-2.34-5.66M20 4v5h-5',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  /** Three quarters of a ring: turned with `animate-spin` while something is under way. */
  busy: 'M12 3a9 9 0 109 9',
  alert:
    'M12 8v5M12 16.5v.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
} as const

export type IconName = keyof typeof PATHS

export function Icon({
  name,
  size = 18,
  strokeWidth = 2,
  className,
}: {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={name === 'mark' ? '0 0 28 28' : '0 0 24 24'}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {name === 'search' && <circle cx="11" cy="11" r="6.5" />}
      <path d={PATHS[name]} />
    </svg>
  )
}
