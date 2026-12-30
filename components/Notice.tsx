import Link from "next/link";
import { Arrived } from "./Arrived";
import { GoblinFace } from "./Badges";

export function Notice({ eyebrow, title, children, address, action }: { eyebrow: string; title: string; children: React.ReactNode; address?: string; action?: { href: string; label: string } }) {
  return (
    <div className="wrap notice">
      {address && <Arrived id={address} />}
      <div className="card notice-card">
        <GoblinFace className="notice-face" />
        <p className="kicker">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{children}</p>
        {address && <p className="mono">{address}</p>}
        <div className="notice-actions">
          {action && (
            <Link className="button" href={action.href}>
              {action.label}
            </Link>
          )}
          <Link className="button ghost" href="/">
            Back to the banking hall
          </Link>
        </div>
      </div>
    </div>
  );
}
