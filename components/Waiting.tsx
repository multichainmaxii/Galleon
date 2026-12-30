/** Shown while a result is being worked out and no whoosh is covering the wait. */
export function Waiting({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap waiting-page" role="status">
      <div className="waiting-coins" aria-hidden="true">
        <i>G</i>
        <i>G</i>
        <i>G</i>
      </div>
      <p>{children}&hellip;</p>
    </div>
  );
}
