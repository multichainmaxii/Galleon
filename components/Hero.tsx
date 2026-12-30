"use client";

import { useEffect, useRef, useState } from "react";
import { onStage, Stage } from "./Stage";

const GOBLIN = [
  "Welcome to the bank. Mind the dragon.",
  "Your vault is this way. It is always this way.",
  "We count in Galleons here. Dollars are for Muggles.",
  "Seventeen Sickles to the Galleon. I never round down.",
  "Paste a wallet. I do love a big number.",
  "Leprechaun gold? Not on my counter.",
  "Tap again. The coins are on the house.",
];
const DRAGON = ["Zzz... five more centuries...", "Who dares? Oh. A customer.", "ACHOO! Pardon the flames.", "The gold is warm. Go away."];
const RAIN = ["Galleons, raining!", "Scoop them up!", "Ka-ching!", "Now THAT is a vault."];

/** The bank hall, live. The words over it change as the visitor pokes at things. */
export function Hero() {
  const [bubble, setBubble] = useState<{ who: "goblin" | "dragon"; text: string } | null>(null);
  const [touched, setTouched] = useState(false);
  const timer = useRef(0);
  const turn = useRef(0);

  useEffect(() => {
    const say = (who: "goblin" | "dragon", text: string) => {
      setBubble({ who, text });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setBubble(null), 3200);
    };
    const greet = window.setTimeout(() => say("goblin", GOBLIN[0]), 1800);
    const off = onStage("hall", (name, detail) => {
      window.clearTimeout(greet);
      setTouched(true);
      if (name === "goblin") say("goblin", GOBLIN[1 + (turn.current++ % (GOBLIN.length - 1))]);
      else if (name === "dragon") say("dragon", DRAGON[Math.min(Number(detail) || 1, 2) === 2 ? 2 : turn.current++ % 2 ? 1 : 0]);
      else if (name === "rain" && turn.current++ % 3 === 0) say("goblin", RAIN[(Math.random() * RAIN.length) | 0]);
    });
    return () => {
      off();
      window.clearTimeout(greet);
      window.clearTimeout(timer.current);
    };
  }, []);

  return (
    <Stage id="hall" scene="hall" className="hall" label="The banking hall: a goblin banker at his counter, a small dragon asleep on a heap of gold, owls overhead">
      <span className="hall-shade" aria-hidden="true" />
      {bubble && (
        <p className={`bubble ${bubble.who}`} key={bubble.text} aria-live="polite">
          {bubble.text}
        </p>
      )}
      <p className={touched ? "hall-hint gone" : "hall-hint"} aria-hidden="true">
        Tap for coins · poke the dragon
      </p>
    </Stage>
  );
}
