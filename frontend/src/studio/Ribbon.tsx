import type { CapabilityAdvisory } from "./capabilities";
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";
import { BackArrow } from "./BackArrow";
import { useText } from "../i18n/InterfaceLanguage";
import { commandMatcher } from "../i18n/ribbon";
import { useRovingButtons } from "./rovingButtons";
import { useRibbonKeyTips } from "./ribbonKeyTips";
import { reconcileRibbon, runRibbonCommand, type CommandRoute } from "./ribbonSnapshot";
import "./ribbon-collapse.css";
import "./ribbon-responsive.css";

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
  capability?: CapabilityAdvisory;
  opensDialog?: boolean;
  shortcut?: string;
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

// Tabs are supplied in contextual priority order. Keep an explicitly
// opened context, then offer the most relevant remaining tools without
// widening the ribbon. All commands remain in the command finder.
export function visibleRibbonTabs(tabs: Tab[], active: string): Tab[] {
  const available = tabs.filter((tab) => tab.contextRelevant !== false || (tab.id === active && !tab.empty));
  const contextual = available.filter((tab) => tab.contextual &&
    tab.groups.some((group) => !group.hidden && group.commands.length > 0));
  const current = contextual.find((tab) => tab.id === active);
  const chosen = current
    ? [current, ...contextual.filter((tab) => tab !== current).slice(0, 1)]
    : contextual.slice(0, 2);
  return available.filter((tab) => !tab.contextual || chosen.includes(tab));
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
  const row = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState("");
  const committed = useRef({ commands: props.tabs, view: [] as Tab[] });
  const dispatch = useCallback((route: CommandRoute) => runRibbonCommand(committed.current.commands, route), []);
  const view = useMemo(() => reconcileRibbon(committed.current.view, props.tabs, dispatch), [props.tabs, dispatch]);
  useLayoutEffect(() => { committed.current = { commands: props.tabs, view }; }, [props.tabs, view]);
  const tabs = useMemo(() => visibleRibbonTabs(view, props.active), [view, props.active]);
  const tab = tabs.find((t) => t.id === props.active) ?? tabs[0];
  const groups = useMemo(() => tab.groups.filter((group) => !group.hidden), [tab.groups]);
  const overflow = useMemo(() => groups.filter((_, index) => fit[index] === "x"), [groups, fit]);
  const showingPeek = props.collapsed && peek && !props.fileOpen && !props.palette;
  const showingPanel = !props.collapsed || showingPeek;
  useRovingButtons(row, ":scope > .ribbon-group .cmd, :scope > .ribbon-compact-group > .ribbon-group-trigger",
    "horizontal", `${tab.id}:${showingPanel}`);
  const keyTips = useRibbonKeyTips(tabs.map(t => ({ id: t.id, label: caption(t.label) })), props.fileOpen || props.palette, id => {
    props.onActivate(id);
    document.getElementById(`tab-${id}`)?.focus();
    if (props.collapsed) setPeek(true);
  });
  // Observe actual intrinsic widths (including labels in the active locale).
  // The measuring row never affects the canvas height or receives focus.
  const groupKeys = JSON.stringify(groups.map((group) => group.label));
  useLayoutEffect(() => {
    const host = row.current;
    const rack = ruler.current;
    if (!showingPanel || !host || !rack) return;
    const tiles = Array.from(rack.children);
    const measure = () => {
      const widths = tiles.map((tile) => Math.ceil(tile.getBoundingClientRect().width));
      const compact = widths.pop() ?? 0;
      if (host.clientWidth > 0 && compact > 0) setFit(fitGroups(widths, compact, host.clientWidth));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    tiles.forEach((tile) => observer.observe(tile));
    return () => observer.disconnect();
  }, [tab.id, groupKeys, showingPanel]);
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

  return (
    <div className="ribbon" role="region" aria-label={text("ribbon.title")} ref={root} data-collapsed={props.collapsed}>
      <div className="ribbon-tabs">
        <button className="ribbon-file" aria-haspopup="dialog" aria-expanded={props.fileOpen} onClick={() => { setPeek(false); props.onFile(); }}>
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
              {keyTips[t.id] && <span aria-hidden="true" data-ribbon-keytip>{keyTips[t.id]}</span>}
            </button>
          ))}
        </div>
        <div className="grow" />
        {props.trailing}
        {props.onHelp && (
          <button className="ribbon-help" aria-label={text("common.help")} title={text("ribbon.help")} onClick={() => { setPeek(false); props.onHelp?.(); }}>
            ?
          </button>
        )}
        {props.fileOpen && props.fileMenu}
      </div>
      {props.palette && <CommandSearch tabs={view} onReveal={props.onActivate} onClose={() => props.onPalette(false)} />}
      <div className={showingPeek ? "ribbon-dock ribbon-dock-peek" : "ribbon-dock"}>
        <div
          className="ribbon-panel"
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
          <div className="ribbon-groups" role="toolbar" aria-label={caption(tab.label)} key={tab.id} ref={row}>
            {groups.map((group, i) => fit[i] === "x" ? null : fit[i] === "c"
              ? <GroupPopup key={group.label} group={group} />
              : <FullGroup key={group.label} group={group} />)}
            {overflow.length > 0 && <GroupPopup more={overflow} />}
          </div>
        </div>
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
      </div>
      {showingPanel && <div className="ribbon-measuring" aria-hidden="true">
        <div className="ribbon-measuring-row" ref={ruler}>
          {groups.map((group) => <FullGroup key={group.label} group={group} measuring />)}
          <div className="ribbon-compact-group" />
        </div>
      </div>}
    </div>
  );
}

