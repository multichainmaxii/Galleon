"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Headline } from "@/lib/recent";

/** The headline banner: what the bank last weighed and brewed, and the day's rates. */
export function Ticker({ first, standing }: { first: Headline[]; standing: string[] }) {
  const [recent, setRecent] = useState(first);
  useEffect(() => {
    let live = true;
    const fetchNow = () =>
      fetch("/api/recent")
        .then((response) => (response.ok ? response.json() : null))
        .then((list) => live && Array.isArray(list) && list.length && setRecent(list))
        .catch(() => {});
    fetchNow();
    const timer = window.setInterval(fetchNow, 45_000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, []);

  const items: { href?: string; text: string }[] = [...recent.slice(0, 10), ...standing.map((text) => ({ text }))];
  const run = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined}>
      {items.map((item, i) => (
        <li key={`${i}-${item.text}`}>
          {item.href ? (
            <Link href={item.href} tabIndex={hidden ? -1 : undefined}>
              {item.text}
            </Link>
          ) : (
            item.text
          )}
        </li>
      ))}
    </ul>
  );
  return (
    <section className="ticker" aria-label="Latest from the bank">
      <p className="masthead">
        <b>The Daily Galleon</b>
        <span>{recent.length ? "Fresh off the owl" : "Today's rates"}</span>
      </p>
      <div className="ticker-run" style={{ "--n": items.length } as React.CSSProperties}>
        {run(false)}
        {run(true)}
      </div>
    </section>
  );
}
