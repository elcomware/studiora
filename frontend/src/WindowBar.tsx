import { Events, System, Window } from "@wailsio/runtime";
import { useEffect, useState } from "react";
import brandLogo from "./assets/studiora-logo.png";
import { useText } from "./i18n/InterfaceLanguage";
import { shell } from "./shell";
import "./window-bar.css";

// Studiora's own top bar, the same in the desktop window and in a web browser.
// The bar is the launcher's top row; in Studio the project header takes its
// place, so the workspace loses no height. Where the desktop window has no
// system bar (Linux and Windows) it also moves the window and carries its
// buttons; a browser has those itself. --window-bar holds its height for
// everything that measures the window.
type Bar = "none" | "window" | "browser";

function useBar() {
  const [bar, setBar] = useState<Bar>("none");
  useEffect(() => {
    let active = true;
    void shell().then((info) => {
      if (active) setBar(info.browser ? "browser" : info.windowBar ? "window" : "none");
    }, () => undefined);
    return () => { active = false; };
  }, []);
  return bar;
}

// The window manager can maximise too (keyboard, snapping), so the button
// asks the window after every change of size.
function useMaximised() {
  const [maximised, setMaximised] = useState(false);
  useEffect(() => {
    let active = true;
    let timer = 0;
    const read = () => void Window.IsMaximised().then((now) => { if (active) setMaximised(now); }, () => undefined);
    const later = () => { window.clearTimeout(timer); timer = window.setTimeout(read, 120); };
    read();
    window.addEventListener("resize", later);
    return () => { active = false; window.clearTimeout(timer); window.removeEventListener("resize", later); };
  }, []);
  return maximised;
}

// Like the system's own buttons, these stay out of the Tab order: the desktop
// has its keys for them (Alt+F4, Super+Up). They never take the focus, so a
// text being written stays open.
function WindowButtons() {
  const { text } = useText();
  const maximised = useMaximised();
  useEffect(() => { document.documentElement.toggleAttribute("data-window-maximised", maximised); }, [maximised]);
  const size = text(maximised ? "window.restore" : "window.maximise");
  const button = (name: string, label: string, run: () => Promise<unknown>, path: string) =>
    <button type="button" className={`window-button window-${name}`} tabIndex={-1} aria-label={label} title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => { void run().catch(() => undefined); }}>
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d={path} /></svg>
    </button>;
  return <div className="window-buttons">
    {button("minimise", text("window.minimise"), () => Window.Minimise(), "M1.5 6.5h9")}
    {button("maximise", size, () => Window.ToggleMaximise(),
      maximised ? "M1.5 4.5h6v6h-6zM4.5 4.5v-3h6v6h-3" : "M1.5 1.5h9v9h-9z")}
    {button("close", text("window.close"), () => Window.Close(), "M1.5 1.5l9 9M10.5 1.5l-9 9")}
  </div>;
}

const dragsWindow = (event: MouseEvent) => event.target instanceof Element &&
  getComputedStyle(event.target).getPropertyValue("--window-area").trim() === "drag";

export function WindowBar() {
  const bar = useBar();
  const own = bar === "window";
  useEffect(() => {
    if (bar !== "browser") return;
    document.documentElement.dataset.windowBar = "browser";
    return () => { delete document.documentElement.dataset.windowBar; };
  }, [bar]);
  useEffect(() => {
    if (!own) return;
    const root = document.documentElement;
    root.dataset.windowBar = System.IsWindows() ? "windows" : "linux";
    // The bar is in three places (launcher, Studio, dialogs): one listener.
    const resize = (event: MouseEvent) => {
      if (dragsWindow(event)) void Window.ToggleMaximise().catch(() => undefined);
    };
    // On Linux the desktop takes over once a press on the bar becomes a drag.
    let pressed: { x: number; y: number } | null = null;
    const press = (event: MouseEvent) => {
      // The bar takes neither the focus nor a text selection.
      if (dragsWindow(event)) event.preventDefault();
      pressed = event.button === 0 && event.detail === 1 && !System.IsWindows() && dragsWindow(event)
        ? { x: event.clientX, y: event.clientY } : null;
    };
    const move = (event: MouseEvent) => {
      if (!pressed) return;
      if (!(event.buttons & 1)) { pressed = null; return; }
      if (Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 3) return;
      pressed = null;
      void Events.Emit("studiora:window-move").catch(() => undefined);
    };
    // The page's own menu (Reload, Back) has no place on a title bar.
    const menu = (event: MouseEvent) => { if (dragsWindow(event)) event.preventDefault(); };
    // Moving into the page canvas blurs the window but does not leave it.
    const focus = () => window.setTimeout(() => { root.toggleAttribute("data-window-inactive", !document.hasFocus()); });
    window.addEventListener("mousedown", press);
    window.addEventListener("mousemove", move);
    window.addEventListener("dblclick", resize);
    window.addEventListener("contextmenu", menu);
    window.addEventListener("focus", focus);
    window.addEventListener("blur", focus);
    return () => {
      delete root.dataset.windowBar;
      root.removeAttribute("data-window-inactive");
      window.removeEventListener("mousedown", press);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("dblclick", resize);
      window.removeEventListener("contextmenu", menu);
      window.removeEventListener("focus", focus);
      window.removeEventListener("blur", focus);
    };
  }, [own]);
  return bar !== "none" ? <div className="window-bar"><img src={brandLogo} alt="Studiora" height={18} /></div> : null;
}

// After the app in the page: WebView2 adds up the title-bar areas in page
// order, so the buttons and the top resize edge must come after Studio's bar.
export function WindowControls() {
  return useBar() === "window" ? <><WindowButtons /><div className="window-edge" /></> : null;
}

// An open dialog makes everything outside it inert, but the window must still
// move, resize and close. The dialog therefore carries the bar as well.
export function ModalWindowBar() {
  return useBar() === "window" ? <div className="window-bar-modal"><WindowButtons /></div> : null;
}
