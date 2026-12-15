import { useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";
import { useText } from "../i18n/InterfaceLanguage";
import { commandMatcher } from "../i18n/ribbon";
import "./ribbon-collapse.css";

// The ribbon: tabs for the site's regions, each with groups of commands
// (docs/STUDIO-RIBBON.md). It is data driven: Studio passes the commands,
// the ribbon lays them out, searches them and runs them.
//
// Honesty rule (AGENTS.md): a command either does something now or is
// shown as unavailable with the plan item that brings it. There is no
// third kind.

export type Command = {
  id: string;
  label: string;
  icon: IconName;
  // run is set for working commands. unavailable explains, in a few words,
  // which plan item brings it ("R4 · header logo"). Exactly one is set.
  run?: () => void;
  unavailable?: string;
  // disabled: the command works, but not right now (with the reason).
  disabled?: string;
  pressed?: boolean;
  primary?: boolean;
  // small commands stack three to a column, icon beside label, as in an
  // Office-style ribbon; large ones stand alone.
  small?: boolean;
  keywords?: string;
  action?: "add" | "select";
  opensDialog?: boolean;
  // A ribbon-to-ribbon shortcut keeps a collapsed ribbon open temporarily.
  navigatesRibbon?: boolean;
};

export type Group = { label: string; commands: Command[]; hidden?: boolean };
export type Tab = {
  id: string;
  label: string;
  groups: Group[];
  contextual?: boolean;
  contextRelevant?: boolean;
  empty?: string;
};

// Keep explicitly opened regions available. Selection-only placeholders
// stay in the command finder but do not take space in the ribbon.
export function visibleRibbonTabs(tabs: Tab[], active: string): Tab[] {
  return tabs.filter((tab) => tab.contextRelevant !== false || (tab.id === active && !tab.empty));
}

export function Ribbon(props: {
  tabs: Tab[];
  active: string;
  onActivate: (id: string) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onFile: () => void;
  fileOpen: boolean;
  // fileMenu drops down from the File tab, over the command panel.
  fileMenu: React.ReactNode;
  // palette: the command finder (Ctrl+K, or File › Find a command).
  palette: boolean;
  onPalette: (open: boolean) => void;
  // trailing sits at the end of the tab row.
  trailing?: React.ReactNode;
  // onHelp shows the "?" button at the right end of the tab row.
  onHelp?: () => void;
}) {
  const { text, caption } = useText();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [peek, setPeek] = useState(false);
  const tabs = visibleRibbonTabs(props.tabs, props.active);
  const tab = tabs.find((t) => t.id === props.active) ?? tabs[0];
  const showingPeek = props.collapsed && peek && !props.fileOpen && !props.palette;
  const showingPanel = !props.collapsed || showingPeek;
  const collapseLabel = text(showingPeek ? "ribbon.pin" : props.collapsed ? "ribbon.expand" : "ribbon.collapse");
  useEffect(() => { setPeek(false); }, [props.collapsed]);
  useEffect(() => {
    if (!showingPeek) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setPeek(false);
    };
    // The canvas lives in a separate iframe; its pointer events do not
    // bubble to this document, but its window takes focus from the ribbon.
    const blur = () => setPeek(false);
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented ||
        document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]')) return;
      event.preventDefault();
      root.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
      setPeek(false);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("blur", blur);
      window.removeEventListener("keydown", escape);
    };
  }, [showingPeek]);

  const onPalette = useRef(props.onPalette);
  onPalette.current = props.onPalette;
  // Ctrl+K opens the command finder, like most editors.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !document.querySelector("dialog.managed-dialog[open]")) {
        e.preventDefault();
        setPeek(false);
        onPalette.current(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="ribbon" ref={root} data-collapsed={props.collapsed}>
      <div className="ribbon-tabs">
        <button className="ribbon-file" aria-haspopup="menu" aria-expanded={props.fileOpen} onClick={() => { setPeek(false); props.onFile(); }}>
          {text("ribbon.file")}
        </button>
        <div
          className="ribbon-tablist"
          role="tablist"
          aria-label={text("ribbon.title")}
          onKeyDown={(event) => {
            const index = tabs.findIndex((tab) => event.target === document.getElementById(`tab-${tab.id}`));
            if (index < 0) return;
            const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
              : event.key === "ArrowLeft" ? (index - 1 + tabs.length) % tabs.length
              : event.key === "ArrowRight" ? (index + 1) % tabs.length : -1;
            if (nextIndex < 0) return;
            event.preventDefault();
            const next = tabs[nextIndex];
            props.onActivate(next.id);
            document.getElementById(`tab-${next.id}`)?.focus();
          }}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={t.id === tab.id}
              tabIndex={t.id === tab.id ? 0 : -1}
              aria-controls="ribbon-panel"
              className={t.contextual ? "contextual" : undefined}
              onClick={() => {
                props.onActivate(t.id);
                if (props.collapsed) setPeek(true);
              }}
              onDoubleClick={() => {
                setPeek(false);
                props.onToggleCollapsed();
              }}
            >
              {caption(t.label)}
            </button>
          ))}
        </div>
        <div className="grow" />
        <button
          type="button"
          className="ribbon-collapse-toggle"
          aria-label={collapseLabel}
          aria-controls="ribbon-panel"
          aria-expanded={showingPanel}
          aria-keyshortcuts="Control+F1"
          title={`${collapseLabel} (Ctrl+F1)`}
          onClick={() => { setPeek(false); props.onToggleCollapsed(); }}
        >
          <Icon name={showingPeek ? "pin" : "forward"} size={14} />
        </button>
        {props.trailing}
        {props.onHelp && (
          <button className="ribbon-help" aria-label={text("common.help")} title={text("ribbon.help")} onClick={() => { setPeek(false); props.onHelp?.(); }}>
            ?
          </button>
        )}
        {props.fileOpen && props.fileMenu}
      </div>
      {props.palette && <CommandSearch tabs={props.tabs} onReveal={props.onActivate} onClose={() => props.onPalette(false)} />}
      {
        <div
          className={showingPeek ? "ribbon-panel ribbon-panel-peek" : "ribbon-panel"}
          id="ribbon-panel"
          role="tabpanel"
          aria-labelledby={`tab-${tab.id}`}
          ref={panel}
          hidden={!showingPanel}
          onClick={(event) => {
            const command = (event.target as Element).closest<HTMLButtonElement>("button.cmd");
            if (!command) return;
            if (command.dataset.ribbonNavigation !== undefined) {
              requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus());
              return;
            }
            if (!showingPeek) return;
            if (panel.current?.contains(document.activeElement))
              root.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
            setPeek(false);
          }}
        >
          {tab.empty && <p className="muted small ribbon-empty">{caption(tab.empty)}</p>}
          <div className="ribbon-groups">
            {tab.groups.filter((g) => !g.hidden).map((g) => (
              <section key={g.label} className="ribbon-group" aria-label={caption(g.label)}>
                <div className="ribbon-commands">
                  {layout(g.commands).map((item) =>
                    Array.isArray(item) ? (
                      <div key={item[0].id} className="cmd-stack">
                        {item.map((c) => (
                          <CommandButton key={c.id} c={c} />
                        ))}
                      </div>
                    ) : (
                      <CommandButton key={item.id} c={item} />
                    ),
                  )}
                </div>
                <h4>{caption(g.label)}</h4>
              </section>
            ))}
          </div>
        </div>
      }
    </div>
  );
}

