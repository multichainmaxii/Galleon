import { Coin } from "./Coin";

export function Waiting({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap waiting" role="status">
      <Coin plain />
      <p>{children}</p>
    </div>
  );
}
