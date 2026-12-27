"use client";

import { useState } from "react";

export function ShareBar({ text, path, card }: { text: string; path: string; card: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => new URL(path, window.location.origin).toString();

  return (
    <div className="sharebar">
      <button
        type="button"
        className="button ghost small"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url());
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            window.prompt("Copy this link", url());
          }
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
      <button
        type="button"
        className="button ghost small"
        onClick={() => {
          const intent = new URL("https://x.com/intent/post");
          intent.searchParams.set("text", text);
          intent.searchParams.set("url", url());
          window.open(intent, "_blank", "noopener,noreferrer");
        }}
      >
        Post to X
      </button>
      <a className="button ghost small" href={card} download>
        Save the card
      </a>
      <button type="button" className="button ghost small" onClick={() => window.print()}>
        Print
      </button>
    </div>
  );
}