// Keep all groups expanded if they fit. Compact trailing groups first;
// hide entire groups behind More only once their individual tiles cannot fit.
function fitGroups(full: number[], compact: number, available: number): string {
  const modes = full.map(() => "f");
  let width = full.reduce((sum, item) => sum + item, 0);
  for (let i = full.length - 1; i >= 0 && width > available; i--) {
    if (full[i] <= compact) continue;
    modes[i] = "c";
    width -= full[i] - compact;
  }
  if (width > available) {
    width += compact;
    for (let i = full.length - 1; i >= 0 && width > available; i--) {
      width -= modes[i] === "c" ? compact : full[i];
      modes[i] = "x";
    }
  }
  return modes.join("");
}

const FullGroup = memo(function FullGroup({ group, measuring = false }: { group: Group; measuring?: boolean }) {
  const { caption } = useText();
  return <section className="ribbon-group" aria-label={measuring ? undefined : caption(group.label)}>
    <div className="ribbon-commands">
      {layout(group.commands).map((item) => Array.isArray(item)
        ? <div key={item[0].id} className="cmd-stack">
            {item.map((c) => <CommandButton key={c.id} c={c} measuring={measuring} />)}
          </div>
        : <CommandButton key={item.id} c={item} measuring={measuring} />)}
    </div>
    <h4>{caption(group.label)}</h4>
  </section>;
});

const GroupPopup = memo(function GroupPopup({ group, more }: { group?: Group; more?: Group[] }) {
  const { text, caption } = useText();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [position, setPosition] = useState({ top: 0, left: 0, minWidth: 0 });
  const chosen = group ?? more?.find((g) => g.label === active);
  const name = group ? caption(group.label) : text("ribbon.moreGroups");
  const panelName = chosen ? caption(chosen.label) : name;
  const reset = () => { setOpen(false); setActive(null); };

  useLayoutEffect(() => {
    const anchor = trigger.current;
    const surface = popup.current;
    if (!open || !anchor || !surface) return;
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const available = Math.max(0, window.innerWidth - 12);
      const minWidth = Math.min(Math.ceil(rect.width), available);
      const width = Math.max(minWidth, surface.getBoundingClientRect().width);
      const edge = getComputedStyle(anchor).direction === "rtl" ? rect.right - width : rect.left;
      const next = { top: rect.bottom + 2, left: Math.max(6, Math.min(edge, window.innerWidth - width - 6)), minWidth };
      setPosition((before) => before.top === next.top && before.left === next.left && before.minWidth === next.minWidth ? before : next);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(surface);
    observer.observe(anchor);
    window.addEventListener("resize", place);
    return () => { observer.disconnect(); window.removeEventListener("resize", place); };
  }, [open, panelName]);

  const returnGroup = useRef<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const buttons = [...(popup.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    const first = buttons.find((b) => b.dataset.popupGroup === returnGroup.current) ?? buttons[0];
    returnGroup.current = null;
    first?.focus({ preventScroll: true });
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      const node = event.target as Node | null;
      if (!popup.current?.contains(node) && !trigger.current?.contains(node)) {
        setOpen(false);
        setActive(null);
      }
    };
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  const back = () => {
    if (more && active) { returnGroup.current = active; setActive(null); }
    else { reset(); trigger.current?.focus(); }
  };

  return <div className="ribbon-compact-group">
    <button ref={trigger} className="ribbon-group-trigger" type="button"
      aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => open ? reset() : setOpen(true)}>
      <Icon name={group?.commands[0]?.icon ?? "forward"} size={24} />
      <span>{name}</span><Icon name="forward" size={10} />
    </button>
    {open && <section id={id} ref={popup} className="ribbon-group-popup" aria-label={panelName}
      style={{ ...position, maxHeight: `calc(100dvh - ${position.top + 8}px)` }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          back();
        }
      }}
      onClickCapture={(event) => {
        if ((event.target as Element).closest("button.cmd:not(:disabled)")) trigger.current?.focus({ preventScroll: true });
      }}
      onClick={(event) => {
        if ((event.target as Element).closest("button.cmd:not(:disabled)")) reset();
      }}>
      <div className="ribbon-popup-heading">
        {more && active && <button className="ribbon-popup-back" type="button" onClick={back} aria-label={text("common.back")} title={text("common.back")}><BackArrow size={16} /></button>}
        <strong>{panelName}</strong>
      </div>
      {chosen ? <div className="ribbon-popup-commands">
        {chosen.commands.map((command) => <CommandButton key={command.id} c={{ ...command, small: true }} />)}
      </div> : <div className="ribbon-popup-groups">
        {more?.map((g) => <button key={g.label} type="button" data-popup-group={g.label} onClick={() => setActive(g.label)}>
          <Icon name={g.commands[0]?.icon ?? "forward"} size={17} />
          <span>{caption(g.label)}</span><Icon name="forward" size={12} />
        </button>)}
      </div>}
    </section>}
  </div>;
});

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

