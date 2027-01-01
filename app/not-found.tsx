import type { Metadata } from "next";
import Link from "next/link";
import { ItemArt } from "@/components/ui/ItemArt";

export const metadata: Metadata = { title: "Wrong turning" };
export default function NotFound() {
  return (
    <main className="lost">
      {/* The cat, in the lamplight. */}
      <div className="lost-cat"><ItemArt id="pet-cat" size={240} /></div>
      <p className="lost-number" aria-hidden="true">404</p>
      <h1>Wrong turning, right sort of person</h1>
      <p>This turning is only a cat, a lamp and a very smug wall. The Row is just round the corner.</p>
      <Link className="btn btn-gold" href="/">Back to Emberwick Row</Link>
    </main>
  );
}
