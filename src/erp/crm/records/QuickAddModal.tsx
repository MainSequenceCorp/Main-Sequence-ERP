import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function QuickAddModal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return createPortal(
    <dialog
      aria-labelledby="crm-quick-add-heading"
      className="crm-quick-add-dialog"
      onCancel={event => { event.preventDefault(); onClose(); }}
      ref={dialogRef}
    >
      {children}
    </dialog>,
    document.body,
  );
}
