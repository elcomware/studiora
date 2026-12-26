import * as React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Desktop, type Workspace } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import type { ExtraPanel } from "./addOnExtras";
import { AddOnScreen } from "./addOnScreen";
import { Icon } from "./icons";

/** What a screen in the place "project" may use, contract 1 (docs/contracts). */
const host = { contract: 1, React, Icon };
export type ProjectPanelHost = typeof host;

export type ProjectPanelProps = {
  project: { name: string; slug: string; kind: string };
  locale: string;
  /** What the add-on keeps in this project, or null. */
  settings: Record<string, unknown> | null;
  /** Keeps other settings in the project; null removes them. */
  save: (settings: Record<string, unknown> | null) => Promise<void>;
};

/** The screen that sets an add-on up for one project. */
export default function ProjectPanel({ panel, ws, onClose }: { panel: ExtraPanel; ws: Workspace; onClose: () => void }) {
  const { locale } = useText();
  const { dir, manifest } = ws;
  const [settings, setSettings] = useState<ProjectPanelProps["settings"] | undefined>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let left = false;
    Desktop.AddOnSettings(dir, panel.id).then((text) => { const found = text ? JSON.parse(text) : null; if (!left) setSettings(found); })
      .catch(() => { if (!left) setFailed(true); });
    return () => { left = true; };
  }, [dir, panel.id]);
  const save = useCallback(async (next: ProjectPanelProps["settings"]) => {
    await Desktop.SaveAddOnSettings(dir, panel.id, next ? JSON.stringify(next) : "");
    setSettings(next);
  }, [dir, panel.id]);
  const project = useMemo(() => ({ name: manifest.name, slug: manifest.slug, kind: manifest.kind }), [manifest]);
  return <AddOnScreen panel={panel} host={host} icon="tag" size="settings" failed={failed} onClose={onClose}
    props={settings === undefined ? null : { project, locale, settings, save } satisfies ProjectPanelProps} />;
}
