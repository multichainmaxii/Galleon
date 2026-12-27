import { Coin } from "./Coin";

export function Waiting({ children }: { children: React.ReactNode }) {
  return (
    <div className="waiting" role="status">
      <Coin />
      <p>{children}</p>
    </div>
  );
}
