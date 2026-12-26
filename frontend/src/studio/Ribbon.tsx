import type { CapabilityAdvisory } from "./capabilities";
import { lazy, memo, Suspense, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";
import { BackArrow } from "./BackArrow";
import { RibbonTips } from "./RibbonTips";
import { useText } from "../i18n/InterfaceLanguage";
import { isMessage, type Message } from "../i18n/messages";
import { useRovingButtons } from "./rovingButtons";
import { useRibbonKeyTips } from "./ribbonKeyTips";
import { reconcileRibbon, runRibbonCommand, type CommandRoute } from "./ribbonSnapshot";
import "./ribbon-collapse.css";
import "./ribbon-responsive.css";

const CommandSearch = lazy(() => import("./CommandSearch"));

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
  // short is what the button shows when the whole name would make it wide.
  // The tooltip, the command finder and screen readers keep the whole name.
  // Its words must stand in that name as they are, for people who speak commands.
  short?: string;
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
  // paid: part of a plan this computer does not have. It opens and says so.
  paid?: boolean;
  // tip explains the command; without one, a "tip.<id>" message is used.
  tip?: Message;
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
  // Text in a header or footer keeps its Editor beside the region's own tab.
  const room = contextual.some((tab) => tab.id === "editor") && contextual.some((tab) => ["header", "sidebar", "footer", "slideshow"].includes(tab.id)) ? 3 : 2;
  const chosen = current
    ? [current, ...contextual.filter((tab) => tab !== current).slice(0, room - 1)]
    : contextual.slice(0, room);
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
  // onHelp shows the "?" button at the right end of the tab row.
  onHelp?: () => void;
}) {
  const labels = useText();
  const { text, caption } = labels;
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
      <RibbonTips root={root} reset={`${props.active}/${props.fileOpen}/${props.palette}/${showingPanel}`} />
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
        {props.onHelp && (
          <button className="ribbon-help" aria-label={text("common.help")} title={text("ribbon.help")} onClick={() => { setPeek(false); props.onHelp?.(); }}>
            ?
          </button>
        )}
        {props.fileOpen && props.fileMenu}
      </div>
      {props.palette && <Suspense fallback={null}>
        <CommandSearch tabs={view} label={c => commandLabel(c, labels)} help={c => commandHelp(c, labels)}
          onReveal={props.onActivate} onClose={() => props.onPalette(false)} />
      </Suspense>}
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
            if (!command || command.ariaDisabled === "true") return;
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
        if ((event.target as Element).closest('button.cmd:not([aria-disabled="true"])')) trigger.current?.focus({ preventScroll: true });
      }}
      onClick={(event) => {
        if ((event.target as Element).closest('button.cmd:not([aria-disabled="true"])')) reset();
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

// layout groups runs of small commands into stacks of up to three. The stacks
// of a run differ by one at most, so four make two pairs, not three and one.
export function layout(commands: Command[]): (Command | Command[])[] {
  const out: (Command | Command[])[] = [];
  for (let i = 0; i < commands.length;) {
    let end = i;
    while (commands[end]?.small) end++;
    if (end === i) { out.push(commands[i++]); continue; }
    for (let stacks = Math.ceil((end - i) / 3); stacks > 0; stacks--) {
      const size = Math.ceil((end - i) / stacks);
      out.push(commands.slice(i, i + size));
      i += size;
    }
  }
  return out;
}

function commandLabel(c: Command, { text, caption }: ReturnType<typeof useText>) {
  const name = caption(c.label);
  return c.action ? text(c.action === "add" ? "ribbon.actionAdd" : "ribbon.actionSelect", { name }) : name;
}

function capabilityStatus(c: Command, { text }: ReturnType<typeof useText>): string | undefined {
  const advisory = c.capability;
  if (!advisory) return;
  const status = advisory.support === "none" ? "export.capabilityMissing" :
    advisory.support === "companion" ? "export.capabilityCompanion" : "export.capabilityEmulated";
  return [`${advisory.target}: ${text(status)}`, advisory.companion].filter(Boolean).join(" · ");
}

// What a command's tooltip says below its name: why it is unavailable or what
// it does, then how the project's home target treats what it adds.
export type CommandHelp = { detail?: string; status?: string; note?: string };
function commandHelp(c: Command, labels: ReturnType<typeof useText>): CommandHelp {
  const { text, caption } = labels;
  const own = `tip.${c.id}`;
  const tip = c.tip ?? (isMessage(own) ? own : undefined);
  const why = c.unavailable ? text("ribbon.coming", { reason: caption(c.unavailable) }) : c.disabled && caption(c.disabled);
  return { detail: [why, c.paid && text("ribbon.paid"), tip && text(tip)].filter(Boolean).join(" · ") || undefined, status: capabilityStatus(c, labels), note: c.capability?.note };
}

export function CommandButton(props: { c: Command; compact?: boolean; measuring?: boolean }) {
  const { c } = props;
  const labels = useText();
  const { text, caption } = labels;
  const label = commandLabel(c, labels);
  // The Elements and Components tabs already say that these add something.
  const brief = c.action === "add" && /^(insert|add|wave)-/.test(c.id);
  const shown = c.short ? caption(c.short) : brief ? caption(c.label) : label;
  const { detail, status, note } = commandHelp(c, labels);
  const off = !!c.unavailable || !!c.disabled;
  // A name that is already on the button needs no tooltip of its own.
  const tipped = !props.measuring && !!(detail || status || c.shortcut || c.short);
  return (
    <button
      className={[
        "cmd",
        c.primary ? "primary" : "",
        c.unavailable ? "unavailable" : "",
        props.compact ? "compact" : "",
        c.small ? "small" : "",
        c.paid ? "paid" : "",
      ]
        .join(" ")
        .trim()}
      onClick={props.measuring || off ? undefined : c.run}
      tabIndex={props.measuring ? -1 : undefined}
      // Not "disabled": the arrow keys must reach it, and its tooltip says why.
      aria-disabled={off || undefined}
      aria-label={shown !== label ? label : undefined}
      aria-pressed={c.pressed}
      aria-haspopup={c.opensDialog ? "dialog" : undefined}
      aria-keyshortcuts={c.shortcut}
      aria-description={[detail, status, note].filter(Boolean).join(" · ") || undefined}
      data-ribbon-tip={tipped ? label : undefined}
      data-ribbon-detail={tipped ? detail : undefined}
      data-ribbon-status={tipped ? status : undefined}
      data-ribbon-note={tipped ? note : undefined}
      data-ribbon-shortcut={tipped ? c.shortcut : undefined}
      data-command={props.measuring ? undefined : c.id}
      data-ribbon-navigation={!props.measuring && c.navigatesRibbon ? "" : undefined}
    >
      <Icon name={c.icon} />
      <span>{shown}</span>
      {c.paid && <i className="paid-mark" aria-hidden="true"><Icon name="lock" size={9} /></i>}
      {c.unavailable && <small className="soon">{text("ribbon.soon")}</small>}
    </button>
  );
}
