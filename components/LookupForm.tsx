"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function LookupForm({
  kind,
  label,
  placeholder,
  action,
  waiting,
}: {
  kind: "vault" | "assay";
  label: string;
  placeholder: string;
  action: string;
  waiting: string;
}) {
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        // Accept a pasted explorer link as well as a bare address.
        const text = value.trim().split(/[/?#]/).filter(Boolean).find((part) => ADDRESS.test(part)) ?? value.trim();
        if (!ADDRESS.test(text)) {
          setError("That does not read as a Solana address. They run 32 to 44 characters, letters and numbers only.");
          return;
        }
        setError("");
        startTransition(() => router.push(`/${kind}/${text}`));
      }}
    >
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <div className="field">
        <input
          id={id}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-note`}
        />
        <button className="button" type="submit" disabled={pending}>
          {pending ? waiting : action}
        </button>
      </div>
      <p id={`${id}-note`} className={`field-note${error ? " bad" : ""}`} role={error ? "alert" : undefined}>
        {error}
      </p>
    </form>
  );
}
