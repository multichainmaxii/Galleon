"use client";
/** Build your wizard. The street shows every change live; a sketch stands in when there is no 3D. */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ITEM_BY_ID, type Slot } from "@/lib/items";
import { BODIES, FACES, HAIR_COLORS, HAIRS, ROBE_COLORS, SKINS, type Look, type Wizard } from "@/lib/look";
import { X_URL } from "@/lib/site";
import { emit, getState, useStore } from "@/lib/store";
import { sitter } from "@/three/sitter";
import { copyText } from "./format";
import { CopyIcon, DiceIcon, TickIcon, XIcon } from "./Icons";
import { ItemArt } from "./ItemArt";
import { SHOP, STREET_NAME } from "./names";
import { Panel, Tabs } from "./Panel";
import { Portrait } from "./Portrait";
import { goTo, leave, toast, useUi } from "./ui";
import { sharePaths, previewLook, savedLook, saveMe, takeOff, wear } from "./wizard";

const NAMES = {
  body: BODIES.map((b) => b[0].toUpperCase() + b.slice(1)), skin: ["Peach", "Honey", "Amber", "Chestnut", "Cocoa", "Lichen"],
  hair: ["None", "Bob", "Curls", "Spikes", "Bun", "Long", "Swoop"], face: FACES.map((x) => x[0].toUpperCase() + x.slice(1)),
  hairColor: ["Blackberry", "Conker", "Copper", "Straw", "Silver", "Rosewood", "Verdigris", "Heather"], robe: ["Damson", "Slate", "Madder", "Ochre", "Woad", "Moss"],
} satisfies Record<keyof Look, string[]>;
/** Colours are chosen from the stuff itself: ground pigment, a tied lock, a cut of dyed wool. One strip each, public/figures. */
const STUFF: Partial<Record<keyof Look, string>> = { skin: "pigment", hairColor: "lock", robe: "cloth" };
const TABS = [{ id: "shape", name: "Shape" }, { id: "hair", name: "Hair" }, { id: "face", name: "Face" }, { id: "clothes", name: "Clothes" }] as const;
type Tab = (typeof TABS)[number]["id"];

