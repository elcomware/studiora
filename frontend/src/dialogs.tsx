import { useEffect, useRef, useState } from "react";
import { useText } from "./i18n/InterfaceLanguage";

// In-app dialogs in place of window.prompt and window.confirm. The browser
// popups look different in every shell, and the desktop webview (WebKitGTK)
// may not show them at all, so the server and desktop modes share these.
// <DialogHost /> is mounted once at the root; askText and askConfirm queue
// a dialog and resolve when it closes.

type Request =
  | { kind: "text"; message: string; initial: string; ok?: string; resolve: (v: string | null) => void }
  | { kind: "confirm"; message: string; ok?: string; danger: boolean; resolve: (v: boolean) => void };

let queue: Request[] = [];
let notify: (() => void) | null = null;

function push(r: Request) {
  queue = [...queue, r];
  notify?.();
}

export function askText(message: string, initial = "", ok?: string): Promise<string | null> {
  return new Promise((resolve) => push({ kind: "text", message, initial, ok, resolve }));
}

export function askConfirm(message: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => push({ kind: "confirm", message, ok: opts.ok, danger: opts.danger ?? false, resolve }));
}

export function DialogHost() {
  const [, setTick] = useState(0);
  useEffect(() => {
    notify = () => setTick((t) => t + 1);
    return () => {
      notify = null;
    };
  }, []);
  const req = queue[0];
  if (!req) return null;
  const close = (v: string | boolean | null) => {
    queue = queue.slice(1);
    if (req.kind === "text") req.resolve(typeof v === "string" ? v : null);
    else req.resolve(v === true);
    setTick((t) => t + 1);
  };
  return <Dialog key={queue.length + req.message} req={req} close={close} />;
}

function Dialog(props: { req: Request; close: (v: string | boolean | null) => void }) {
  const { req, close } = props;
  const { text: uiText } = useText();
  const [text, setText] = useState(req.kind === "text" ? req.initial : "");
  const input = useRef<HTMLInputElement>(null);
  const okButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (req.kind === "text") input.current?.select();
    else okButton.current?.focus();
  }, [req.kind]);
  const accept = () => close(req.kind === "text" ? text : true);
  const cancel = () => close(req.kind === "text" ? null : false);
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={cancel}>
      <form
        className="modal app-dialog"
        role={req.kind === "confirm" ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby="app-dialog-message"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            cancel();
          }
        }}
        onSubmit={(e) => {
          e.preventDefault();
          accept();
        }}
      >
        <p id="app-dialog-message">{req.message}</p>
        {req.kind === "text" && (
          <input ref={input} aria-labelledby="app-dialog-message" value={text} onChange={(e) => setText(e.target.value)} />
        )}
        <div className="actions">
          <button type="button" onClick={cancel}>
            {uiText("common.cancel")}
          </button>
          <button
            ref={okButton}
            type="submit"
            className={req.kind === "confirm" && req.danger ? "primary danger-fill" : "primary"}
          >
            {req.ok ?? uiText("common.ok")}
          </button>
        </div>
      </form>
    </div>
  );
}
