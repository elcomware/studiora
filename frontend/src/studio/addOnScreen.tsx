import { Component, useEffect, useState, type ComponentType, type ReactNode } from "react";
import type { ExtraPanel } from "./addOnExtras";
import { useText } from "../i18n/InterfaceLanguage";
import type { IconName } from "./icons";
import { ToolDialog } from "./ToolDialog";

const copy = {
  en: { failed: "This screen could not open. Your project is safe, and everything else keeps working.", loading: "Loading…" },
  fr: { failed: "Cet écran n’a pas pu s’ouvrir. Votre projet est intact, et tout le reste fonctionne.", loading: "Chargement…" },
};

const made = new Map<string, Promise<unknown>>();

function load<Props>(panel: ExtraPanel, host: unknown) {
  const base = `/add-on/${panel.id}/${panel.version}`;
  let screen = made.get(base) as Promise<ComponentType<Props>> | undefined;
  if (!screen) {
    if (panel.styled) {
      const style = document.createElement("link");
      style.rel = "stylesheet";
      style.href = `${base}/ui.css`;
      document.head.append(style);
    }
    screen = import(/* @vite-ignore */ `${base}/ui.js`).then((module) => module.default(host) as ComponentType<Props>);
    made.set(base, screen);
    // A screen that failed may work the next time.
    screen.catch(() => made.delete(base));
  }
  return screen;
}

class Guard extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** A screen an add-on brings, in the app's own frame. Without props it still waits for them. */
export function AddOnScreen<Props extends object>({ panel, host, props, icon, size, failed: broken, onClose }: {
  panel: ExtraPanel; host: unknown; props: Props | null; icon: IconName; size: "workspace" | "settings"; failed?: boolean; onClose: () => void;
}) {
  const { locale } = useText(), say = copy[locale === "fr" ? "fr" : "en"];
  const [Screen, setScreen] = useState<ComponentType<Props> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let left = false;
    load<Props>(panel, host).then((screen) => { if (!left) setScreen(() => screen); }, () => { if (!left) setFailed(true); });
    return () => { left = true; };
  }, [panel, host]);
  const sorry = <p className="banner error" role="alert">{say.failed}</p>;
  return <ToolDialog title={panel.name[locale] ?? panel.name.en} icon={icon} size={size} done onClose={onClose}>
    {failed || broken ? sorry : !Screen || !props ? <p className="muted" role="status">{say.loading}</p>
      : <Guard fallback={sorry}><Screen {...props} /></Guard>}
  </ToolDialog>;
}