function capabilityDescription(c: Command, { text }: ReturnType<typeof useText>): string | undefined {
  const advisory = c.capability;
  if (!advisory) return;
  const status = advisory.support === "none" ? "export.capabilityMissing" :
    advisory.support === "companion" ? "export.capabilityCompanion" : "export.capabilityEmulated";
  return [`${advisory.target}: ${text(status)}`, advisory.companion, advisory.note].filter(Boolean).join(" · ");
}

export function CommandButton(props: { c: Command; compact?: boolean; measuring?: boolean }) {
  const { c } = props;
  const labels = useText();
  const { text, caption } = labels;
  const label = commandLabel(c, labels);
  const advisory = capabilityDescription(c, labels);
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
      onClick={props.measuring ? undefined : c.run}
      tabIndex={props.measuring ? -1 : undefined}
      disabled={off}
      aria-pressed={c.pressed}
      aria-haspopup={c.opensDialog ? "dialog" : undefined}
      aria-keyshortcuts={c.shortcut}
      aria-description={advisory}
      title={[label, c.shortcut, why, advisory].filter(Boolean).join(" · ")}
      data-command={props.measuring ? undefined : c.id}
      data-ribbon-navigation={!props.measuring && c.navigatesRibbon ? "" : undefined}
    >
      <Icon name={c.icon} />
      <span>{label}</span>
      {c.unavailable && <small className="soon">{text("ribbon.soon")}</small>}
      {advisory && !c.unavailable && <small className="cmd-capability" aria-hidden="true" data-capability={c.capability?.support}>!</small>}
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
  const resultsId = useId();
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

  useLayoutEffect(() => {
    const opener = document.activeElement;
    const input = box.current;
    input?.focus();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected &&
        (document.activeElement === document.body || document.activeElement === input)) opener.focus();
    };
  }, []);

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
          aria-controls={q && hits.length ? resultsId : undefined}
          aria-activedescendant={q && hits[cursor] ? `${resultsId}-${cursor}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setCursor(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setCursor((c) => Math.min(c + 1, Math.max(0, hits.length - 1)));
            else if (e.key === "ArrowUp") setCursor((c) => Math.max(c - 1, 0));
            else if (e.key === "Enter") choose(cursor);
            else if (e.key === "Escape") props.onClose();
            else return;
            e.preventDefault();
          }}
        />
        {q && hits.length === 0 && <p className="cmd-no-results muted" role="status">{text("ribbon.noCommand")}</p>}
        {!!q && hits.length > 0 && (
          <ul id={resultsId} className="cmd-results" role="listbox" aria-label={text("ribbon.commands")}>
            {hits.map(({ c, tab, group }, i) => (
              <li
                key={tab.id + c.id}
                id={`${resultsId}-${i}`}
                role="option"
                aria-selected={i === cursor}
                aria-description={capabilityDescription(c, labels)}
                title={capabilityDescription(c, labels)}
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
                {c.capability && !c.unavailable && <small className="muted" aria-hidden="true">!</small>}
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
