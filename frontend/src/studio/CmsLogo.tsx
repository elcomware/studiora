import wordpress from "../assets/cms/wordpress.svg?url&no-inline";
import html from "../assets/cms/html5.svg?url&no-inline";
import drupal from "../assets/cms/drupal.png?url&no-inline";
import joomla from "../assets/cms/joomla.png?url&no-inline";
import "./cms-logo.css";

// Each project's own file, unaltered. docs/THIRD-PARTY.md has the source and
// terms of each one: never recolour, crop or redraw them. WooCommerce allows
// nobody to show its logo without a licence, so it gets a plain shop drawing.
export const cmsLogos: Record<string, string> = { wordpress, html, drupal, joomla };

/** The logo of a CMS. Its name always stands beside it, so it is decoration. */
export function CmsLogo({ id, size = 36 }: { id: string; size?: number }) {
  const src = cmsLogos[id];
  return (
    <span className="cms-logo" style={{ "--logo": `${size}px` } as React.CSSProperties} aria-hidden="true">
      {src ? <img src={src} alt="" decoding="async" draggable={false} /> : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 10a4 4 0 0 1-8 0M3.103 6.034h17.794M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />
        </svg>
      )}
    </span>
  );
}
