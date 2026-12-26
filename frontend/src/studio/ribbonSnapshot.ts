import type { Command, Group, Tab } from "./Ribbon";

export type CommandRoute = readonly [tab: string, group: string, command: string];

export function runRibbonCommand(tabs: Tab[], [tab, group, command]: CommandRoute) {
  const found = tabs.find((item) => item.id === tab)?.groups.find((item) => item.label === group)?.commands.find((item) => item.id === command);
  if (found && !found.disabled && !found.unavailable) found.run?.();
}

function sameCommand(a: Command, b: Command): boolean {
  const aa = a.capability, bb = b.capability;
  return a.id === b.id && a.label === b.label && a.icon === b.icon &&
    !!a.run === !!b.run && a.unavailable === b.unavailable && a.disabled === b.disabled &&
    a.pressed === b.pressed && a.primary === b.primary && a.small === b.small &&
    a.keywords === b.keywords && a.action === b.action && a.opensDialog === b.opensDialog && a.paid === b.paid &&
    a.navigatesRibbon === b.navigatesRibbon && (
      aa === bb || !!aa && !!bb && aa.target === bb.target && aa.support === bb.support &&
      aa.note === bb.note && aa.companion === bb.companion
    );
}

function sameItems<T>(a: readonly T[], b: readonly T[]) {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

function groupView(old: Group | undefined, group: Group, tabId: string, dispatch: (route: CommandRoute) => void): Group {
  const prior = old?.label === group.label ? old : undefined;
  const commands = group.commands.map((command, i) => {
    const earlier = prior?.commands[i];
    if (earlier && sameCommand(earlier, command)) return earlier;
    const route: CommandRoute = [tabId, group.label, command.id];
    return { ...command, run: command.run ? () => dispatch(route) : undefined };
  });
  if (prior && prior.hidden === group.hidden && sameItems(prior.commands, commands)) return prior;
  return { ...group, commands };
}

// Visual state can stay identical across document edits. Retain those
// groups, while routing every action through the latest committed command.
export function reconcileRibbon(before: Tab[], current: Tab[], dispatch: (route: CommandRoute) => void): Tab[] {
  const next = current.map((tab, i) => {
    const prior = before[i]?.id === tab.id ? before[i] : before.find((item) => item.id === tab.id);
    const groups = tab.groups.map((group, j) => groupView(prior?.groups[j], group, tab.id, dispatch));
    if (prior && prior.label === tab.label && prior.contextual === tab.contextual &&
        prior.contextRelevant === tab.contextRelevant && prior.empty === tab.empty && sameItems(prior.groups, groups)) return prior;
    return { ...tab, groups };
  });
  return sameItems(before, next) ? before : next;
}
