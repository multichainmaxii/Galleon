"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { SearchIcon } from "./Icons";

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const EXAMPLES = [
  ["BONK", "/assay/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"],
  ["USDC", "/assay/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"],
];

/** One box for both counters: paste a wallet or a token and the bank works out which it is. */
export function Omnibox({ id: anchor }: { id?: string }) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <form
      id={anchor}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        // Accept a pasted explorer link as well as a bare address.
        const text = value.trim().split(/[/?#]/).filter(Boolean).find((part) => ADDRESS.test(part)) ?? value.trim();
        if (!ADDRESS.test(text)) {
          setError("That doesn't read as a Solana address: 32 to 44 letters and numbers.");
          return;
        }
        setError("");
        startTransition(() => router.push(`/go/${text}`));
      }}
    >
      <div className="omnibox">
        {SearchIcon}
        <label htmlFor={id} className="visually-hidden">
          Wallet or token address
        </label>
        <input
          id={id}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Paste any wallet or token address…"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-note`}
        />
        <button className="button" type="submit" disabled={pending}>
          {pending ? "Opening…" : "Open the vault"}
        </button>
      </div>
      <p id={`${id}-note`} className={`omni-meta${error ? " bad" : ""}`} role={error ? "alert" : undefined}>
        {error || (
          <>
            <span>No wallet connection. Try</span>
            {EXAMPLES.map(([name, href]) => (
              <Link key={name} className="chip" href={href}>
                {name}
              </Link>
            ))}
          </>
        )}
      </p>
    </form>
  );
}
