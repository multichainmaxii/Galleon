"use client";

import { useState } from "react";

export function ShareActions({ text, path, card }: { text: string; path: string; card: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => new URL(path, window.location.origin).toString();

  return (
    <div className="share-actions">
      <button
        type="button"
        className="button small"
        onClick={() => {
          const intent = new URL("https://x.com/intent/post");
          intent.searchParams.set("text", text);
          intent.searchParams.set("url", url());
          window.open(intent, "_blank", "noopener,noreferrer");
        }}
      >
        Post to X
      </button>
      <button
        type="button"
        className="button ghost small"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url());
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          } catch {
            window.prompt("Copy this link", url());
          }
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
      <a className="button ghost small" href={card} download>
        Save card
      </a>
    </div>
  );
}
