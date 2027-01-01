"use client";
/** The shared pane of smoked glass: a bottom sheet on phones, the right-hand side on wide screens. */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type UIEvent } from "react";
import { getState } from "@/lib/store";
import { leave } from "./ui";

export function Panel({ title, tag, className = "", children, foot, onClose = leave }: {
  title: string; tag: string; className?: string; children: ReactNode; foot?: ReactNode; onClose?: () => void;
}) {
  const box = useRef<HTMLElement>(null), id = useId(), [tall, setTall] = useState<boolean | null>(null);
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
        // The button that opened it may be hidden by now, as the ones on the title are, and then it will not take focus.
        for (const next of [from, document.querySelector<HTMLElement>(place ? `.dock [data-place="${place}"]` : "[data-wizard]"), document.querySelector<HTMLElement>(".street canvas")]) {
          if (!next?.isConnected || next === document.body) continue;
          next.focus({ preventScroll: true });
          if (document.activeElement === next) return;
        }
      });
    };
  }, []);
  // Written straight to the element: a scroll should never redraw a shelf.
  const scrolled = (e: UIEvent<HTMLElement>) => box.current?.toggleAttribute("data-scrolled", e.currentTarget.scrollTop > 3);
  return (
    <section ref={box} role="dialog" aria-labelledby={id} tabIndex={-1} className={`panel ${className}`} data-tall={tall === true} data-moved={tall !== null}>
      <button type="button" className="panel-grip" aria-expanded={tall === true} aria-label={tall ? "Make this panel shorter" : "Make this panel taller"} onClick={() => setTall(!tall)} />
      <header className="panel-head">
        <div><h2 id={id} tabIndex={-1} data-long={title.length > 20}>{title}</h2><p>{tag}</p></div>
        <button type="button" className="btn panel-close" onClick={onClose} aria-label={`Close ${title}`}>Close</button>
      </header>
      <div className="panel-body" onScroll={scrolled}>{children}</div>
      {foot && <footer className="panel-foot">{foot}</footer>}
    </section>
  );
}

export function Tabs<T extends string>({ label, tabs, value, onChange, children }: {
  label: string; tabs: readonly { id: T; name: string; count?: number }[]; value: T; onChange: (id: T) => void; children: ReactNode;
}) {
  const id = useId(), row = useRef<HTMLDivElement>(null), turned = useRef(value);
  // A new page starts at its top, unless the tabs themselves were already in view.
  useEffect(() => {
    if (turned.current === value) return;
    turned.current = value;
    const body = row.current?.closest(".panel-body"), top = (row.current?.parentElement?.offsetTop ?? 0) - 14; if (body && body.scrollTop > top) body.scrollTop = Math.max(0, top);
  }, [value]);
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
