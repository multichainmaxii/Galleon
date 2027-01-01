"use client";
/** The page once the browser has it: street behind, bars and panels in front. */
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { localOwls } from "@/lib/client/owls";
import { openPurse } from "@/lib/client/shop";
import { LIVE } from "@/lib/site";
import { useStore } from "@/lib/store";
import { BurnLine } from "./BurnFeed";
import { MapDock } from "./MapDock";
import { PlainRow } from "./PlainRow";
import { Pops } from "./Pops";
import { DemoRibbon, TopBar } from "./TopBar";
import { setUi, setView, toast, useUi } from "./ui";
import { mergeOwls, useStreetData } from "./useStreetData";
import { dressMe, loadMe } from "./wizard";
import { SHOP } from "./names";
import { Speech } from "./Speech";

// Each of these is its own download, so the first screen stays small.
const StreetCanvas = lazy(() => import("@/components/StreetCanvas"));
const WalletHost = lazy(() => import("./WalletHost"));
const ShopPanel = lazy(() => import("./ShopPanel"));
const VaultPanel = lazy(() => import("./VaultPanel"));
const OwlPanel = lazy(() => import("./OwlPanel"));
const NewsPanel = lazy(() => import("./NewsPanel"));
const Builder = lazy(() => import("./Builder"));

/** If one part cannot load, the rest of the page carries on. */
class Guard extends Component<{ children: ReactNode; onFail?: () => void; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail?.(); }
  render() { return this.state.failed ? this.props.fallback ?? null : this.props.children; }
}

const canDraw = () => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch { return false; }
};
const usedWallet = () => { try { return localStorage.getItem("walletName") !== null; } catch { return false; } };

function useStart() {
  const wallet = useUi((u) => u.wallet?.publicKey ?? null), owned = useStore((s) => s.owned), [glass, setGlass] = useState(false);
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, drawn = canDraw();
    setUi({ awake: true, walletWanted: usedWallet(), ...(!drawn ? { view: "plain", plainReason: "webgl" } : calm ? { view: "plain", plainReason: "calm" } : {}) });
    mergeOwls(localOwls());
    // The 3D name tags are lettered in a face the page itself never uses, so ask for it before they are painted.
    void document.fonts?.load('600 36px "Cormorant SC"').catch(() => {});
    // Have the glass ready, so the first door does not open on a bare hole.
    const tile = (name: string) => { const i = new Image(); i.src = `/ui/${name}.webp`; return i.decode(); }, side = matchMedia("(min-width: 900px), (orientation: landscape) and (max-height: 560px)").matches;
    // The fading edges matter most: until both are here, plain fades stand in for them.
    void Promise.all([tile("soot"), tile(side ? "edge-side" : "edge")]).then(() => setGlass(true)).catch(() => {});
    const t = setTimeout(() => { for (const n of ["glass", "pool", "enamel-green", "enamel-dark", "enamel-bone"]) void tile(n).catch(() => {}); }, 400);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { loadMe(wallet); void openPurse(wallet); }, [wallet]);
  useEffect(dressMe, [owned]);
  useEffect(() => {
    let stop: (() => void) | null = null, gone = false;
    void import("@/lib/sound").then(({ startSound }) => { if (!gone) stop = startSound(); }).catch(() => {});
    return () => { gone = true; stop?.(); };
  }, []);
  useStreetData();
  return glass;
}

