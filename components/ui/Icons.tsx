/** Plain line icons for the few places a word will not fit. They take the text colour. */
import type { ReactNode, SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const icon = (body: ReactNode) => function Icon(props: P) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" focusable="false" {...props}>{body}</svg>
  );
};
export const CopyIcon = icon(<path d="M9 9h11v11H9zM15 5V4H4v11h1" />);
export const TickIcon = icon(<path d="m5 13 4.500 4.500L19 7" strokeWidth="2" />);
export const XIcon = icon(<path d="M17.8 3.500h3L14.200 11l7.700 9.500h-6l-4.700-5.900-5.400 5.900h-3l7-8L2.400 3.500h6.200l4.200 5.400zM16.700 18.800h1.700L7.700 5.100H5.900z" fill="currentColor" stroke="none" />);
export const SoundIcon = icon(<path d="M4 9.500h3.500L12 5.500v13L7.500 14.500H4zM15.500 9c1.700 1.700 1.700 4.300 0 6M18.300 6.300c3.200 3.200 3.200 8.200 0 11.400" />);
export const MutedIcon = icon(<path d="M4 9.500h3.500L12 5.500v13L7.500 14.500H4zM16 9.500l5 5M21 9.500l-5 5" />);
export const HatIcon = icon(<><path d="M2.700 18.200c3.500 2.500 14.600 2.700 18.600-.2" /><path d="M6.200 16.800C8 12.500 8.300 6.600 14.800 3.600c1.800-.8 3.500.4 4 2-2.400-.4-3.500.6-3.200 2.500.5 3 1.500 5.900 2.400 8.400" /><path d="M7.700 13.200c2.500 1 6.300 1 9-.2" /></>);
export const DiceIcon = icon(<><rect x="4" y="4.500" width="15.500" height="15.500" rx="4.500" transform="rotate(-9 12 12)" /><g fill="currentColor" stroke="none"><circle cx="8.300" cy="9" r="1.500" /><circle cx="12" cy="12.200" r="1.500" /><circle cx="15.700" cy="15.300" r="1.500" /></g></>);
export const ArrowIcon = icon(<path d="M4 12h15M14 7l5 5-5 5" />);