function Choice({ part, label, look, onPick }: { part: keyof Look; label: string; look: Look; onPick: (look: Look) => void }) {
  const id = useId(), stuff = STUFF[part], names = NAMES[part];
  return (
    <fieldset className="choice" data-part={part}>
      <legend>{label} <span>{names[look[part]]}</span></legend>
      <div role="radiogroup" aria-label={label}>
        {names.map((name, i) => (
          <label key={name} title={name}>
            <input type="radio" name={`${id}${part}`} checked={look[part] === i} onChange={() => onPick({ ...look, [part]: i })} aria-label={name} />
            {stuff ? <span className="swatch" style={{ backgroundImage: `url(/figures/${stuff}.webp)`, backgroundSize: `${names.length * 100}% 100%`, backgroundPosition: `${(i / (names.length - 1)) * 100}% 0` }} />
              : <><Portrait look={{ ...look, [part]: i }} whole={part === "body"} /><span className="choice-name" aria-hidden="true">{name}</span></>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** How high up the picture each build wears its colours. */
const CHEST = [0.63, 0.71, 0.59, 0.67];
/** The whole wizard in the lamplight, for when the street is not there to show them. */
function Likeness({ me, size }: { me: Wizard; size: number }) {
  const { wand, pet, guild } = me.outfit;
  return (
    <div className="stand" data-hat={me.outfit.hat !== undefined}>
      {wand && <span className="stand-wand"><ItemArt id={wand} size={Math.round(size * 0.4)} shape="thumb" /></span>}
      <Portrait look={me.look} outfit={me.outfit} size={size} whole />
      {guild && <span className="stand-guild" style={{ bottom: size * CHEST[me.look.body] }}><ItemArt id={guild} size={Math.round(size * 0.12)} shape="thumb" /></span>}
      {pet && <span className="stand-pet"><ItemArt id={pet} size={Math.round(size * 0.42)} /></span>}
    </div>
  );
}

function Trunk() {
  const owned = useStore((s) => s.owned), outfit = useStore((s) => s.me?.outfit);
  if (!owned.length) return (
    <div className="empty"><p>Your trunk is waiting for its first treasure.</p><button type="button" className="btn btn-oak" onClick={() => goTo("robes")}>Visit {SHOP.robes.name}</button></div>
  );
  return (
    <div className="trunk">
      <h3>From your trunk</h3>
      <ul>{owned.map((id) => {
        const item = ITEM_BY_ID.get(id);
        if (!item) return null;
        const slot: Slot = item.slot, on = outfit?.[slot] === id;
        return <li key={id}><button type="button" aria-pressed={on} onClick={() => (on ? takeOff(slot) : wear(id))}><ItemArt id={id} size={84} shape="thumb" /><span>{item.name}</span></button></li>;
      })}</ul>
    </div>
  );
}

function Share({ onBack }: { onBack: () => void }) {
  const me = useStore((s) => s.me), [copied, setCopied] = useState(false), [drawn, setDrawn] = useState<"wait" | "yes" | "no">("wait");
  if (!me) return null;
  const { card, page } = sharePaths(me), url = window.location.origin + page;
  const post = `https://x.com/intent/post?text=${encodeURIComponent(`${me.name} has taken up residence in ${STREET_NAME}. @${X_URL.split("/").pop()}`)}&url=${encodeURIComponent(url)}`;
  return (
    <div className="share">
      {/* The wizard stands where the card will be, and the card covers them once it has been drawn. A plain image: made on demand, it should not be processed twice. */}
      <div className="share-card" data-drawn={drawn}>
        {drawn !== "yes" && <Likeness me={me} size={170} />}
        {drawn !== "no" && <img src={card} alt={`Share card for ${me.name}`} width={1200} height={675} onLoad={(e) => void e.currentTarget.decode().catch(() => {}).then(() => setDrawn("yes"))} onError={() => setDrawn("no")} />}
      </div>
      <p className="share-state" role="status">{drawn === "wait" ? "Drawing your card\u2026" : drawn === "no" ? "The card could not be drawn just now. The link still works." : ""}</p>
      <div className="share-buttons">
        <button type="button" className="btn btn-gold" onClick={() => void copyText(url).then((ok) => { setCopied(ok); if (!ok) toast("Copying is blocked here. Open the card and share its address."); })}>{copied ? <TickIcon /> : <CopyIcon />}<span role="status">{copied ? "Link copied" : "Copy card link"}</span></button>
        <a className="btn btn-oak" href={post} target="_blank" rel="noreferrer"><XIcon />Post to X</a>
        <button type="button" className="btn" onClick={onBack}>Keep tinkering</button>
        <button type="button" className="btn" onClick={leave}>To the Row</button>
      </div>
    </div>
  );
}

const roll = (n: number) => Math.floor(Math.random() * n);
export default function Builder() {
  const me = useStore((s) => s.me), plain = useUi((u) => u.view === "plain"), ready = useStore((s) => s.ready), [tab, setTab] = useState<Tab>("shape"), [done, setDone] = useState(false);
  // Leaving without saving puts the last saved look back.
  const before = useRef({ wallet: me?.wallet, look: me?.look });
  useEffect(() => () => { const { wallet, look } = before.current, last = savedLook() ?? (getState().me?.wallet === wallet ? look : null); if (last) previewLook(last); }, []);
  // The page answers a choice at once. The street rebuilds its wizard after that has been painted, and only for the last of several quick choices, because one rebuild can cost a slow phone several frames.
  const [draft, setDraft] = useState<Look | null>(null), late = useRef<ReturnType<typeof setTimeout>>(undefined), chosen = useRef<Look | null>(null);
  const show = (look: Look) => { setDraft(look); chosen.current = look; clearTimeout(late.current); late.current = setTimeout(() => { chosen.current = null; previewLook(look); }, 120); };
  const settle = () => { clearTimeout(late.current); if (chosen.current) previewLook(chosen.current); chosen.current = null; };
  useEffect(() => () => clearTimeout(late.current), []);
  // Saving takes the pressed button away, so the keyboard moves to the heading, which says what happened. The same on the way back.
  const turned = useRef(done);
  useEffect(() => { if (turned.current === done) return; turned.current = done; document.querySelector(".builder .panel-body")?.scrollTo(0, 0); document.querySelector<HTMLElement>(".builder h2")?.focus({ preventScroll: true }); }, [done]);
  // The camera comes in for a face and stands back for a build.
  useEffect(() => { sitter.show(done ? null : tab); return () => sitter.show(null); }, [tab, done]);
  if (!me) return null;
  const now = draft ? { ...me, look: draft } : me;
  const pick = (look: Look) => { show(look); emit({ type: "sound", name: "tap" }); };
  const random = () => {
    show({ body: roll(BODIES.length), skin: roll(SKINS.length), hair: roll(HAIRS.length), hairColor: roll(HAIR_COLORS.length), face: roll(FACES.length), robe: roll(ROBE_COLORS.length) });
    emit({ type: "sound", name: "sparkle" });
  };
  const save = () => { settle(); saveMe(); setDone(true); emit({ type: "sound", name: "sparkle" }); };
  const choice = (part: keyof Look, label: string): ReactNode => <Choice part={part} label={label} look={now.look} onPick={pick} />;
  return (
    <Panel title={done ? `${me.name} is ready for the Row` : me.name} tag="Your wizard, built by you" className="builder"
      foot={done ? undefined : <><button type="button" className="btn" onClick={random}><DiceIcon />Surprise me</button><button type="button" className="btn btn-gold" onClick={save}>Save wizard</button></>}>
      {done ? <Share onBack={() => setDone(false)} /> : <>
        {(plain || !ready) && <Likeness me={now} size={200} />}
        <Tabs label="Wizard parts" tabs={TABS} value={tab} onChange={setTab}>
          {tab === "shape" && <>{choice("body", "Build")}{choice("skin", "Skin")}</>}
          {tab === "hair" && <>{choice("hair", "Style")}{choice("hairColor", "Colour")}</>}
          {tab === "face" && choice("face", "Expression")}
          {tab === "clothes" && <>{choice("robe", "Starter robe")}<Trunk /></>}
        </Tabs>
      </>}
    </Panel>
  );
}