/** What to do, what is under the pointer, or why nothing has appeared yet. */
function Hint() {
  const ready = useStore((s) => s.ready), hover = useStore((s) => s.hover), visited = useStore((s) => s.place !== null || s.builder), [late, setLate] = useState(false), [learned, setLearned] = useState(false);
  useEffect(() => { if (visited) setLearned(true); }, [visited]);
  useEffect(() => {
    if (ready) { const t = setTimeout(() => setLearned(true), 12_000); return () => clearTimeout(t); }
    const t = setTimeout(() => setLate(true), 14_000);
    return () => clearTimeout(t);
  }, [ready]);
  if (visited) return null;
  if (!ready) return <div className="hint" role="status"><p>{late ? "The lamps are slow to light tonight." : "Lighting the lamps\u2026"}</p>{late && <button type="button" className="btn btn-small btn-oak" onClick={() => setView("plain")}>Use plain panels</button>}</div>;
  if (hover) return <div className="hint hint-place"><p><strong>{SHOP[hover].name}</strong> {SHOP[hover].tag}</p></div>;
  return learned ? null : <div className="hint"><p>Drag up to walk, sideways to look. Tap a shop.</p></div>;
}

function Panels() {
  const place = useStore((s) => s.place), builder = useStore((s) => s.builder), wallet = useStore((s) => s.me?.wallet);
  if (!builder && !place) return null;
  const inside = builder ? <Builder key={wallet} /> : place === "vault" ? <VaultPanel /> : place === "owls" ? <OwlPanel /> : place === "news" ? <NewsPanel /> : place ? <ShopPanel key={place} shop={place} /> : null;
  return (
    <Guard key={builder ? "builder" : place} fallback={<div className="panel panel-wait" role="alert"><p>This door is stuck.</p><button type="button" className="btn btn-gold" onClick={() => window.location.reload()}>Reload the Row</button></div>}>
      <Suspense fallback={<div className="panel panel-wait" role="status"><p>Opening the door&hellip;</p></div>}>{inside}</Suspense>
    </Guard>
  );
}

export function Row({ hero }: { hero: ReactNode }) {
  const glass = useStart(), awake = useUi((u) => u.awake), entered = useUi((u) => u.entered), view = useUi((u) => u.view), wallet = useUi((u) => u.walletWanted), ready = useStore((s) => s.ready), open = useStore((s) => s.place !== null || s.builder);
  // A tap on a shop sign in 3D counts as stepping in.
  useEffect(() => { if (open) setUi({ entered: true }); }, [open]);
  // Stepping in hides the button that was pressed, so the keyboard moves on to the street.
  // Closing a room is not stepping in: Panel gives the keyboard back to the button that opened it.
  const was = useRef(open);
  useEffect(() => {
    const closed = was.current && !open, at = document.activeElement;
    was.current = open;
    if (closed) return;
    if (!entered || open || (at && at !== document.body && !at.closest("[inert]"))) return;
    document.querySelector<HTMLElement>(view === "plain" ? "[data-plain] button" : ".street canvas")?.focus({ preventScroll: true });
  }, [entered, open, view, ready]);
  // Fetch the rooms early, so doors open at once.
  useEffect(() => { if (entered) for (const load of [() => import("./ShopPanel"), () => import("./Builder"), () => import("./OwlPanel"), () => import("./NewsPanel"), () => import("./VaultPanel")]) void load().catch(() => {}); }, [entered]);
  return (
    <div className="row" data-entered={entered} data-ready={ready && view === "street"} data-open={open} data-view={view} data-glass={glass || undefined}>
      <div className="street" inert={!entered}>
        {awake && view === "street" && <Guard onFail={() => setUi({ view: "plain", plainReason: "webgl" })}><Suspense fallback={null}><StreetCanvas /></Suspense></Guard>}
      </div>
      <TopBar />
      {!LIVE && <DemoRibbon />}
      <div className="hero-slot" inert={entered}>{hero}</div>
      {entered && (view === "plain" ? <PlainRow /> : <Hint />)}
      {entered && !open && <BurnLine />}
      <MapDock />
      <Panels />
      <Pops />
      <Speech />
      {wallet && <Guard onFail={() => { setUi({ walletOpen: false, walletWanted: false }); toast("The wallet door would not open. Reload and try again."); }}><Suspense fallback={null}><WalletHost /></Suspense></Guard>}
    </div>
  );
}
