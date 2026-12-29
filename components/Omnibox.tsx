"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { SearchIcon } from "./Icons";
import { warmRide } from "./Ride";
import { hailCart } from "@/lib/stage";

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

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
        // The cart takes it from here; without one, walk.
        if (!hailCart(`/go/${text}`, text)) startTransition(() => router.push(`/go/${text}`));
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
          onFocus={warmRide}
          placeholder="Paste any wallet or token address…"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-note` : undefined}
        />
        <button className="button" type="submit" disabled={pending}>
          {pending ? "Opening…" : "Open the vault"}
        </button>
      </div>
      {error && (
        <p id={`${id}-note`} className="omni-meta bad" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
