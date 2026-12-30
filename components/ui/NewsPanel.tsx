"use client";
import { Fragment, useEffect, useState } from "react";
import { get } from "@/lib/client/wire";
import { LORE, NEWS, POSTS, type Story } from "@/lib/news";
import { X_URL } from "@/lib/site";
import { PLACE_BY_ID } from "@/three/path";
import type { Owl } from "@/lib/types";
import { ago, coins } from "./format";
import { PLACE_ICON, XIcon } from "./Icons";
import { Panel, Tabs } from "./Panel";
import { useStore } from "@/lib/store";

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
        <li key={p.id} className="letter">
          <span className="seal seal-house" aria-hidden="true">G</span>
          <p className="letter-from"><strong>{p.fromName}</strong> to everybody</p>
          <p className="letter-text">{p.text}</p>
          <p className="letter-meta">{ago(p.time, now)} <span className="tag">From X</span>{p.url && <a href={p.url} target="_blank" rel="noreferrer">Read on X<span className="sr">, opens a new tab</span></a>}</p>
        </li>
      ))}</ul> : <p className="empty">No house letters in the bag just now. The freshest are always on X.</p>}
      <a className="btn btn-violet btn-wide after-letters" href={X_URL} target="_blank" rel="noreferrer"><XIcon />Follow the bank on X</a>
    </>
  );
}

/** The ember on its way downhill, engraved in the paper's own ink. */
const Engraving = () => (
  <svg className="gazette-art" viewBox="0 0 400 150" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M0 96C60 60 130 58 190 84s140 24 210-14v84H0z" fill="#c98a5a" stroke="#2a1746" strokeWidth="4" />
    <path d="M20 90c60-8 60 30 130 24s90 20 150 18 60 10 100 14" fill="none" stroke="#fffbf0" strokeWidth="15" /><path d="M20 90c60-8 60 30 130 24s90 20 150 18 60 10 100 14" fill="none" stroke="#2a1746" strokeWidth="2.500" strokeDasharray="4 8" />
    <path d="M52 84 46 44 34 42 66 8c8-6 16 2 12 10l22 20-10 3 4 41zM150 88l-4-32-10-2 24-38c6-8 18-4 14 6l22 26-9 3 3 34zM318 92l2-40-12-2 34-34c10-6 16 6 10 12l14 20-9 4-3 34z" fill="#fffbf0" stroke="#2a1746" strokeWidth="4" />
    <path d="M62 50h14v14H62zM160 60h13v13h-13zM331 58h14v14h-14zM48 30l24-6M154 42l26-6M326 40l26-6" fill="#ffc53d" stroke="#2a1746" strokeWidth="3" />
    <path d="M246 116c-20-4-22-28-10-40 0 6 4 8 7 9 1-12 6-20 16-26-2 14 12 20 10 36-1 14-11 22-23 21z" fill="#4dff9a" stroke="#2a1746" strokeWidth="4" /><path d="M247 110c-8-4-6-14 0-20 7 6 9 15 0 20z" fill="#fffbf0" /><path d="M286 70l12-10M288 90h16M218 66l-8-12" stroke="#2a1746" strokeWidth="3" />
  </svg>
);
const Piece = ({ story, lead = false }: { story: Story; lead?: boolean }) => (
  <article className={`story ${lead ? "story-lead" : ""}`}>
    <h3>{story.title}</h3><p className="story-by">{story.standfirst}</p>{story.body.map((p) => <p key={p}>{p}</p>)}
  </article>
);

type Tab = "paper" | "tales" | "house";
export default function NewsPanel() {
  const place = PLACE_BY_ID.news, Icon = PLACE_ICON.news, [tab, setTab] = useState<Tab>("paper"), [today, setToday] = useState(""), burned = useStore((s) => s.stats?.burned ?? null);
  useEffect(() => setToday(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })), []);
  const [lead, ...tales] = LORE;
  return (
    <Panel title={place.name} tag={place.tag} icon={<Icon />} accent={place.accent}>
      <Tabs label="Sections" value={tab} onChange={setTab} tabs={[{ id: "paper", name: "Front page" }, { id: "tales", name: "Tales" }, { id: "house", name: "House posts" }]}>
        {tab === "house" ? <HousePosts /> : (
          <div className="gazette">
            <header><p>The Evening Cinder</p><p>{today || "This evening"} &middot; Price: one kind word</p></header>
            {tab === "paper" ? <>
              <Engraving />
              {lead && <Piece story={lead} lead />}
              <p className="gazette-rule">Notices</p>
              {burned !== null && <article className="story"><h3>Fire keeps burning</h3><p>The Vault&rsquo;s green flame has now eaten {coins(burned)} $GALLEON for good.</p></article>}
              {NEWS.map((n) => <article key={n.id} className="story"><h3>{n.title}</h3><p>{n.text}</p></article>)}
            </> : tales.map((s, i) => <Fragment key={s.id}>{i > 0 && i % 3 === 0 && <p className="gazette-rule">More tales of the Row</p>}<Piece story={s} /></Fragment>)}
          </div>
        )}
      </Tabs>
    </Panel>
  );
}
