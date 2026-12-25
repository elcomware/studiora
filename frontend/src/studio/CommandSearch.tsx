import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./icons";
import { useText } from "../i18n/InterfaceLanguage";
import { finderRank } from "./finderRanking";
import type { Command, CommandHelp, Tab } from "./Ribbon";

// CommandSearch finds any command by name or keyword and runs it, or, for
// an unavailable one, says when it comes. It opens over the Studio as a
// small dialog, so the ribbon keeps only the region tabs' commands.
export default function CommandSearch(props: {
  tabs: Tab[]; label: (c: Command) => string; help: (c: Command) => CommandHelp;
  onReveal: (tab: string) => void; onClose: () => void;
}) {
  const { text, caption } = useText();
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState<number | null>(null);
  const box = useRef<HTMLInputElement>(null);
  const resultsId = useId();
  const all = useMemo(
    () => props.tabs.flatMap((t) => t.groups.flatMap((g) => g.commands.map((c) => ({ c, tab: t, group: g.label })))),
    [props.tabs],
  );
  const hits = useMemo(() => {
    if (!q.trim()) return [];
    return all.map(hit => ({
      ...hit,
      rank: finderRank(q, {
        labels: [hit.c.label, props.label(hit.c)],
        terms: hit.c.keywords,
        context: [hit.c.action, hit.tab.label, caption(hit.tab.label), hit.group, caption(hit.group)].join(" "),
      }),
    })).filter(hit => hit.rank >= 0)
      .sort((a, b) => a.rank - b.rank || Number(!!a.c.disabled) - Number(!!b.c.disabled))
      .slice(0, 8);
  }, [q, all, props.label, caption]);
  // A fuzzy suggestion needs an intentional arrow or pointer choice.
  const active = cursor ?? ((hits[0]?.rank ?? 4) < 4 ? 0 : -1);

  const about = (c: Command) => {
    const { detail, status, note } = props.help(c);
    return [detail, status, note].filter(Boolean).join(" · ") || undefined;
  };
  const chosen = q && hits[active] ? props.help(hits[active].c) : undefined;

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
    if (hit.c.disabled || hit.c.unavailable) {
      setCursor(i);
      return;
    }
    props.onReveal(hit.tab.id);
    hit.c.run?.();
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
          aria-activedescendant={q && hits[active] ? `${resultsId}-${active}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setCursor(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setCursor(Math.min(active + 1, hits.length - 1));
            else if (e.key === "ArrowUp") setCursor(hits.length ? Math.max(active - 1, 0) : -1);
            else if (e.key === "Enter") choose(active);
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
                aria-selected={i === active}
                aria-disabled={!!(c.disabled || c.unavailable) || undefined}
                aria-description={about(c)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(i);
                }}
              >
                <Icon name={c.icon} />
                <span className="grow">
                  {props.label(c)}{" "}
                  <small className="muted">
                    · {caption(tab.label)} › {caption(group)}
                  </small>
                </span>
                {c.shortcut && <kbd className="muted small">{c.shortcut}</kbd>}
                {c.unavailable && <small className="soon">{caption(c.unavailable)}</small>}
                {c.disabled && !c.unavailable && <small className="muted">{caption(c.disabled)}</small>}
              </li>
            ))}
          </ul>
        )}
        {/* Each option already carries this as its description. */}
        {chosen && (chosen.detail || chosen.status) && <p className="cmd-about small" aria-hidden="true">
          {chosen.detail && <span>{chosen.detail}</span>}
          {chosen.status && <span><b>{chosen.status}</b> {chosen.note}</span>}
        </p>}
        {!q && <p className="muted small">{text("ribbon.searchHelp")}</p>}
      </div>
    </div>
  );
}
