import { useLayoutEffect, useRef, type ReactNode } from "react";
import { ModalWindowBar } from "./WindowBar";

// The browser's modal stack makes the workspace inert and also lets a
// confirmation sit on top of a tool dialog. No overlay-specific key trap.
export function ModalSurface(props: {
  className: string;
  labelledBy: string;
  describedBy?: string;
  role?: "dialog" | "alertdialog";
  focusId?: string;
  selectInput?: boolean;
  dismissOnBackdrop?: boolean;
  fallbackFocus?: () => HTMLElement | null;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { focusId, selectInput } = props;
  const fallbackFocus = useRef(props.fallbackFocus);
  fallbackFocus.current = props.fallbackFocus;
  useLayoutEffect(() => {
    const modal = ref.current!;
    const opener = document.activeElement;
    modal.showModal();
    const field = focusId ? document.getElementById(focusId) : null;
    if (field instanceof HTMLElement && modal.contains(field)) {
      for (let details = field.closest("details"); details; details = details.parentElement?.closest("details") ?? null) {
        if (!modal.contains(details)) break;
        details.open = true;
      }
      field.focus();
      if (selectInput && field instanceof HTMLInputElement) field.select();
    }
    return () => {
      modal.close();
      const target = opener instanceof HTMLElement && opener.isConnected && opener !== document.body
        ? opener : fallbackFocus.current?.();
      target?.focus({ preventScroll: true });
    };
  }, [focusId, selectInput]);

  return (
    <dialog
      ref={ref}
      className={`modal managed-dialog ${props.className}`}
      role={props.role}
      aria-modal="true"
      aria-labelledby={props.labelledBy}
      aria-describedby={props.describedBy}
      onCancel={(e) => { e.preventDefault(); props.onDismiss(); }}
      onMouseDown={(e) => {
        if (props.dismissOnBackdrop && e.target === e.currentTarget) {
          const box = e.currentTarget.getBoundingClientRect();
          if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) props.onDismiss();
        }
      }}
    >
      {props.children}
      <ModalWindowBar />
    </dialog>
  );
}
