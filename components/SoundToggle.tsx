"use client";

import { useEffect, useState } from "react";
import { restoreSound, setSound, soundOn, watchSound } from "@/lib/sound";

export function SoundToggle() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const off = watchSound(setOn);
    restoreSound();
    setOn(soundOn());
    return off;
  }, []);
  return (
    <button type="button" className={on ? "sound on" : "sound"} aria-pressed={on} aria-label={on ? "Turn sound off" : "Turn sound on"} title={on ? "Sound on" : "Sound off"} onClick={() => setSound(!on)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
        {on ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /> : <path d="m15.5 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />}
      </svg>
    </button>
  );
}
