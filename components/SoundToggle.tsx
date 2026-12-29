"use client";

import { useEffect, useState } from "react";
import { restoreSound, setSound, soundOn, watchSound } from "@/lib/sound";

/** The bank is silent until a visitor asks otherwise. */
export function SoundToggle() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const stop = watchSound(setOn);
    restoreSound();
    setOn(soundOn());
    return stop;
  }, []);

  return (
    <button type="button" className="sound-toggle" aria-pressed={on} aria-label={on ? "Turn the sound off" : "Turn the sound on"} title={on ? "Sound on" : "Sound off"} onClick={() => setSound(!on)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke="none" />
        {on ? <path d="M15 9a4.2 4.2 0 010 6M17.6 6.4a8 8 0 010 11.2" /> : <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />}
      </svg>
    </button>
  );
}
