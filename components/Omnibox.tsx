"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { sparkle } from "@/lib/sound";
import { hailCart } from "@/lib/stage";
import { tell } from "./Stage";

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Pulls an address out of whatever was pasted: a bare address, or an explorer or market link that ends in one. */
function read(text: string): string {
  const trimmed = text.trim();
  if (ADDRESS.test(trimmed)) return trimmed;
  const found = trimmed.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/g);
  return found ? found[found.length - 1] : trimmed;
}

/** The one search box: a wand over a cauldron. A wallet goes to the Counting House, a token to the Assay Office. */
export function Omnibox({ id }: { id: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [charmed, setCharmed] = useState(false);
  const was = useRef(false);

  const change = (text: string) => {
    setValue(text);
    setError("");
    const good = ADDRESS.test(read(text));
    setCharmed(good);
    if (good && !was.current) {
      sparkle();
      tell("hall", "sparkle");
    }
    was.current = good;
  };

  return (
    <form
      id={id}
      className={charmed ? "omni charmed" : "omni"}
      onSubmit={(event) => {
        event.preventDefault();
        const address = read(value);
        if (!ADDRESS.test(address)) {
          setError("That doesn't read as a Solana address: 32 to 44 letters and numbers.");
          return;
        }
        const href = `/go/${address}`;
        if (!hailCart(href, address)) router.push(href);
      }}
    >
      <label htmlFor={`${id}-input`}>Paste a wallet to open your vault, or a token to brew its verdict</label>
      <div className="omni-row">
        <span className="wand" aria-hidden="true">
          <i />
        </span>
        <input
          id={`${id}-input`}
          value={value}
          onChange={(event) => change(event.target.value)}
          placeholder="Wallet or token address"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button type="submit" className="button big">
          Open the vault
        </button>
      </div>
      <span className="omni-sparks" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </span>
      {error && (
        <p className="omni-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
