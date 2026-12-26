// Studio's command icons: plain 24×24 stroke glyphs drawn for Studiora.
// Each entry is the inner SVG markup; Icon wraps it with shared stroke
// settings so the set stays visually consistent.

const paths = {
  back: <path d="M15 5l-7 7 7 7" />,
  forward: <path d="M9 5l7 7-7 7" />,
  save: <path d="M4 4h13l3 3v13H4zM8 4v5h8V4M7 20v-6h10v6" />,
  library: <path d="M6 3h12v18l-6-4-6 4z" />,
  disclosure: <path d="M4 5h16v14H4zM4 10h16M7 7l1 1 1-1M7 14h10M7 16h7" />,
  choice: <><circle cx="7" cy="7" r="3" /><circle cx="7" cy="17" r="3" /><path d="M14 7h6M14 17h6M7 7h.01" /></>,
  tabs: <path d="M4 9h16v11H4zM4 9V5h5v4M9 5h5v4M14 5h5v4M7 13h10M7 16h6" />,
  numbers: <path d="M9 4L7 20M17 4l-2 16M4 9h17M3 15h17" />,
  tick: <path d="M4 4h16v16H4zM8 12l3 3 5-6" />,
  form: <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h4" />,
  history: <path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4M12 8v4l3 2" />,
  // S7 (R19): posts, their fields, breadcrumbs, pagination, mega menu.
  posts: <path d="M3 5h8v6H3zM13 5h8v6h-8zM3 14h8v5H3zM13 14h8v5h-8z" />,
  post: <path d="M6 3h12v18H6zM9 7h6v4H9zM9 14h6M9 17h4" />,
  deselect: <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 9l6 6M15 9l-6 6" />,
  calendar: <path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h2M12 14h2M8 17h2" />,
  author: <path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM5 20c1-4 4-6 7-6s6 2 7 6" />,
  tag: <path d="M4 4h7l9 9-7 7-9-9zM8 8h.01" />,
  readMore: <path d="M4 12h12M12 7l5 5-5 5M20 5v14" />,
  breadcrumbs: <path d="M3 8l4 4-4 4M10 8l4 4-4 4M17 8l4 4-4 4" />,
  pagination: <path d="M3 8h5v8H3zM10 8h5v8h-5zM17 8h4v8h-4zM5.5 11v3M12.5 11h1v3" />,
  mega: <path d="M3 4h18v4H3zM3 10h18v10H3zM9 10v10M15 10v10M5 13h2M11 13h2M17 13h2M5 16h2M11 16h2M17 16h2" />,
  search: <path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20" />,
  close: <path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" />,
  gradient: <path d="M4 4h16v16H4z" />,
  texture: <path d="M4 4h16v16H4zM8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" />,
  alignLeft: <path d="M4 6h16M4 10h10M4 14h16M4 18h10" />,
  alignCenter: <path d="M4 6h16M7 10h10M4 14h16M7 18h10" />,
  alignRight: <path d="M4 6h16M10 10h10M4 14h16M10 18h10" />,
  rowAbove: <path d="M4 12h16v8H4zM4 16h16M12 3v6M9 6h6" />,
  rowBelow: <path d="M4 4h16v8H4zM4 8h16M12 15v6M9 18h6" />,
  colLeft: <path d="M12 4h8v16h-8zM16 4v16M3 12h6M6 9v6" />,
  colRight: <path d="M4 4h8v16H4zM8 4v16M15 12h6M18 9v6" />,
  rowRemove: <path d="M4 6h16v8H4zM4 10h16M9 17l6 4M15 17l-6 4" />,
  colRemove: <path d="M6 4h8v16H6zM10 4v16M17 9l4 6M21 9l-4 6" />,
  help: <path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17v.01" />,
  new: <path d="M12 5v14M5 12h14" />,
  open: <path d="M3 7h6l2 2h10v10H3zM3 7V5h6" />,
  file: <path d="M6 3h8l4 4v14H6zM14 3v4h4" />,
  export: <path d="M12 3v12M7 10l5 5 5-5M4 19h16" />,
  live: <path d="M4 5h16v11H4zM9 20h6M12 16v4M10 8.5l4 2-4 2z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="1" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />,
  dashboard: <path d="M4 18a8 8 0 1 1 16 0zM12 18l4-6" />,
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
  fontSize: <path d="M3 19L8 5h1l5 14M5 14h7M15 19l3-8h1l3 8M16 16h5" />,
  wave: <path d="M3 9c3-4 6-4 9 0s6 4 9 0M3 16c3-4 6-4 9 0s6 4 9 0" />,
  definitions: <path d="M4 6h6M8 10h12M4 14h6M8 18h12" />,
  focus: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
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
  home: <path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6" />,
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
  lock: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  table: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M3 9h18M3 14.5h18M9 9v11M15 9v11" />
    </>
  ),
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  bold: <path d="M7 4h6a4 4 0 010 8H7zM7 12h7a4 4 0 010 8H7z" />,
  underline: <path d="M7 4v7a5 5 0 0010 0V4M5 20h14" />,
  strike: <path d="M16 7a4 3 0 00-4-2c-2.5 0-4 1.3-4 3s1.5 2.5 4 3M8 17a4 3 0 004 2c2.5 0 4-1.3 4-3 0-1-.4-1.7-1-2.2M4 12h16" />,
  highlight: <path d="M14 4l6 6-8 8H6v-6zM4 20h16" />,
  subscript: <path d="M4 5l8 10M12 5L4 15M15 16h4l-4 4h4" />,
  superscript: <path d="M4 9l8 10M12 9L4 19M15 4h4l-4 4h4" />,
  italic: <path d="M10 4h8M6 20h8M14 4l-4 16" />,
  link: <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />,
  expandText: <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />,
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
  move: <path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" />,
  minus: <path d="M5 12h14" />,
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
export const iconNames = Object.keys(paths) as IconName[];

