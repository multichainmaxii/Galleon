/** The first thing anybody sees. Server-rendered HTML and one inline drawing: no script needed to read it. */
import { HeroActions } from "./HeroActions";

const INK = "#2a1746";
const Letters = ({ word }: { word: string }) => <span aria-hidden="true">{[...word].map((c, i) => <b key={i}>{c}</b>)}</span>;

function Pane({ x, y, w, h, tilt = 0, round = true }: { x: number; y: number; w: number; h: number; tilt?: number; round?: boolean }) {
  const top = round ? h * 0.45 : 5;
  return (
    <g transform={`rotate(${tilt} ${x} ${y})`}>
      <ellipse cx={x} cy={y} rx={w * 1.5} ry={h * 1.05} fill="url(#lamp)" />
      <path d={`M${x - w / 2} ${y + h / 2}V${y - h / 2 + top}Q${x - w / 2} ${y - h / 2} ${x} ${y - h / 2}T${x + w / 2} ${y - h / 2 + top}V${y + h / 2}z`} fill="#ffcf5c" stroke={INK} strokeWidth="6" />
      <path d={`M${x} ${y - h / 2}V${y + h / 2}M${x - w / 2} ${y + 2}H${x + w / 2}`} stroke={INK} strokeWidth="4" />
    </g>
  );
}

