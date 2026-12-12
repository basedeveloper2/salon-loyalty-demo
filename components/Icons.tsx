import type { SVGProps } from "react";

export function BarberEmblem(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 80 86" fill="none" aria-hidden="true" {...props}>
      {/* Crown */}
      <path
        d="M23 26L20 12L31 19L40 8L49 19L60 12L57 26H23Z"
        fill="currentColor"
      />
      <circle cx="20" cy="10" r="2.2" fill="currentColor" />
      <circle cx="40" cy="6" r="2.4" fill="currentColor" />
      <circle cx="60" cy="10" r="2.2" fill="currentColor" />
      <rect x="23" y="27" width="34" height="4" rx="2" fill="currentColor" />
      {/* Pole body */}
      <rect x="26" y="33" width="28" height="40" rx="5" fill="#fff" stroke="currentColor" strokeWidth="3" />
      <path d="M27 42L44 33H53L27 49V42Z" fill="currentColor" />
      <path d="M27 56L53 40V48L27 64V56Z" fill="currentColor" />
      <path d="M27 70L53 54V62L36 73H27V70Z" fill="currentColor" />
      {/* Pole base */}
      <rect x="23" y="73" width="34" height="5" rx="2.5" fill="currentColor" />
      <path d="M32 78H48L44 83H36L32 78Z" fill="currentColor" />
    </svg>
  );
}

export function ScissorsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <circle cx="6.5" cy="17.5" r="3" />
      <circle cx="17.5" cy="17.5" r="3" />
      <path d="M8.6 15.4L18 4" />
      <path d="M15.4 15.4L6 4" />
    </svg>
  );
}

export function GiftCrownIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" {...props}>
      {/* Mini crown */}
      <path d="M9 8.5L8 4.5L11.5 6.5L14 3.5L16.5 6.5L20 4.5L19 8.5H9Z" fill="currentColor" />
      {/* Gift box lid & base */}
      <rect x="5" y="10" width="18" height="4" rx="1.2" fill="currentColor" />
      <rect x="6.5" y="15" width="15" height="9" rx="1.5" fill="currentColor" />
      <rect x="13" y="10" width="2" height="14" fill="#111a2e" />
    </svg>
  );
}

export function StarIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 2.5L14.9 8.6L21.6 9.5L16.7 14.2L17.9 20.9L12 17.7L6.1 20.9L7.3 14.2L2.4 9.5L9.1 8.6L12 2.5Z" />
    </svg>
  );
}

export function CheckIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
    </svg>
  );
}

export function CalendarIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
      <path d="M8 2.5V6.5M16 2.5V6.5M3 9.5H21" />
      <path d="M8 13.5H10M14 13.5H16M8 17H10M14 17H16" />
    </svg>
  );
}

export function UserIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5C4.5 16.5 7.8 14 12 14C16.2 14 19.5 16.5 19.5 20.5H4.5Z" />
    </svg>
  );
}

export function HomeIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 3L3 10.5V20.5C3 21.1 3.4 21.5 4 21.5H9.5V15H14.5V21.5H20C20.6 21.5 21 21.1 21 20.5V10.5L12 3Z" />
    </svg>
  );
}

export function BellIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 2.5C8.7 2.5 6 5.2 6 8.5V13.8L4.3 16.4C4 16.9 4.3 17.5 4.9 17.5H19.1C19.7 17.5 20 16.9 19.7 16.4L18 13.8V8.5C18 5.2 15.3 2.5 12 2.5Z" />
      <path d="M9.8 19C10.2 20.2 11 21 12 21C13 21 13.8 20.2 14.2 19H9.8Z" />
    </svg>
  );
}

export function MenuIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M4 6.5H20M4 12H20M4 17.5H20" />
    </svg>
  );
}
