import { type ReactNode } from "react";
import { useFinding } from "./InspectorFind";
import { Icon, type IconName } from "./icons";

export function PropertySection(props: {
  title: string;
  icon: IconName;
  summary?: string;
  /** What the section holds, readable while it is folded. */
  gist?: string;
  open?: boolean;
  onOpen?: (open: boolean) => void;
  children: ReactNode;
}) {
  // A search opens every section and leaves the chosen folds as they were.
  const finding = useFinding();
  return (
    <details className="property-section" open={finding || props.open}
      onToggle={props.onOpen ? (e) => {
        if (!finding && e.currentTarget.open !== props.open) props.onOpen?.(e.currentTarget.open);
      } : undefined}>
      <summary>
        <Icon name={props.icon} size={14} />
        <span>{props.title}</span>
        {props.gist && !props.open && !finding && <em title={props.gist}>{props.gist}</em>}
        {props.summary && <small>{props.summary}</small>}
        <Icon name="forward" size={12} />
      </summary>
      <div className="property-section-fields">{props.children}</div>
    </details>
  );
}
