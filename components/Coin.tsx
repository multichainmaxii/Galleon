/** The Galleon: a struck gold coin with its serial run round the edge. */
export function Coin({ className, serial = "000493", plain = false }: { className?: string; serial?: string; plain?: boolean }) {
  const id = plain ? "cm" : "c";
  return (
    <svg className={className} viewBox="0 0 400 400" role="img" aria-label="A gold Galleon">
      <defs>
        <radialGradient id={`${id}-face`} cx="38%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fbefba" />
          <stop offset=".35" stopColor="#dfbd62" />
          <stop offset=".75" stopColor="#a9822d" />
          <stop offset="1" stopColor="#6c4f17" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3dc94" />
          <stop offset=".5" stopColor="#9a7526" />
          <stop offset="1" stopColor="#e2c370" />
        </linearGradient>
        <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="0">
          <stop offset=".3" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".3" />
          <stop offset=".7" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <path id={`${id}-legend`} d="M200 200 m-139 0 a139 139 0 1 1 278 0 a139 139 0 1 1 -278 0" />
      </defs>

      <circle cx="200" cy="200" r="197" fill={`url(#${id}-rim)`} />
      <circle cx="200" cy="200" r="193" fill="none" stroke="#5d4310" strokeWidth="6" strokeDasharray="2 3.2" opacity=".55" />
      <circle cx="200" cy="200" r="184" fill={`url(#${id}-face)`} />
      <circle cx="200" cy="200" r="184" fill="none" stroke="#5d4310" strokeWidth="1.5" opacity=".6" />
      <circle cx="200" cy="200" r="170" fill="none" stroke="#fff3c4" strokeWidth="4" strokeDasharray=".1 9.2" strokeLinecap="round" opacity=".75" />
      <circle cx="200" cy="200" r="170" fill="none" stroke="#5d4310" strokeWidth="4" strokeDasharray=".1 9.2" strokeLinecap="round" opacity=".5" transform="translate(.8 1.2)" />

      {!plain && (
        <>
          {/* Legend, struck twice for relief: shadow then highlight. */}
          {[
            { dx: 0.9, dy: 1.3, fill: "#fff3c4", opacity: 0.7 },
            { dx: 0, dy: 0, fill: "#5a400f", opacity: 0.92 },
          ].map((layer, i) => (
            <text
              key={i}
              transform={`translate(${layer.dx} ${layer.dy})`}
              fill={layer.fill}
              opacity={layer.opacity}
              fontFamily="'IM Fell English SC', 'IM Fell English', Georgia, serif"
              fontSize="27"
              letterSpacing="3"
            >
              <textPath href={`#${id}-legend`} startOffset="0" textLength="862" lengthAdjust="spacing">
                {`Galleon · The Goblin Bank · Solana · № ${serial} ·`}
              </textPath>
            </text>
          ))}
          <circle cx="200" cy="200" r="118" fill="none" stroke="#5a400f" strokeWidth="1.2" opacity=".55" />
          <circle cx="200" cy="200" r="113" fill="none" stroke="#fff3c4" strokeWidth="1" opacity=".5" />
        </>
      )}

      {/* The mark: a G, twice barred like any respectable currency. */}
      <g fontFamily="'IM Fell English', Georgia, serif" fontSize={plain ? 250 : 176} textAnchor="middle">
        <text x="201.5" y={plain ? 284 : 261} fill="#fff3c4" opacity=".75">
          G
        </text>
        <text x="200" y={plain ? 282 : 259} fill="#5a400f">
          G
        </text>
      </g>
      <g stroke="#5a400f" strokeWidth={plain ? 9 : 5} strokeLinecap="round">
        <path d={plain ? "M214 208 h78 M214 232 h78" : "M210 206 h56 M210 222 h56"} />
      </g>
      <g stroke="#fff3c4" strokeWidth={plain ? 3 : 1.6} strokeLinecap="round" opacity=".7">
        <path d={plain ? "M214 215 h78 M214 239 h78" : "M210 210.5 h56 M210 226.5 h56"} />
      </g>

      <circle className="sheen" cx="200" cy="200" r="184" fill={`url(#${id}-sheen)`} />
    </svg>
  );
}
