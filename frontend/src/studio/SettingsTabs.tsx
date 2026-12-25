import { useSyncExternalStore, type Ref } from "react";
import { Icon, type IconName } from "./icons";

const beside = typeof matchMedia === "undefined" ? undefined : matchMedia("(min-width: 700px)");
const watch = (changed: () => void) => {
  beside?.addEventListener("change", changed);
  return () => beside?.removeEventListener("change", changed);
};

/** The parts of a settings dialog: a list beside them, or tabs above them in a narrow window. */
export function SettingsTabs<Id extends string>({ id: base, label, tabs, active, onChoose, listRef }: {
  id: string; label: string; tabs: { id: Id; label: string; icon: IconName }[]; active: Id; onChoose: (id: Id) => void;
  listRef?: Ref<HTMLDivElement>;
}) {
  const vertical = useSyncExternalStore(watch, () => !!beside?.matches);
  return <div className="settings-tabs" ref={listRef}>
    <div role="tablist" aria-label={label} aria-orientation={vertical ? "vertical" : "horizontal"}
      onKeyDown={(event) => {
        const index = tabs.findIndex((tab) => event.target === document.getElementById(`${base}-${tab.id}`));
        if (index < 0) return;
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        const arrow = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 :
          event.key === "ArrowRight" ? (rtl ? -1 : 1) : event.key === "ArrowLeft" ? (rtl ? 1 : -1) : 0;
        const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
          arrow ? (index + arrow + tabs.length) % tabs.length : -1;
        if (next < 0) return;
        event.preventDefault();
        onChoose(tabs[next].id);
        document.getElementById(`${base}-${tabs[next].id}`)?.focus();
      }}>
      {tabs.map(({ id, label, icon }) => <button key={id} type="button" role="tab" id={`${base}-${id}`}
        aria-controls={`${base}-${id}-panel`} aria-selected={active === id}
        tabIndex={active === id ? 0 : -1} onClick={() => onChoose(id)}><Icon name={icon} size={16} /><span>{label}</span></button>)}
    </div>
  </div>;
}