// layout groups runs of small commands into stacks of up to three.
function layout(commands: Command[]): (Command | Command[])[] {
  const out: (Command | Command[])[] = [];
  for (const c of commands) {
    const last = out[out.length - 1];
    if (c.small && Array.isArray(last) && last.length < 3) last.push(c);
    else out.push(c.small ? [c] : c);
  }
  return out;
}

function commandLabel(c: Command, { text, caption }: ReturnType<typeof useText>) {
  const name = caption(c.label);
  return c.action ? text(c.action === "add" ? "ribbon.actionAdd" : "ribbon.actionSelect", { name }) : name;
}

export function CommandButton(props: { c: Command; compact?: boolean }) {
  const { c } = props;
  const labels = useText();
  const { text, caption } = labels;
  const label = commandLabel(c, labels);
  const off = !!c.unavailable || !!c.disabled;
  const why = c.unavailable ? text("ribbon.coming", { reason: caption(c.unavailable) }) : c.disabled && caption(c.disabled);
  return (
    <button
      className={[
        "cmd",
        c.primary ? "primary" : "",
        c.unavailable ? "unavailable" : "",
        props.compact ? "compact" : "",
        c.small ? "small" : "",
      ]
        .join(" ")
        .trim()}
      onClick={c.run}
      disabled={off}
      aria-pressed={c.pressed}
      aria-haspopup={c.opensDialog ? "dialog" : undefined}
      title={why ? `${label}: ${why}` : label}
      data-command={c.id}
      data-ribbon-navigation={c.navigatesRibbon ? "" : undefined}
    >
      <Icon name={c.icon} />
      <span>{label}</span>
      {c.unavailable && <small className="soon">{text("ribbon.soon")}</small>}
    </button>
  );
}

