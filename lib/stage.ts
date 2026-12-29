/**
 * A little stage management for the bank's set pieces: the cart ride covers the
 * page while the next one loads, and whatever is on that page waits for the
 * vault door to open before it starts performing.
 */
export const stage = { riding: false };

const RIDE = "galleon:ride";
const ARRIVED = "galleon:arrived";
const CLEAR = "galleon:clear";

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Ask for a cart down to `href`. False means nobody took the fare and the caller should navigate itself. */
export function hailCart(href: string, id: string): boolean {
  const event = new CustomEvent(RIDE, { detail: { href, id }, cancelable: true });
  return !window.dispatchEvent(event);
}

export function onHail(handler: (fare: { href: string; id: string }, take: () => void) => void): () => void {
  const listener = (event: Event) => handler((event as CustomEvent).detail, () => event.preventDefault());
  window.addEventListener(RIDE, listener);
  return () => window.removeEventListener(RIDE, listener);
}

/** A result page announces itself, so the cart knows it has somewhere to stop. */
export function announceArrival(id: string) {
  window.dispatchEvent(new CustomEvent(ARRIVED, { detail: id }));
}

export function onArrival(handler: (id: string) => void): () => void {
  const listener = (event: Event) => handler((event as CustomEvent).detail);
  window.addEventListener(ARRIVED, listener);
  return () => window.removeEventListener(ARRIVED, listener);
}

export function clearStage() {
  stage.riding = false;
  window.dispatchEvent(new Event(CLEAR));
}

/** Run `start` now, or as soon as the cart ride in front of the page has finished. */
export function whenClear(start: () => void): () => void {
  if (!stage.riding) {
    start();
    return () => {};
  }
  const listener = () => {
    window.removeEventListener(CLEAR, listener);
    start();
  };
  window.addEventListener(CLEAR, listener);
  return () => window.removeEventListener(CLEAR, listener);
}
