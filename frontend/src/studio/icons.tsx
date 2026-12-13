// Studio's command icons: plain 24×24 stroke glyphs drawn for Studiora.
// Each entry is the inner SVG markup; Icon wraps it with shared stroke
// settings so the set stays visually consistent.

const paths = {
  back: <path d="M15 5l-7 7 7 7" />,
  new: <path d="M12 5v14M5 12h14" />,
  open: <path d="M3 7h6l2 2h10v10H3zM3 7V5h6" />,
  file: <path d="M6 3h8l4 4v14H6zM14 3v4h4" />,
  export: <path d="M12 3v12M7 10l5 5 5-5M4 19h16" />,
  live: <path d="M4 5h16v11H4zM9 20h6M12 16v4M10 8.5l4 2-4 2z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="1" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />,
  undo: <path d="M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-2" />,
  redo: <path d="M15 7l5 5-5 5M20 12H9a5 5 0 000 10h2" />,
  palette: (
    <>
      <path d="M12 3a9 9 0 100 18c1.5 0 2-1 2-2s-1-2 0-3 2-1 3-1a4 4 0 004-4c0-4.5-4-8-9-8z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10" cy="7" r="1" />
      <circle cx="15" cy="7.5" r="1" />
    </>
  ),
  font: <path d="M5 20L11 4h2l6 16M7.5 14h9" />,
  width: <path d="M3 12h18M6 9l-3 3 3 3M18 9l3 3-3 3M3 5v14M21 5v14" />,
  spacing: <path d="M4 4h16M4 20h16M12 8v8M9 11l3-3 3 3M9 13l3 3 3-3" />,
  defaults: <path d="M4 6h10M4 12h16M4 18h7M17 4v4M17 14v6" />,
  background: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M3 15l5-5 5 5 3-3 5 5" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <circle cx="9" cy="10" r="1.5" />
      <path d="M21 16l-5-5-8 8" />
    </>
  ),
  textColor: <path d="M7 16L12 4l5 12M9 11.5h6M4 20h16" />,
  toTop: <path d="M5 4h14M12 20V8M7 13l5-5 5 5" />,
  header: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M3 9h18" />
      <path d="M6 6.5h4" />
    </>
  ),
  logo: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M8.5 14.5l3.5-6 3.5 6z" />
    </>
  ),
  title: <path d="M5 6h14M12 6v12M8 18h8" />,
  social: (
    <>
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <circle cx="18" cy="18" r="2.5" />
      <path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" />
    </>
  ),
  pin: <path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  orientation: <path d="M4 12h9M10 9l3 3-3 3M17 4v9M14 10l3 3 3-3" />,
  overlay: (
    <>
      <rect x="6" y="3" width="12" height="18" rx="2" />
      <path d="M9 8h6M9 11h6M9 14h6" />
    </>
  ),
  submenu: <path d="M4 6h10M8 11h10M8 16h10M4 6v10h4" />,
  slides: (
    <>
      <rect x="5" y="6" width="14" height="10" rx="1" />
      <path d="M2 9v4M22 9v4" />
      <circle cx="9" cy="19" r="0.8" />
      <circle cx="12" cy="19" r="0.8" />
      <circle cx="15" cy="19" r="0.8" />
    </>
  ),
  transition: <path d="M4 7h11l-3-3M20 17H9l3 3" />,
  timer: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l3 2M10 2h4" />
    </>
  ),
  page: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" />,
  pageAdd: <path d="M6 3h8l4 4v14H6zM14 3v4h4M12 11v6M9 14h6" />,
  pageRemove: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 14h6" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" />
    </>
  ),
  columns: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M9 4v16M15 4v16" />
    </>
  ),
  rows: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M3 9.5h18M3 14.5h18" />
    </>
  ),
  group: <rect x="4" y="4" width="16" height="16" rx="2" strokeDasharray="3 2" />,
  sidebar: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M15 4v16" />
    </>
  ),
  sidebarLeft: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M9 4v16" />
    </>
  ),
  footer: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M3 15h18" />
    </>
  ),
  copyright: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15 9.5a3.5 3.5 0 100 5" />
    </>
  ),
  heading: <path d="M6 4v16M18 4v16M6 12h12" />,
  paragraph: <path d="M4 6h16M4 10h16M4 14h16M4 18h10" />,
  button: (
    <>
      <rect x="3" y="7" width="18" height="10" rx="5" />
      <path d="M8 12h8" />
    </>
  ),
  spacer: <path d="M4 4h16M4 20h16M12 7v10M9 10l3-3 3 3M9 14l3 3 3-3" />,
  list: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="5" cy="6" r="1" />
      <circle cx="5" cy="12" r="1" />
      <circle cx="5" cy="18" r="1" />
    </>
  ),
  quote: <path d="M5 17c0-4 1-7 4-9M13 17c0-4 1-7 4-9M5 17h4v-4H5M13 17h4v-4h-4" />,
  separator: <path d="M3 12h18M7 7h10M7 17h10" />,
  video: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M10 9l5 3-5 3z" />
    </>
  ),
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  table: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M3 9h18M3 14.5h18M9 9v11M15 9v11" />
    </>
  ),
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  bold: <path d="M7 4h6a4 4 0 010 8H7zM7 12h7a4 4 0 010 8H7z" />,
  italic: <path d="M10 4h8M6 20h8M14 4l-4 16" />,
  link: <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />,
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />,
  lineBreak: <path d="M20 5v6a3 3 0 01-3 3H5M9 10l-4 4 4 4" />,
  padding: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="1" />
      <rect x="8" y="8" width="8" height="8" strokeDasharray="2 2" />
    </>
  ),
  margin: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="1" strokeDasharray="2 2" />
      <rect x="8" y="8" width="8" height="8" />
    </>
  ),
  border: <rect x="4" y="4" width="16" height="16" strokeWidth="3" />,
  radius: <path d="M4 20V11a7 7 0 017-7h9" />,
  shadow: (
    <>
      <rect x="3" y="3" width="14" height="14" rx="1" />
      <path d="M21 7v14H7" />
    </>
  ),
  height: <path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4M4 3h4M16 21h4" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  down: <path d="M12 5v14M6 13l6 6 6-6" />,
  duplicate: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="1" />
      <path d="M16 8V4H4v12h4" />
    </>
  ),
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  insideAdd: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="1" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  select: <path d="M5 3l14 8-6 2-2 6z" />,
  desktop: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="1" />
      <path d="M9 20h6M12 16v4" />
    </>
  ),
  hidden: (
    <>
      <path d="M3 12c2.5-4 5.5-6 9-6s6.5 2 9 6c-2.5 4-5.5 6-9 6s-6.5-2-9-6z" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M4 4l16 16" />
    </>
  ),
  tablet: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M11 18h2" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2" />
      <path d="M11 18h2" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.5" />
    </>
  ),
  prefs: <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4" />,
  template: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M3 8h18M8 8v12" />
    </>
  ),
  part: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h16v7H4z" />,
} as const;

export type IconName = keyof typeof paths;

export function Icon(props: { name: IconName; size?: number }) {
  const s = props.size ?? 20;
  return (
    <svg
      className="icon"
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[props.name]}
    </svg>
  );
}
