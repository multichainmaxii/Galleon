import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap notice">
      <p className="caps gold">No such vault</p>
      <h1>The corridor ends in a wall.</h1>
      <p>There is nothing kept at this address.</p>
      <Link className="button ghost" href="/">
        Back to the banking hall
      </Link>
    </div>
  );
}
