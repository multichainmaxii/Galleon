export function money(value: number, symbol = "$"): string {
  if (value >= 1e9) return `${symbol}${(value / 1e9).toFixed(2)}bn`;
  if (value >= 1e6) return `${symbol}${(value / 1e6).toFixed(2)}m`;
  if (value >= 1e4) return `${symbol}${(value / 1e3).toFixed(1)}k`;
  return `${symbol}${value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function price(value: number): string {
  if (value >= 1) return `$${value.toLocaleString("en-GB", { maximumFractionDigits: 2 })}`;
  if (value >= 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toPrecision(3).replace(/e-(\d+)/, " × 10⁻$1")}`;
}

export function quantity(value: number): string {
  if (value >= 1e12) return `${(value / 1e12).toFixed(2)} tn`;
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)} bn`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)} m`;
  if (value >= 100) return value.toLocaleString("en-GB", { maximumFractionDigits: 0 });
  return value.toLocaleString("en-GB", { maximumFractionDigits: 4 });
}

export function percent(value: number): string {
  return `${value >= 10 ? value.toFixed(0) : value >= 0.1 ? value.toFixed(1) : value.toFixed(2)}%`;
}

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
export const roman = (n: number) => ROMAN[n - 1] ?? String(n);

/** e.g. "27 December 2026" */
export function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** e.g. "27 DEC 2026" */
export function stampDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}