// CommandSearch finds any command by name or keyword and runs it, or, for
// an unavailable one, says when it comes. It opens over the Studio as a
// small dialog, so the ribbon keeps only the region tabs' commands.
function CommandSearch(props: { tabs: Tab[]; onReveal: (tab: string) => void; onClose: () => void }) {
  const labels = useText();
  const { text, caption } = labels;
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const all = useMemo(
    () => props.tabs.flatMap((t) => t.groups.flatMap((g) => g.commands.map((c) => ({ c, tab: t, group: g.label })))),
    [props.tabs],
  );
  const hits = useMemo(() => {
    const matches = commandMatcher(q);
    return all
      .filter(({ c, tab, group }) =>
        matches(c.label, commandLabel(c, labels), c.action ?? "", c.keywords ?? "", tab.label, caption(tab.label), group, caption(group)),
      )
      .slice(0, 8);
  }, [q, all, labels, caption]);

  useEffect(() => box.current?.focus(), []);

  const choose = (i: number) => {
    const hit = hits[i];
    if (!hit) return;
    props.onReveal(hit.tab.id);
    if (hit.c.run && !hit.c.disabled) hit.c.run();
    props.onClose();
  };

  return (
    <div className="cmd-backdrop" onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div className="cmd-search" role="dialog" aria-label={text("ribbon.find")}>
        <Icon name="search" />
        <input
          ref={box}
          type="search"
          placeholder={text("ribbon.findHint")}
          aria-label={text("ribbon.find")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setCursor(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setCursor((c) => Math.min(c + 1, hits.length - 1));
            else if (e.key === "ArrowUp") setCursor((c) => Math.max(c - 1, 0));
            else if (e.key === "Enter") choose(cursor);
            else if (e.key === "Escape") props.onClose();
            else return;
            e.preventDefault();
          }}
        />
        {q && (
          <ul className="cmd-results" role="listbox" aria-label={text("ribbon.commands")}>
            {hits.length === 0 && <li className="muted">{text("ribbon.noCommand")}</li>}
            {hits.map(({ c, tab, group }, i) => (
              <li
                key={tab.id + c.id}
                role="option"
                aria-selected={i === cursor}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(i);
                }}
              >
                <Icon name={c.icon} />
                <span className="grow">
                  {commandLabel(c, labels)}{" "}
                  <small className="muted">
                    · {caption(tab.label)} › {caption(group)}
                  </small>
                </span>
                {c.unavailable && <small className="soon">{caption(c.unavailable)}</small>}
                {c.disabled && !c.unavailable && <small className="muted">{caption(c.disabled)}</small>}
              </li>
            ))}
          </ul>
        )}
        {!q && <p className="muted small">{text("ribbon.searchHelp")}</p>}
      </div>
    </div>
  );
}
