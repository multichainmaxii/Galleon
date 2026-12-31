"use client";
/** Build your wizard. The street shows every change live; a sketch stands in when there is no 3D. */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { dye } from "@/components/card/ink";
import { ITEM_BY_ID, type Slot } from "@/lib/items";
import { BODIES, FACES, HAIR_COLORS, HAIRS, ROBE_COLORS, SKINS, type Look } from "@/lib/look";
import { X_URL } from "@/lib/site";
import { emit, getState, useStore } from "@/lib/store";
import { copyText } from "./format";
import { CopyIcon, DiceIcon, HatIcon, TickIcon, XIcon } from "./Icons";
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
const COLORS: Partial<Record<keyof Look, readonly string[]>> = { skin: SKINS, hairColor: HAIR_COLORS, robe: ROBE_COLORS };
const TABS = [{ id: "shape", name: "Shape" }, { id: "hair", name: "Hair" }, { id: "face", name: "Face" }, { id: "clothes", name: "Clothes" }] as const;
type Tab = (typeof TABS)[number]["id"];

function Choice({ part, label, look, onPick }: { part: keyof Look; label: string; look: Look; onPick: (look: Look) => void }) {
  const id = useId(), colors = COLORS[part];
  return (
    <fieldset className={`choice ${colors ? "choice-colors" : ""}`}>
      <legend>{label} <span>{NAMES[part][look[part]]}</span></legend>
      <div role="radiogroup" aria-label={label}>
        {NAMES[part].map((name, i) => (
          <label key={name} title={name}>
            <input type="radio" name={`${id}${part}`} checked={look[part] === i} onChange={() => onPick({ ...look, [part]: i })} aria-label={name} />
            {colors ? <span className="swatch" style={{ background: dye(colors[i], part === "skin" ? "skin" : part === "robe" ? "wool" : "hair") }} /> : <span className="mini"><Portrait look={{ ...look, [part]: i }} size={part === "body" ? 84 : 68} whole={part === "body"} /></span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Trunk() {
  const owned = useStore((s) => s.owned), outfit = useStore((s) => s.me?.outfit);
  if (!owned.length) return (
    <div className="empty"><p>Your trunk is waiting for its first treasure.</p><button type="button" className="btn btn-small btn-oak" onClick={() => goTo("robes")}>Visit {SHOP.robes.name}</button></div>
  );
  return (
    <div className="trunk">
      <h3>From your trunk</h3>
      <ul>{owned.map((id) => {
        const item = ITEM_BY_ID.get(id);
        if (!item) return null;
        const slot: Slot = item.slot, on = outfit?.[slot] === id;
        return <li key={id}><button type="button" aria-pressed={on} onClick={() => (on ? takeOff(slot) : wear(id))}><ItemArt id={id} size={48} /><span>{item.name}</span></button></li>;
      })}</ul>
    </div>
  );
}

function Share({ onBack }: { onBack: () => void }) {
  const me = useStore((s) => s.me), [copied, setCopied] = useState(false), [seen, setSeen] = useState(true);
  if (!me) return null;
  const { card, page } = sharePaths(me), url = window.location.origin + page;
  const post = `https://x.com/intent/post?text=${encodeURIComponent(`${me.name} has taken up residence in ${STREET_NAME}. @${X_URL.split("/").pop()}`)}&url=${encodeURIComponent(url)}`;
  return (
    <div className="share">
      <h3>{me.name} is ready for the Row</h3>
      {/* A plain image: it is drawn on demand and should not be processed twice. */}
      {seen ? <img src={card} alt={`Share card for ${me.name}`} width={1200} height={675} onError={() => setSeen(false)} /> : <div className="share-sketch"><Portrait look={me.look} outfit={me.outfit} size={190} whole /></div>}
      <div className="share-buttons">
        <button type="button" className="btn btn-gold" onClick={() => void copyText(url).then((ok) => { setCopied(ok); if (!ok) toast("Copying is blocked here. Open the card and share its address."); })}>{copied ? <TickIcon /> : <CopyIcon />}<span role="status">{copied ? "Link copied" : "Copy card link"}</span></button>
        <a className="btn btn-oak" href={post} target="_blank" rel="noreferrer"><XIcon />Post to X</a>
        <button type="button" className="btn btn-cream" onClick={onBack}>Keep tinkering</button>
        <button type="button" className="btn btn-cream" onClick={leave}>To the Row</button>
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
  if (!me) return null;
  const pick = (look: Look) => { previewLook(look); emit({ type: "sound", name: "tap" }); };
  const random = () => {
    previewLook({ body: roll(BODIES.length), skin: roll(SKINS.length), hair: roll(HAIRS.length), hairColor: roll(HAIR_COLORS.length), face: roll(FACES.length), robe: roll(ROBE_COLORS.length) });
    emit({ type: "sound", name: "sparkle" });
  };
  const save = () => { saveMe(); setDone(true); emit({ type: "sound", name: "sparkle" }); };
  const choice = (part: keyof Look, label: string): ReactNode => <Choice part={part} label={label} look={me.look} onPick={pick} />;
  return (
    <Panel title={me.name} tag="Your wizard, built by you" icon={<HatIcon />} className="builder"
      foot={done ? undefined : <><button type="button" className="btn btn-cream" onClick={random}><DiceIcon />Surprise me</button><button type="button" className="btn btn-gold" onClick={save}>Save wizard</button></>}>
      {done ? <Share onBack={() => setDone(false)} /> : <>
        {(plain || !ready) && <div className="builder-sketch"><Portrait look={me.look} outfit={me.outfit} size={210} whole /></div>}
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
