import { Suspense } from "react";
import { GoblinFace } from "./Badges";

async function Remark({ remark }: { remark: Promise<string> }) {
  return <blockquote className="remark">{await remark}</blockquote>;
}

/** The goblin banker, with what he had to say about the paper in hand. */
export function Teller({ remark }: { remark: Promise<string> }) {
  return (
    <aside className="teller" aria-label="The teller's remark">
      <GoblinFace className="teller-face" />
      <div className="teller-says">
        <p className="kicker">The head teller remarks</p>
        <Suspense
          fallback={
            <blockquote className="remark waiting" aria-hidden="true">
              The teller dips his quill&hellip;
            </blockquote>
          }
        >
          <Remark remark={remark} />
        </Suspense>
      </div>
    </aside>
  );
}
