// A compact back control that fits the File rail and nested ribbon menus.
export function BackArrow({ size = 18 }: { size?: number }) {
  return <svg className="back-arrow" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="10" />
    <path d="M16.5 12h-9m4-4-4 4 4 4" />
  </svg>;
}
