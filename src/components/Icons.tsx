import { ReactNode } from "react";

// One small icon set: 16px grid, 1.5px strokes, current color.
const icon = (children: ReactNode) =>
  function Icon({ size = 16 }: { size?: number }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        {children}
      </svg>
    );
  };

export const SearchIcon = icon(<><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></>);
export const SunIcon = icon(<><circle cx="8" cy="8" r="2.75" /><path d="M8 1.5v1M8 13.5v1M1.5 8h1M13.5 8h1M3.4 3.4l.7.7M11.9 11.9l.7.7M3.4 12.6l.7-.7M11.9 4.1l.7-.7" /></>);
export const MoonIcon = icon(<path d="M13.5 9.6A5.75 5.75 0 1 1 6.4 2.5a4.6 4.6 0 0 0 7.1 7.1Z" />);
export const HomeIcon = icon(<path d="M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4Z" />);
export const ArrowIcon = icon(<path d="M3 8h10M9 4l4 4-4 4" />);
export const ExternalIcon = icon(<path d="M6 3.5H3.5v9h9V10M9 3.5h3.5V7M12.5 3.5 7.5 8.5" />);
export const DownloadIcon = icon(<path d="M8 2.5v7.5M4.75 7 8 10.25 11.25 7M3 13.5h10" />);
export const CopyIcon = icon(<><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" /></>);
export const CheckIcon = icon(<path d="m3 8.5 3.25 3.25L13 4.75" />);
export const CloseIcon = icon(<path d="m4 4 8 8M12 4l-8 8" />);
export const ChevronLeft = icon(<path d="M10 3.5 5.5 8l4.5 4.5" />);
export const ChevronRight = icon(<path d="M6 3.5 10.5 8 6 12.5" />);
export const ChevronDown = icon(<path d="M3.5 6 8 10.5 12.5 6" />);
export const CalendarIcon = icon(<><rect x="2.5" y="3.5" width="11" height="10" rx="1.5" /><path d="M2.5 6.75h11M5.5 2v2.5M10.5 2v2.5" /></>);
export const ClockIcon = icon(<><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3.25l2 1.25" /></>);
export const FlagIcon = icon(<path d="M4 14V2.5h7.5L10 5.25 11.5 8H4" />);
export const MinusIcon = icon(<path d="M3.5 8h9" />);
