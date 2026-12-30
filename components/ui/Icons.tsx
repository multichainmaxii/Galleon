/** Small hand-drawn icons. They take the text colour; captions beside them do the talking. */
import type { ReactNode, SVGProps } from "react";
import type { PlaceId } from "@/three/path";

type P = SVGProps<SVGSVGElement>;
const icon = (body: ReactNode) => function Icon(props: P) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>{body}</svg>
  );
};
export const CloseIcon = icon(<path d="M6 6.5 18 18M17.6 5.8 6.4 18.2" strokeWidth="3.2" />);
export const CopyIcon = icon(<><rect x="8.5" y="8" width="11.5" height="12.5" rx="3" /><path d="M15.5 4.6A3 3 0 0 0 13 3.5H7a3 3 0 0 0-3 3V14a3 3 0 0 0 1.4 2.5" /></>);
export const TickIcon = icon(<path d="m4.5 13 5 5.2L19.8 6" strokeWidth="3.4" />);
export const XIcon = icon(<path d="M4.6 4.5h3.7l11.1 15h-3.7zM19 4.5l-6.2 6.7M5 19.5l6-6.4" strokeWidth="2.1" />);
export const SoundIcon = icon(<><path d="M4 9.6v5l3.6.4 5 4.2V4.8l-5 4.2z" fill="currentColor" /><path d="M16 9.2c1.5 1.7 1.5 4 0 5.8M18.7 6.6c3 3.1 3 7.8 0 11" /></>);
export const MutedIcon = icon(<><path d="M4 9.6v5l3.6.4 5 4.2V4.8l-5 4.2z" fill="currentColor" /><path d="m16.4 9.5 5 5.2M21.3 9.4l-4.8 5.4" /></>);
export const PurseIcon = icon(<><path d="M9 7.5C4.7 10.4 3.4 14 4 17c.5 2.6 3.4 3.7 8 3.7s7.6-1.100 8.100-3.700c.6-3-.9-6.700-5.100-9.500z" /><path d="M8.500 3.700c2.300 1.200 4.700-.6 7.300.2L14.700 7.500H9.300zM12 11.500v5.200M9.700 13.200h4.500" /></>);
export const HatIcon = icon(<><path d="M2.700 18.200c3.500 2.500 14.600 2.700 18.600-.2" /><path d="M6.200 16.800C8 12.500 8.300 6.600 14.800 3.600c1.800-.8 3.500.4 4 2-2.400-.4-3.500.6-3.200 2.500.5 3 1.500 5.900 2.400 8.400" /><path d="M7.700 13.200c2.500 1 6.300 1 9-.2" /></>);
export const DiceIcon = icon(<><rect x="4" y="4.500" width="15.500" height="15.500" rx="4.500" transform="rotate(-9 12 12)" /><g fill="currentColor" stroke="none"><circle cx="8.300" cy="9" r="1.500" /><circle cx="12" cy="12.200" r="1.500" /><circle cx="15.700" cy="15.300" r="1.500" /></g></>);
export const FlameIcon = icon(<path d="M12.600 2.800c.8 3.500 5.900 5.700 5.900 11 0 4.200-2.800 7.200-6.500 7.200s-6.500-2.700-6.500-6.500c0-2.700 1.500-4.300 2.600-5.900.5 1.300 1.200 2 2 2.200-.4-3.200.4-6.200 2.500-8z" fill="currentColor" />);
export const EyeIcon = icon(<><path d="M2.700 12.500C5.300 8 8.500 6 12 6s6.900 2.200 9.300 6.200C19 16.500 15.700 18.500 12 18.500s-7-2-9.300-6z" /><circle cx="12" cy="12.200" r="2.700" fill="currentColor" /></>);
export const ArrowIcon = icon(<path d="M4 12.300c5 .4 10-.4 15.500-.3M13.500 5.500c1.500 2.900 3.500 5 6.200 6.500-2.700 1.300-4.900 3.500-6 6.500" strokeWidth="3" />);
export const LinkIcon = icon(<path d="M10 13.800a4 4 0 0 0 5.800.2l3-3a4 4 0 0 0-5.700-5.700l-1.300 1.300M14 10.200a4 4 0 0 0-5.800-.2l-3 3a4 4 0 0 0 5.700 5.700l1.300-1.300" />);
export const GateIcon = icon(<path d="M4 21V11.500C4 6.500 7 3.300 12 3.300s8 3.200 8 8.200V21M8.700 21v-9.500M12 21V8M15.300 21v-9.500M4 16h16" />);

const wand = icon(<><path d="M4 20.500 14.600 9.400" strokeWidth="4" /><path d="M18 2.600c.3 2.400 1 3.100 3.300 3.500-2.300.4-3 1.200-3.300 3.500-.4-2.300-1.100-3.100-3.400-3.500 2.300-.4 3-1.100 3.400-3.500z" fill="currentColor" strokeWidth="1.600" /></>);
const paw = icon(<g fill="currentColor" strokeWidth="1.500"><path d="M12 12c3 0 6 3.200 5.700 5.900-.3 2.400-3 2.300-5.700 2.300s-5.500.2-5.700-2.200C6 15.200 9 12 12 12z" /><ellipse cx="4.700" cy="11" rx="1.900" ry="2.500" transform="rotate(-20 4.700 11)" /><ellipse cx="9" cy="6.300" rx="2" ry="2.800" /><ellipse cx="15.200" cy="6.300" rx="2" ry="2.800" /><ellipse cx="19.400" cy="11" rx="1.900" ry="2.500" transform="rotate(20 19.400 11)" /></g>);
const robe = icon(<path d="M9 3.500c1 1.800 5 1.800 6 0l3.500 2 2.800 7.300-3.700 1.500-.6-1.700.9 8.200c-3.600 1.300-8.200 1.300-11.800 0L7 12.600l-.6 1.700-3.700-1.500L5.500 5.500zM12 5v15.500" />);
const quill = icon(<><path d="M5 20c1.700-7.500 6.200-14.300 15-16.500.4 7.400-3.500 12.600-12.500 13z" /><path d="M4 21.500C6.700 15.500 10.300 11 15 8" /></>);
const paper = icon(<><path d="M4 5.500c4-1.300 8-1.300 12.500 0V20c-4-1.200-8-1.200-12.500 0zM16.500 9l3.500.6V19c0 1.200-2.200 1.700-3.500 1" /><path d="M7.300 9c2-.4 4-.4 6 0M7.300 12.700c2-.4 4-.4 6 0M7.300 16.200c1.200-.2 2.400-.2 3.500-.1" /></>);
const vault = icon(<><path d="M3.500 20.500V11C3.500 6 7 3 12 3s8.500 3 8.500 8v9.500z" /><circle cx="12" cy="12.600" r="4.200" /><path d="M12 8.400v2.300M12 14.500v2.300M7.800 12.600h2.300M13.900 12.600h2.300" /></>);
export const PLACE_ICON: Record<PlaceId, (p: P) => ReactNode> = { wands: wand, pets: paw, robes: robe, owls: quill, news: paper, vault };
