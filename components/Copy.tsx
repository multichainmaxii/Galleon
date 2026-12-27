"use client";

import { useState } from "react";
import { CopyIcon } from "./Icons";

/** A pill that copies its full value and shows a shortened form. */
export function Copy({ value, label, className }: { value: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className ? `pill ${className}` : "pill"}
      title={value}
      aria-label={copied ? "Copied" : `Copy ${value}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          window.prompt("Copy", value);
        }
      }}
    >
      {copied ? "Copied" : label}
      {CopyIcon}
    </button>
  );
}
