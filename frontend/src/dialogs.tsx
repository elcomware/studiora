import { useEffect, useState } from "react";
import { ModalSurface } from "./ModalSurface";
import { useText } from "./i18n/InterfaceLanguage";
import { Icon } from "./studio/icons";
import "./studio/tool-dialog.css";

// In-app dialogs in place of window.prompt and window.confirm. The browser
// popups look different in every shell, and the desktop webview (WebKitGTK)
// may not show them at all, so the server and desktop modes share these.
// <DialogHost /> is mounted once at the root; askText and askConfirm queue
// a dialog and resolve when it closes.

type Request =
  | { kind: "text"; message: string; initial: string; ok?: string; resolve: (v: string | null) => void }
  | { kind: "confirm"; message: string; ok?: string; danger: boolean; initialFocus?: "cancel"; resolve: (v: boolean) => void };

let queue: Request[] = [];
let notify: (() => void) | null = null;

function push(r: Request) {
  queue = [...queue, r];
  notify?.();
}

export function askText(message: string, initial = "", ok?: string): Promise<string | null> {
  return new Promise((resolve) => push({ kind: "text", message, initial, ok, resolve }));
}

export function askConfirm(message: string, opts: { ok?: string; danger?: boolean; initialFocus?: "cancel"; signal?: AbortSignal } = {}): Promise<boolean> {
  if (opts.signal?.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const abort = () => {
      queue = queue.filter((entry) => entry !== request);
      request.resolve(false);
      notify?.();
    };
    const request: Extract<Request, { kind: "confirm" }> = {
      kind: "confirm", message, ok: opts.ok, danger: opts.danger ?? false, initialFocus: opts.initialFocus,
      resolve: (answer) => {
        opts.signal?.removeEventListener("abort", abort);
        resolve(answer);
      },
    };
    opts.signal?.addEventListener("abort", abort, { once: true });
    push(request);
  });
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
    if (queue[0] !== req) return;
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
  // The question stands out; what follows from the answer reads below it.
  const [, question, detail] = /^(.+?\?)\s+(.+)$/s.exec(req.message) ?? [, req.message];
  const accept = () => close(req.kind === "text" ? text : true);
  const cancel = () => close(req.kind === "text" ? null : false);
  return (
    <ModalSurface
      className="app-dialog"
      role={req.kind === "confirm" ? "alertdialog" : "dialog"}
      labelledBy="app-dialog-message"
      focusId={req.kind === "text" ? "app-dialog-input" : (req.danger || req.initialFocus === "cancel") ? "app-dialog-cancel" : "app-dialog-ok"}
      selectInput={req.kind === "text"}
      dismissOnBackdrop
      onDismiss={cancel}
    >
      <form onSubmit={(e) => { e.preventDefault(); accept(); }}>
        <div className="app-dialog-body">
          {req.kind === "confirm" && <span className={req.danger ? "studio-tool-icon danger" : "studio-tool-icon"}>
            <Icon name={req.danger ? "trash" : "help"} size={20} />
          </span>}
          <div className="app-dialog-words">
            <p id="app-dialog-message"><strong>{question}</strong>{detail && <> <span>{detail}</span></>}</p>
            {req.kind === "text" && (
              <input id="app-dialog-input" aria-labelledby="app-dialog-message" value={text} onChange={(e) => setText(e.target.value)} />
            )}
          </div>
        </div>
        <div className="studio-tool-footer studio-tool-actions">
          <button id="app-dialog-cancel" type="button" onClick={cancel}>
            {uiText("common.cancel")}
          </button>
          <button
            id="app-dialog-ok"
            type="submit"
            className={req.kind === "confirm" && req.danger ? "primary danger-fill" : "primary"}
          >
            {req.ok ?? uiText("common.ok")}
          </button>
        </div>
      </form>
    </ModalSurface>
  );
}