function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 1440 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <radialGradient id="lamp"><stop offset="0" stopColor="#ffb84d" stopOpacity=".55" /><stop offset="1" stopColor="#ffb84d" stopOpacity="0" /></radialGradient>
        <radialGradient id="ember"><stop offset="0" stopColor="#8dffc0" /><stop offset=".35" stopColor="#4dff9a" stopOpacity=".55" /><stop offset="1" stopColor="#4dff9a" stopOpacity="0" /></radialGradient>
        <linearGradient id="lane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb37e" /><stop offset=".45" stopColor="#8a5bb8" /><stop offset="1" stopColor="#4a2f86" /></linearGradient>
      </defs>
      {/* far rooftops */}
      <path d="M0 640V330l60-70 50 40 30-90 45 80 70-30 40 60 60-100 46 90 60-20 40 60 60-50 60 70h140l50-70 70 40 36-80 60 70 50-90 60 100 50-50 60 60 50-110 60 90 60-40 47 60v270z" fill="#5b2f92" />
      {/* the Ember Vault, far up the lane */}
      <circle cx="722" cy="330" r="190" fill="url(#ember)" opacity=".75" />
      <path d="M640 452l8-92c-14-4-12-20 4-22 6-40 32-62 70-66 40 4 64 28 70 66 16 4 18 18 4 24l8 90z" fill="#3b1f6e" stroke={INK} strokeWidth="6" />
      <path d="M714 274c-10-20 10-26 4-48 18 12 24 30 12 48z" fill="#4dff9a" stroke={INK} strokeWidth="5" />
      <circle cx="722" cy="378" r="31" fill="#ffc53d" stroke={INK} strokeWidth="6" /><path d="M722 358v40M702 378h40" stroke={INK} strokeWidth="5" />
      {/* the lane */}
      <path d="M676 448c-30 34 50 50 6 86S430 590 340 640h800c-90-60-250-54-300-108-30-34 0-54-60-84z" fill="url(#lane)" stroke={INK} strokeWidth="6" />
      <path d="M700 478h28M746 494h34M690 516h36M772 530h40M650 552h48M744 562h56M560 590h60M690 602h70M830 592h64M470 624h66M620 632h72M900 626h74" stroke="#d9a4d6" strokeOpacity=".5" strokeWidth="7" />
      {/* left-hand shops */}
      <path d="M-20 640V270L-34 190l150-20 18 90 10 380z" fill="#7a3f92" stroke={INK} strokeWidth="7" />
      <path d="M-60 200C20 160 0 40 60-10c30 60 10 120 92 170z" fill="#3b1f6e" stroke={INK} strokeWidth="7" />
      <Pane x={62} y={260} w={54} h={76} tilt={-4} /><Pane x={74} y={430} w={76} h={90} />
      <path d="M150 640l10-250-26-16 14-130 214-26 8 142-20 18 14 262z" fill="#c4574f" stroke={INK} strokeWidth="7" />
      <path d="M110 262C190 230 196 70 300 14c36-18 66 8 58 34-26-10-44 4-32 36 14 46 24 98 78 134z" fill="#5a2a78" stroke={INK} strokeWidth="7" />
      <path d="M176 186c42-20 100-30 150-26M206 128c30-14 66-20 104-18" stroke="#7f49a8" strokeWidth="7" fill="none" />
      <Pane x={214} y={318} w={52} h={74} tilt={-6} /><Pane x={300} y={308} w={52} h={74} tilt={-6} />
      <path d="M196 636V500c4-54 88-56 92 0v136z" fill="#2f7f7a" stroke={INK} strokeWidth="7" /><circle cx="270" cy="568" r="6" fill="#ffc53d" />
      <path d="M306 540h62v-74c-10-20-50-20-62 0z" fill="#ffcf5c" stroke={INK} strokeWidth="6" /><path d="M337 456v84M306 500h62" stroke={INK} strokeWidth="4" />
      <path d="M372 402h84M446 402v18" stroke={INK} strokeWidth="8" fill="none" /><g className="sway"><path d="M410 420c24-10 50-10 72 0l-6 58c-20 12-42 12-60 0z" fill="#ffc53d" stroke={INK} strokeWidth="6" /><path d="M430 466l26-30M460 428l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" stroke={INK} strokeWidth="5" fill={INK} /></g>
      <path d="M408 640l18-150 92-10 14 160z" fill="#8a5bb8" stroke={INK} strokeWidth="6" /><path d="M396 500c50-14 44-80 92-104 12 40 10 70 54 90z" fill="#2a5f86" stroke={INK} strokeWidth="6" /><Pane x={470} y={544} w={40} h={52} />
      {/* right-hand shops */}
      <path d="M1460 640V240l14-60-176-10-14 100-10 370z" fill="#2f7f8f" stroke={INK} strokeWidth="7" />
      <path d="M1268 190c60-30 50-140 122-196 40 50 20 130 110 180z" fill="#7a2f62" stroke={INK} strokeWidth="7" />
      <Pane x={1366} y={258} w={58} h={78} tilt={3} /><Pane x={1372} y={430} w={80} h={92} />
      <path d="M1062 640l14-250-18-20 6-140 226 24-10 130-20 18-6 238z" fill="#e08a4a" stroke={INK} strokeWidth="7" />
      <path d="M1026 240c60-30 70-90 96-130-20-34 0-74 46-72 50 4 50 40 96 98 20 60 30 90 66 122z" fill="#2f4f96" stroke={INK} strokeWidth="7" />
      <path d="M1100 184c46-8 100 0 150 16M1126 126c34-6 70 0 104 12" stroke="#5178c4" strokeWidth="7" fill="none" />
      <Pane x={1128} y={316} w={54} h={74} tilt={6} /><Pane x={1218} y={328} w={54} h={74} tilt={6} />
      <path d="M1146 636V504c6-54 86-52 90 2v130z" fill="#6b3fa6" stroke={INK} strokeWidth="7" /><circle cx="1164" cy="572" r="6" fill="#ffc53d" />
      <path d="M1068 542h60v-76c-14-16-48-16-60 0z" fill="#ffcf5c" stroke={INK} strokeWidth="6" /><path d="M1098 456v86M1068 502h60" stroke={INK} strokeWidth="4" />
      <path d="M1062 404h-82M992 404v16" stroke={INK} strokeWidth="8" fill="none" /><g className="sway sway-late"><circle cx="992" cy="454" r="36" fill="#ff7f9c" stroke={INK} strokeWidth="6" /><path d="M992 456c12 0 18 10 14 16-6 6-22 6-28 0-4-6 2-16 14-16zM974 448v2M984 436v2M1000 436v2M1010 448v2" fill={INK} stroke={INK} strokeWidth="8" /></g>
      <path d="M916 640l10-156 96 8 16 148z" fill="#a8456f" stroke={INK} strokeWidth="6" /><path d="M900 494c44-20 30-90 60-112 40 18 40 80 84 118z" fill="#4a2f86" stroke={INK} strokeWidth="6" /><Pane x={974} y={548} w={42} h={54} />
      {/* lanterns strung across the lane */}
      <path d="M392 250C560 372 880 376 1052 262" fill="none" stroke={INK} strokeWidth="5" />
      {[[470, 299], [560, 333], [652, 351], [790, 352], [884, 334], [972, 304]].map(([x, y], i) => (
        <g key={x} className="lantern" style={{ animationDelay: `${i * -0.7}s`, transformOrigin: `${x}px ${y}px` }}>
          <circle cx={x} cy={y + 30} r="44" fill="url(#lamp)" />
          <path d={`M${x} ${y}v12M${x - 15} ${y + 14}h30l5 18-9 20h-22l-9-20z`} fill={["#ffcf5c", "#ff9a7a", "#8ff0c4"][i % 3]} stroke={INK} strokeWidth="5" />
        </g>
      ))}
    </svg>
  );
}

export function Hero() {
  return (
    <main className="hero">
      <div className="dusk" aria-hidden="true"><i className="moon" /><i className="stars" /><Skyline /></div>
      <div className="hero-words">
        <h1 aria-label="Emberwick Row"><Letters word="EMBERWICK" /> <Letters word="ROW" /></h1>
        <p>Stroll a crooked lantern-lit lane, build a gloriously chunky wizard and burn $GALLEON for wands, pets and finery.</p>
        <HeroActions />
      </div>
    </main>
  );
}
