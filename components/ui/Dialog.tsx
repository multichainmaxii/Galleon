"use client";
/** A true modal. The browser traps focus, dims the page and handles Escape. */
import { useEffect, useRef, type ReactNode } from "react";

export function Dialog({ label, locked = false, onClose, children, className = "" }: {
  label: string; /** Refuse to close while something is in flight. */ locked?: boolean; onClose: () => void; children: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null), from = useRef<Element | null>(null);
  useEffect(() => {
    const d = ref.current;
    from.current ??= document.activeElement;
    if (d && !d.open) d.showModal();
    // The safe choice takes focus first, never the one that spends.
    d?.querySelector<HTMLElement>("[data-first]")?.focus();
    return () => {
      d?.close();
      // Back to whatever opened it, unless focus has already been given to something better.
      requestAnimationFrame(() => { const back = from.current; if (document.activeElement === document.body && back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true }); });
    };
  }, []);
  return (
    <dialog ref={ref} aria-label={label} className={`dialog ${className}`}
      onCancel={(e) => { e.preventDefault(); if (!locked) onClose(); }}
      onClose={() => {
        const d = ref.current;
        if (!d || d.open) return;
        // Browsers let a second Escape through. Stay up until the purchase has settled.
        if (locked) d.showModal(); else onClose();
      }}
      onClick={(e) => { if (e.target === ref.current && !locked) onClose(); }}>
      <div className="dialog-card">{children}</div>
    </dialog>
  );
}
