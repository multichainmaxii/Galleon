"use client";
/** The shared oak panel: a bottom sheet on phones, a right-hand panel on wide screens. */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { getState } from "@/lib/store";
import { CloseIcon } from "./Icons";
import { Sign } from "./Sign";
import { leave } from "./ui";

export function Panel({ title, tag, icon, className = "", children, foot, onClose = leave }: {
  title: string; tag: string; icon: ReactNode; className?: string; children: ReactNode; foot?: ReactNode; onClose?: () => void;
}) {
  const box = useRef<HTMLElement>(null), id = useId(), [tall, setTall] = useState(false);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const from = document.activeElement instanceof HTMLElement ? document.activeElement : null, place = getState().place;
    box.current?.focus({ preventScroll: true });
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) { e.preventDefault(); close.current(); }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      // Hand focus back once the panel has gone, unless another panel has taken it.
      requestAnimationFrame(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        const next = from?.isConnected && from !== document.body && from.offsetParent ? from : document.querySelector<HTMLElement>(place ? `[data-place="${place}"]` : "[data-wizard]");
        next?.focus({ preventScroll: true });
      });
    };
  }, []);
  return (
    <section ref={box} role="dialog" aria-labelledby={id} tabIndex={-1} className={`panel ${className}`} data-tall={tall}>
      <button type="button" className="panel-grip" aria-expanded={tall} aria-label={tall ? "Make this panel shorter" : "Make this panel taller"} onClick={() => setTall(!tall)}><span /></button>
      <header className="panel-head">
        <span className="panel-badge">{icon}</span>
        <div><h2 id={id}>{title.length < 21 ? <Sign text={title} size={title.length > 18 ? 18.5 : 21} /> : title}</h2><p>{tag}</p></div>
        <button type="button" className="btn btn-icon btn-cream" onClick={onClose} aria-label={`Close ${title}`}><CloseIcon /></button>
      </header>
      <div className="panel-body">{children}</div>
      {foot && <footer className="panel-foot">{foot}</footer>}
    </section>
  );
}

export function Tabs<T extends string>({ label, tabs, value, onChange, children }: {
  label: string; tabs: readonly { id: T; name: string; count?: number }[]; value: T; onChange: (id: T) => void; children: ReactNode;
}) {
  const id = useId(), row = useRef<HTMLDivElement>(null);
  const key = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === value), n = tabs.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i + n - 1) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    onChange(tabs[to].id);
    row.current?.querySelectorAll<HTMLElement>("[role=tab]")[to]?.focus();
  };
  return (
    <div className="tabs">
      <div ref={row} role="tablist" aria-label={label} className="tab-row" onKeyDown={key}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`${id}-${t.id}`} aria-selected={t.id === value} aria-controls={`${id}-panel`} tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)}>
            {t.name}{t.count ? <span className="tab-count">{t.count}</span> : null}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`} className="tab-body">{children}</div>
    </div>
  );
}
