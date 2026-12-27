import { purseInWords, type Purse as PurseValue } from "@/lib/currency";

const fmt = (n: number) => n.toLocaleString("en-GB");

/** A sum set out in three columns, the way pounds, shillings and pence once were. */
export function Purse({ value }: { value: PurseValue }) {
  return (
    <dl className="purse" aria-label={purseInWords(value)}>
      <div className="g">
        <dt>Galleons</dt>
        <dd>{fmt(value.galleons)}</dd>
      </div>
      <div className="s">
        <dt>Sickles</dt>
        <dd>{value.sickles}</dd>
      </div>
      <div className="k">
        <dt>Knuts</dt>
        <dd>{value.knuts}</dd>
      </div>
    </dl>
  );
}
