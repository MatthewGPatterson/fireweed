/** A modal dialog: centred on tablet and wider, a bottom sheet on phone. Esc and a click outside close it. */
import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '../lib/format.ts';
import './components.css';

export function Dialog({ onClose, labelledBy, sheet, className, children }: { onClose: () => void; labelledBy: string; sheet?: boolean; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const d = ref.current;
    // Where focus was, to give it back afterwards: React removes the dialog without close(), which would have.
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    if (d && !d.open) d.showModal();
    const onCancel = (e: Event) => {
      e.preventDefault();
      close.current();
    };
    d?.addEventListener('cancel', onCancel);
    return () => {
      d?.removeEventListener('cancel', onCancel);
      // Only once the dialog has really gone (not React's development double run), and only to a control still there.
      if (!d?.isConnected && opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={cx('dialog', sheet && 'is-sheet', className)}
      aria-labelledby={labelledBy}
      onClick={(e) => {
        if (e.target === ref.current) close.current();
      }}
    >
      <div className="dialog-panel">
        {sheet && <div className="fw-sheet-handle" aria-hidden="true" />}
        {children}
      </div>
    </dialog>
  );
}
