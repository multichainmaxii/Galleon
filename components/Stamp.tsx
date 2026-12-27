import { VERDICTS, type Verdict } from "@/lib/scoring";

/** The assayer's stamp, inked a little unevenly. */
export function Stamp({ verdict, date }: { verdict: Verdict; date: string }) {
  const label = VERDICTS[verdict].stamp.toUpperCase();
  return (
    <svg className={`stamp ${verdict}`} viewBox="0 0 340 190" role="img" aria-label={`Verdict: ${VERDICTS[verdict].stamp}`}>
      <defs>
        <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="2.6" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.5 1.25" result="wear" />
          <feComposite in="rough" in2="wear" operator="in" />
        </filter>
      </defs>
      <g filter="url(#ink)" fill="none" stroke="currentColor">
        <rect x="8" y="8" width="324" height="174" rx="10" strokeWidth="6" />
        <rect x="19" y="19" width="302" height="152" rx="5" strokeWidth="1.6" />
        <path d="M34 58H306M34 132H306" strokeWidth="1.6" />
        <g fill="currentColor" stroke="none" textAnchor="middle" fontFamily="'IM Fell English SC', Georgia, serif">
          <text x="170" y="46" fontSize="17" letterSpacing="5">
            Assay Office · Solana
          </text>
          <text
            x="170"
            y="111"
            fontSize="44"
            fontFamily="'IM Fell English', Georgia, serif"
            textLength={label.length > 10 ? 262 : 236}
            lengthAdjust="spacingAndGlyphs"
          >
            {label}
          </text>
          <text x="170" y="157" fontSize="17" letterSpacing="4">
            {date}
          </text>
        </g>
      </g>
    </svg>
  );
}