// Colour: each icon has its own ink (outline) and, where it pictures
// something, filled shapes under the outline: a yellow folder, a sky and a
// green hill, a red bin. Drawn for Studiora in the spirit of the reference's
// full-colour ribbon; every icon has an ink (checked in icons.test.ts).
const sky = "#8cc4ec",
  blue = "#2b78c2",
  navy = "#2b5797",
  pale = "#dbe9f7",
  mid = "#b9d4ef";
const green = "#5aa846",
  yellow = "#f2c037",
  orange = "#e8873a",
  red = "#d9453b",
  slate = "#3f4752",
  grey = "#6b7785";
const art: Record<IconName, { ink: string; fill?: JSX.Element }> = {
  back: { ink: blue },
  forward: { ink: blue },
  save: { ink: "#7b2d6b", fill: <path d="M4 4h13l3 3v13H4z" fill="#f1d9ea" /> },
  library: { ink: "#1f6f5c", fill: <path d="M6 3h12v18l-6-4-6 4z" fill="#d6f0e8" /> },
  disclosure: { ink: navy, fill: <path d="M4 5h16v14H4z" fill={pale} /> },
  choice: { ink: blue, fill: <circle cx="7" cy="7" r="3" fill={pale} /> },
  tabs: { ink: navy, fill: <path d="M4 5h5v4h11v11H4z" fill={pale} /> },
  numbers: { ink: blue },
  tick: { ink: "#1f6f5c", fill: <path d="M4 4h16v16H4z" fill="#e0f1ea" /> },
  form: { ink: "#1f6f5c", fill: <path d="M5 4h14v16H5z" fill="#e0f1ea" /> },
  history: { ink: "#8a5a14", fill: <circle cx="12" cy="12" r="8" fill="#fbecd0" /> },
  posts: {
    ink: "#1a3fa8",
    fill: (
      <>
        <path d="M3 5h8v6H3zM13 5h8v6h-8z" fill="#cfe0ff" />
        <path d="M3 14h8v5H3zM13 14h8v5h-8z" fill="#ffe2bf" />
      </>
    ),
  },
  post: {
    ink: "#1a3fa8",
    fill: (
      <>
        <path d="M6 3h12v18H6z" fill="#f4f7ff" />
        <path d="M9 7h6v4H9z" fill="#8cc4ec" />
      </>
    ),
  },
  deselect: { ink: blue },
  calendar: {
    ink: "#b23a3a",
    fill: (
      <>
        <path d="M4 6h16v14H4z" fill="#fff" />
        <path d="M4 6h16v4H4z" fill="#ffc9c9" />
      </>
    ),
  },
  author: { ink: "#6a4a9c", fill: <circle cx="12" cy="8" r="4" fill="#e6dcf6" /> },
  tag: { ink: "#c06a00", fill: <path d="M4 4h7l9 9-7 7-9-9z" fill="#ffe2bf" /> },
  readMore: { ink: "#1f6f5c" },
  breadcrumbs: { ink: "#c06a00" },
  pagination: { ink: "#2b5797", fill: <path d="M10 8h5v8h-5z" fill="#cfe0ff" /> },
  mega: {
    ink: "#2b5797",
    fill: (
      <>
        <path d="M3 4h18v4H3z" fill="#2b78c2" opacity=".35" />
        <path d="M3 10h18v10H3z" fill="#eef4ff" />
      </>
    ),
  },
  search: { ink: "#2f5f8f", fill: <circle cx="10.5" cy="10.5" r="6.5" fill="#e3f1fc" /> },
  close: { ink: "#a3302a" },
  gradient: {
    ink: "#5c4a8a",
    fill: (
      <>
        <defs>
          <linearGradient id="icon-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f2b8d6" />
            <stop offset="1" stopColor="#8cc4ec" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="16" height="16" fill="url(#icon-gradient)" />
      </>
    ),
  },
  texture: { ink: "#7a5a2e", fill: <rect x="4" y="4" width="16" height="16" fill="#f3e6cf" /> },
  alignLeft: { ink: "#3a4654" },
  alignCenter: { ink: "#3a4654" },
  alignRight: { ink: "#3a4654" },
  rowAbove: { ink: slate, fill: <rect x="4" y="12" width="16" height="8" fill={sky} /> },
  rowBelow: { ink: slate, fill: <rect x="4" y="4" width="16" height="8" fill={sky} /> },
  colLeft: { ink: slate, fill: <rect x="12" y="4" width="8" height="16" fill={sky} /> },
  colRight: { ink: slate, fill: <rect x="4" y="4" width="8" height="16" fill={sky} /> },
  rowRemove: { ink: "#c4413b", fill: <rect x="4" y="6" width="16" height="8" fill="#f4c7c3" /> },
  colRemove: { ink: "#c4413b", fill: <rect x="6" y="4" width="8" height="16" fill="#f4c7c3" /> },
  help: { ink: "#1f5a94", fill: <circle cx="12" cy="12" r="9" fill="#dcebf8" /> },
  new: { ink: "#3c9a3c" },
  open: { ink: "#9a6b12", fill: <path d="M3 7h6l2 2h10v10H3z" fill="#f6c859" /> },
  file: {
    ink: "#4a5563",
    fill: (
      <>
        <path d="M6 3h8l4 4v14H6z" fill="#fff" />
        <path d="M14 3v4h4z" fill={pale} />
      </>
    ),
  },
  export: { ink: "#3c8a3f" },
  live: {
    ink: slate,
    fill: (
      <>
        <rect x="4" y="5" width="16" height="11" fill={sky} />
        <path d="M10 8.5l4 2-4 2z" fill="#3c9a3c" />
      </>
    ),
  },
  stop: { ink: "#a3302a", fill: <rect x="6" y="6" width="12" height="12" rx="1" fill={red} /> },
  external: { ink: blue },
  dashboard: { ink: blue },
  undo: { ink: blue },
  redo: { ink: blue },
  palette: {
    ink: "#8a6a3a",
    fill: (
      <>
        <path d="M12 3a9 9 0 100 18c1.5 0 2-1 2-2s-1-2 0-3 2-1 3-1a4 4 0 004-4c0-4.5-4-8-9-8z" fill="#f3d9a4" />
        <circle cx="7.5" cy="11" r="1.6" fill={red} />
        <circle cx="10" cy="7" r="1.6" fill={blue} />
        <circle cx="15" cy="7.5" r="1.6" fill={green} />
      </>
    ),
  },
  font: { ink: navy },
  fontSize: { ink: navy },
  wave: { ink: blue },
  definitions: { ink: slate },
  focus: { ink: blue },
  width: { ink: blue },
  spacing: { ink: "#2a9d9b" },
  defaults: { ink: grey },
  background: {
    ink: slate,
    fill: (
      <>
        <rect x="3" y="4" width="18" height="16" fill={sky} />
        <path d="M3 15l5-5 5 5 3-3 5 5v3H3z" fill={green} />
      </>
    ),
  },
  image: {
    ink: slate,
    fill: (
      <>
        <rect x="3" y="5" width="18" height="14" fill="#dff0fb" />
        <circle cx="9" cy="10" r="1.8" fill={yellow} />
        <path d="M21 16l-5-5-8 8h13z" fill={green} />
      </>
    ),
  },
  textColor: { ink: slate, fill: <rect x="4" y="18.5" width="16" height="3" fill={red} /> },
  toTop: { ink: blue },
  header: {
    ink: slate,
    fill: (
      <>
        <rect x="3" y="4" width="18" height="16" fill="#fff" />
        <rect x="3" y="4" width="18" height="5" fill={blue} />
      </>
    ),
  },
  logo: {
    ink: "#8a5a1a",
    fill: (
      <>
        <circle cx="12" cy="12" r="8" fill={yellow} />
        <path d="M8.5 14.5l3.5-6 3.5 6z" fill={orange} />
      </>
    ),
  },
  title: { ink: navy },
  social: {
    ink: slate,
    fill: (
      <>
        <circle cx="6" cy="12" r="2.5" fill={blue} />
        <circle cx="18" cy="6" r="2.5" fill="#3c9a3c" />
        <circle cx="18" cy="18" r="2.5" fill={red} />
      </>
    ),
  },
  pin: { ink: "#8a2a24", fill: <path d="M9 4h6l-1 6 3 3H7l3-3z" fill={red} /> },
  menu: { ink: blue },
  orientation: { ink: "#8a5cb8" },
  overlay: { ink: "#6a4c93", fill: <rect x="6" y="3" width="12" height="18" rx="2" fill="#e9e0f5" /> },
  submenu: { ink: "#8a5cb8" },
  slides: { ink: slate, fill: <rect x="5" y="6" width="14" height="10" fill={sky} /> },
  transition: { ink: orange },
  timer: { ink: "#b9771a", fill: <circle cx="12" cy="13" r="8" fill="#fff4d6" /> },
  home: { ink: "#4a5563" },
  page: { ink: "#4a5563", fill: <path d="M6 3h8l4 4v14H6z" fill="#fff" /> },
  pageAdd: { ink: "#3c8a3f", fill: <path d="M6 3h8l4 4v14H6z" fill="#fff" /> },
  pageRemove: { ink: "#c4413b", fill: <path d="M6 3h8l4 4v14H6z" fill="#fff" /> },
  settings: { ink: "#5c6673", fill: <circle cx="12" cy="12" r="3" fill="#c3cad3" /> },
  columns: {
    ink: navy,
    fill: (
      <>
        <rect x="3" y="4" width="6" height="16" fill={pale} />
        <rect x="9" y="4" width="6" height="16" fill={mid} />
        <rect x="15" y="4" width="6" height="16" fill={pale} />
      </>
    ),
  },
  rows: {
    ink: navy,
    fill: (
      <>
        <rect x="3" y="4" width="18" height="5.5" fill={mid} />
        <rect x="3" y="9.5" width="18" height="5" fill={pale} />
        <rect x="3" y="14.5" width="18" height="5.5" fill={mid} />
      </>
    ),
  },
  group: { ink: grey, fill: <rect x="4" y="4" width="16" height="16" rx="2" fill="#eef3f8" /> },
  sidebar: {
    ink: navy,
    fill: (
      <>
        <rect x="3" y="4" width="12" height="16" fill="#fff" />
        <rect x="15" y="4" width="6" height="16" fill={mid} />
      </>
    ),
  },
  sidebarLeft: {
    ink: navy,
    fill: (
      <>
        <rect x="9" y="4" width="12" height="16" fill="#fff" />
        <rect x="3" y="4" width="6" height="16" fill={mid} />
      </>
    ),
  },
  footer: {
    ink: slate,
    fill: (
      <>
        <rect x="3" y="4" width="18" height="11" fill="#fff" />
        <rect x="3" y="15" width="18" height="5" fill="#5b6675" />
      </>
    ),
  },
  copyright: { ink: grey },
  heading: { ink: navy },
  paragraph: { ink: grey },
  button: { ink: "#1f5a94", fill: <rect x="3" y="7" width="18" height="10" rx="5" fill={mid} /> },
  spacer: { ink: "#2a9d9b" },
  list: { ink: slate },
  quote: { ink: "#c46a1f", fill: <path d="M5 17h4v-4H5zM13 17h4v-4h-4z" fill="#f6c08a" /> },
  separator: { ink: "#8a96a3" },
  video: {
    ink: "#2b2f36",
    fill: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" fill="#4a5563" />
        <path d="M10 9l5 3-5 3z" fill="#fff" />
      </>
    ),
  },
  lock: { ink: "#c48a12", fill: <path d="M6 11h12v9H6z" fill={yellow} /> },
  star: {
    ink: "#c48a12",
    fill: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill={yellow} />,
  },
  table: {
    ink: navy,
    fill: (
      <>
        <rect x="3" y="4" width="18" height="16" fill="#fff" />
        <rect x="3" y="4" width="18" height="5" fill={mid} />
      </>
    ),
  },
  upload: { ink: "#3c8a3f" },
  bold: { ink: "#262626" },
  underline: { ink: "#262626" },
  strike: { ink: "#262626" },
  highlight: { ink: "#8a6d00", fill: <path d="M14 4l6 6-8 8H6v-6z" fill="#fff3a8" /> },
  subscript: { ink: "#262626" },
  superscript: { ink: "#262626" },
  italic: { ink: "#262626" },
  link: { ink: blue },
  expandText: { ink: blue },
  code: { ink: "#8a5cb8" },
  lineBreak: { ink: grey },
  padding: {
    ink: "#c46a1f",
    fill: (
      <>
        <rect x="3" y="3" width="18" height="18" fill="#fde2c4" />
        <rect x="8" y="8" width="8" height="8" fill="#fff" />
      </>
    ),
  },
  margin: { ink: "#2a9d9b", fill: <rect x="8" y="8" width="8" height="8" fill="#bfe6e4" /> },
  border: { ink: slate },
  radius: { ink: "#2a9d9b" },
  shadow: {
    ink: slate,
    fill: (
      <>
        <path d="M21 7v14H7v-4h10V7z" fill="#b5bcc6" />
        <rect x="3" y="3" width="14" height="14" fill="#fff" />
      </>
    ),
  },
  height: { ink: blue },
  up: { ink: blue },
  down: { ink: blue },
  move: { ink: blue },
  minus: { ink: blue },
  duplicate: {
    ink: navy,
    fill: (
      <>
        <path d="M16 8V4H4v12h4V8z" fill="#fff" />
        <rect x="8" y="8" width="12" height="12" fill={pale} />
      </>
    ),
  },
  trash: { ink: "#c4413b", fill: <path d="M6 7l1 13h10l1-13z" fill="#f4c7c3" /> },
  insideAdd: { ink: "#3c8a3f", fill: <rect x="3" y="3" width="18" height="18" fill="#e6f2e2" /> },
  select: { ink: "#262626", fill: <path d="M5 3l14 8-6 2-2 6z" fill="#fff" /> },
  desktop: { ink: slate, fill: <rect x="3" y="4" width="18" height="12" fill={sky} /> },
  hidden: { ink: grey },
  tablet: { ink: slate, fill: <rect x="5" y="3" width="14" height="18" rx="2" fill={pale} /> },
  phone: { ink: slate, fill: <rect x="7" y="3" width="10" height="18" rx="2" fill={pale} /> },
  info: { ink: blue, fill: <circle cx="12" cy="12" r="9" fill={pale} /> },
  prefs: { ink: "#5c6673" },
  template: {
    ink: navy,
    fill: (
      <>
        <rect x="3" y="4" width="18" height="16" fill="#fff" />
        <rect x="3" y="4" width="18" height="4" fill={mid} />
        <rect x="3" y="8" width="5" height="12" fill={pale} />
      </>
    ),
  },
  part: {
    ink: slate,
    fill: (
      <>
        <path d="M4 4h7v7H4z" fill="#f6c859" />
        <path d="M13 4h7v7h-7z" fill={sky} />
        <path d="M4 13h16v7H4z" fill="#b5d99c" />
      </>
    ),
  },
};
export const iconInk = (n: IconName) => art[n]?.ink;

export function Icon(props: { name: IconName; size?: number }) {
  const s = props.size ?? 20;
  return (
    <svg
      className="icon"
      style={{ "--ink": art[props.name]?.ink } as React.CSSProperties}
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
      {art[props.name]?.fill && (
        <g className="icon-fill" stroke="none">
          {art[props.name].fill}
        </g>
      )}
      {paths[props.name]}
    </svg>
  );
}
