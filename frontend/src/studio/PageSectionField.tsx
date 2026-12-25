import { useText } from "../i18n/InterfaceLanguage";
import { anchorsOf, type DNode, type Doc } from "./doc";

// A button opens a page, or a named section on that page. The section keeps
// its own prop, so changing the page can never leave a stale section behind.
export function PageSectionField({ doc, node, label, onChange }: {
  doc: Doc; node: DNode; label: string; onChange: (page: string, anchor: string) => void;
}) {
  const { text } = useText();
  const page = node.props?.page ?? "", anchor = node.props?.pageAnchor ?? "";
  const sections = anchorsOf(doc.pages).filter(entry => entry.pageId === page);
  const missing = anchor && !sections.some(entry => entry.anchor === anchor);
  return <>
    <div className="field compact">
      <label htmlFor="f-page">{label}</label>
      <select id="f-page" value={page} onChange={event => onChange(event.target.value, "")}>
        <option value="">{text("inspector.none")}</option>
        {doc.pages?.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
      </select>
    </div>
    {page && (sections.length > 0 || anchor) && <div className="field compact">
      <label htmlFor="f-pageAnchor">{text("inspector.pageSection")}</label>
      <select id="f-pageAnchor" value={anchor} onChange={event => onChange(page, event.target.value)}>
        <option value="">{text("inspector.pageTop")}</option>
        {sections.map(entry => <option key={entry.anchor} value={entry.anchor}>{entry.anchor}</option>)}
        {missing && <option value={anchor} disabled>{text("menu.sectionMissing", {
          anchor, page: doc.pages?.find(entry => entry.id === page)?.title ?? page,
        })}</option>}
      </select>
    </div>}
  </>;
}
