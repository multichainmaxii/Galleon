"use client";
import { Fragment, useEffect, useState } from "react";
import { get } from "@/lib/client/wire";
import { LORE, NEWS, POSTS, type Story } from "@/lib/news";
import { X_URL } from "@/lib/site";
import type { Owl } from "@/lib/types";
import { ago, coins } from "./format";
import { XIcon } from "./Icons";
import { Panel, Tabs } from "./Panel";
import { useStore } from "@/lib/store";
import { SHOP } from "./names";
import { Sign } from "./Sign";

/** Real posts from the bank's X account. Kept for the session, so switching tabs does not ask again. */
let kept: Owl[] | null = null;
const spare = (): Owl[] => POSTS.map((p) => ({ id: `x-${p.id}`, kind: "house", from: "GalleonBank", fromName: "The Galleon Bank", to: null, text: p.text, time: p.time, url: p.url, demo: false }));
export function HousePosts() {
  const [posts, setPosts] = useState<Owl[] | null>(kept), [now] = useState(() => Date.now() / 1000);
  useEffect(() => {
    let gone = false;
    if (!kept) void get<Owl[]>("/api/posts").then((got) => { if (got.ok) kept = got.data; if (!gone) setPosts(got.ok ? got.data : spare()); });
    return () => { gone = true; };
  }, []);
  if (!posts) return <p className="empty" role="status">The house owl is on its way&hellip;</p>;
  return (
    <>
      {posts.length ? <ul className="letters">{posts.map((p) => (
        <li key={p.id} className="letter sheet">
          <span className="seal seal-house" aria-hidden="true" />
          <p className="letter-from"><strong>{p.fromName}</strong> to everybody</p>
          <p className="letter-text">{p.text}</p>
          <p className="letter-meta">{ago(p.time, now)} <span className="letter-tag">From X</span>{p.url && <a href={p.url} target="_blank" rel="noreferrer">Read on X<span className="sr">, opens a new tab</span></a>}</p>
        </li>
      ))}</ul> : <p className="empty">No house letters in the bag just now. The freshest are always on X.</p>}
      <a className="btn btn-oak btn-wide after-letters" href={X_URL} target="_blank" rel="noreferrer"><XIcon />Follow the bank on X</a>
    </>
  );
}

/** The view from the gate, cut from a frame of our own street by scripts/bake-rooms.mjs. Ink on nothing, so the paper shows through. */
const Engraving = () => (
  <figure className="gazette-art">
    {/* eslint-disable-next-line @next/next/no-img-element -- a small baked file, no optimiser needed */}
    <img src="/ui/view.webp" alt="" decoding="async" width={1000} height={562} />
    <figcaption>The Row at lamp-up, looking towards the bank.</figcaption>
  </figure>
);
const Piece = ({ story, lead = false }: { story: Story; lead?: boolean }) => (
  <article className={`story ${lead ? "story-lead" : ""}`}>
    <h3>{story.title}</h3><p className="story-by">{story.standfirst}</p><div className="story-text">{story.body.map((p) => <p key={p}>{p}</p>)}</div>
  </article>
);

type Tab = "paper" | "tales" | "house";
export default function NewsPanel() {
  const place = SHOP.news, [tab, setTab] = useState<Tab>("paper"), [today, setToday] = useState(""), burned = useStore((s) => s.stats?.burned ?? null);
  useEffect(() => setToday(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })), []);
  const [lead, ...tales] = LORE;
  return (
    <Panel title={place.name} tag={place.tag} className="panel-news">
      <Tabs label="Sections" value={tab} onChange={setTab} tabs={[{ id: "paper", name: "Front page" }, { id: "tales", name: "Tales" }, { id: "house", name: "House posts" }]}>
        {tab === "house" ? <HousePosts /> : (
          <div className="gazette sheet">
            <header><p><Sign text={SHOP.news.name} size={26} /></p><p><span>{today || "This evening"}</span> <span>Price: one kind word</span></p></header>
            {tab === "paper" ? <>
              <Engraving />
              {lead && <Piece story={lead} lead />}
              <p className="gazette-rule">Notices</p>
              <div className="notices">
                {burned !== null && <article className="story"><h3>Fire keeps burning</h3><p>The bank&rsquo;s green flame has now eaten {coins(burned)} $GALLEON for good.</p></article>}
                {NEWS.map((n) => <article key={n.id} className="story"><h3>{n.title}</h3><p>{n.text}</p></article>)}
              </div>
            </> : tales.map((s, i) => <Fragment key={s.id}>{i > 0 && i % 3 === 0 && <p className="gazette-rule">More tales of the Row</p>}<Piece story={s} /></Fragment>)}
          </div>
        )}
      </Tabs>
    </Panel>
  );
}
