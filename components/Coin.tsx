/** The bank's mark: a Galleon in gold and oxblood. Used in the nav and on the waiting screen. */
export function Coin({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`mark${className ? ` ${className}` : ""}`} src="/logo.png" alt="Galleon" width={96} height={96} decoding="async" />;
}
