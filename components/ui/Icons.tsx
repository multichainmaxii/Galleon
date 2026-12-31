/** Small engraved line icons. They take the text colour; captions beside them do the talking. */
import type { ReactNode, SVGProps } from "react";
import type { PlaceId } from "@/three/path";

type P = SVGProps<SVGSVGElement>;
const icon = (body: ReactNode) => function Icon(props: P) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>{body}</svg>
  );
};
export const CloseIcon = icon(<path d="M6 6.5 18 18M17.6 5.8 6.4 18.2" strokeWidth="2.1" />);
export const CopyIcon = icon(<><rect x="8.5" y="8" width="11.5" height="12.5" rx="3" /><path d="M15.5 4.6A3 3 0 0 0 13 3.5H7a3 3 0 0 0-3 3V14a3 3 0 0 0 1.4 2.5" /></>);
export const TickIcon = icon(<path d="m4.5 13 5 5.2L19.8 6" strokeWidth="2.4" />);
export const XIcon = icon(<path d="M4.6 4.5h3.7l11.1 15h-3.7zM19 4.5l-6.2 6.7M5 19.5l6-6.4" strokeWidth="2.1" />);
export const SoundIcon = icon(<><path d="M4 9.6v5l3.6.4 5 4.2V4.8l-5 4.2z" fill="currentColor" /><path d="M16 9.2c1.5 1.7 1.5 4 0 5.8M18.7 6.6c3 3.1 3 7.8 0 11" /></>);
export const MutedIcon = icon(<><path d="M4 9.6v5l3.6.4 5 4.2V4.8l-5 4.2z" fill="currentColor" /><path d="m16.4 9.5 5 5.2M21.3 9.4l-4.8 5.4" /></>);
export const PurseIcon = icon(<><path d="M9 7.5C4.7 10.4 3.4 14 4 17c.5 2.6 3.4 3.7 8 3.7s7.6-1.100 8.100-3.700c.6-3-.9-6.700-5.100-9.500z" /><path d="M8.500 3.700c2.300 1.200 4.700-.6 7.300.2L14.700 7.500H9.300zM12 11.500v5.200M9.700 13.200h4.500" /></>);
export const HatIcon = icon(<><path d="M2.700 18.200c3.500 2.500 14.600 2.700 18.600-.2" /><path d="M6.200 16.800C8 12.500 8.300 6.600 14.800 3.600c1.800-.8 3.500.4 4 2-2.400-.4-3.500.6-3.200 2.500.5 3 1.500 5.900 2.400 8.400" /><path d="M7.700 13.200c2.500 1 6.300 1 9-.2" /></>);
export const DiceIcon = icon(<><rect x="4" y="4.500" width="15.500" height="15.500" rx="4.500" transform="rotate(-9 12 12)" /><g fill="currentColor" stroke="none"><circle cx="8.300" cy="9" r="1.500" /><circle cx="12" cy="12.200" r="1.500" /><circle cx="15.700" cy="15.300" r="1.500" /></g></>);
export const FlameIcon = icon(<path d="M12.600 2.800c.8 3.500 5.900 5.700 5.900 11 0 4.200-2.800 7.200-6.500 7.200s-6.500-2.700-6.500-6.500c0-2.700 1.500-4.300 2.600-5.900.5 1.300 1.200 2 2 2.200-.4-3.200.4-6.200 2.500-8z" fill="currentColor" />);
export const EyeIcon = icon(<><path d="M2.700 12.500C5.300 8 8.500 6 12 6s6.900 2.200 9.300 6.200C19 16.500 15.700 18.500 12 18.500s-7-2-9.300-6z" /><circle cx="12" cy="12.200" r="2.700" fill="currentColor" /></>);
export const ArrowIcon = icon(<path d="M4 12.300c5 .4 10-.4 15.500-.3M13.500 5.500c1.500 2.900 3.500 5 6.200 6.500-2.700 1.300-4.900 3.500-6 6.500" strokeWidth="1.9" />);
export const LinkIcon = icon(<path d="M10 13.800a4 4 0 0 0 5.800.2l3-3a4 4 0 0 0-5.700-5.700l-1.300 1.300M14 10.200a4 4 0 0 0-5.800-.2l-3 3a4 4 0 0 0 5.700 5.700l1.300-1.300" />);
export const GateIcon = icon(<path d="M4 21V11.500C4 6.500 7 3.300 12 3.300s8 3.200 8 8.200V21M8.700 21v-9.500M12 21V8M15.300 21v-9.500M4 16h16" />);

const wand = icon(<><path d="M3.500 21 14 9.500l1.600 1.500L5 22z" fill="currentColor" strokeWidth="1" /><path d="M6.200 16.600l2.300 2.200M8 14.700l2.200 2.100" stroke="#17110c" strokeWidth="1" /><path d="M18 2.500c.3 2.600 1 3.400 3.500 3.700-2.500.4-3.200 1.200-3.500 3.800-.4-2.600-1.100-3.400-3.600-3.800 2.500-.3 3.200-1.100 3.600-3.700z" fill="currentColor" strokeWidth=".8" /><path d="M12 3v2M11 4h2M20.500 12.500v1.600M19.700 13.300h1.600" strokeWidth="1.100" /></>);
const paw = icon(<><path d="M12 2.300v2M5 21.500h14M6.500 21.500v-9.700C6.500 7.500 8.700 4.300 12 4.300s5.500 3.200 5.500 7.500v9.700M6.500 12h11M9.300 21.500V5.600M14.700 21.500V5.600" strokeWidth="1.300" /><path d="M10.300 18.700c0-2 .6-3.600 1.900-3.600 1.400 0 2 1.500 2 3.600zM11 15.500l-.3-1.700 1.300.7 1.300-.7-.2 1.700" fill="currentColor" strokeWidth=".8" /></>);
const robe = icon(<><path d="M9 3c.9 1.700 5.100 1.700 6 0l3.700 2 2.800 8-3.400 1.300-1.100-3 1.200 9.700c-3.700 1.300-8.700 1.300-12.400 0L7 11.300l-1.100 3L2.500 13l2.800-8z" /><path d="M9 3c.2 3 1.300 4.600 3 5.400C13.700 7.600 14.800 6 15 3M12 8.400v13.400M9 13.500l-.6 6.300M15 13.500l.6 6.300M7.200 12.300c3 .9 6.600.9 9.600 0" strokeWidth="1.100" /></>);
const quill = icon(<><path d="M2.700 8h18.600v12H2.700zM2.700 8l9.300 7 9.300-7M2.700 20l6.800-7M21.300 20l-6.800-7" strokeWidth="1.400" /><circle cx="12" cy="15" r="2.500" fill="currentColor" strokeWidth=".8" /><path d="M8 5.500c1.300-2 2.700-2.700 4-1.200 1.300-1.500 2.700-.8 4 1.200" strokeWidth="1.300" /></>);
const paper = icon(<><path d="M3.500 4.500h14V20h-12a2 2 0 0 1-2-2zM17.500 8.500h3V18a2 2 0 0 1-2 2h-1" /><path d="M6 7.500h9" strokeWidth="2.200" /><path d="M6 10.700h4v3.600H6zM12 10.700h3M12 12.500h3M12 14.300h3M6 16.700h9" strokeWidth="1.100" /></>);
const vault = icon(<><path d="M3 21.500h18M4.500 19h15M3.500 9 12 3.500 20.500 9zM5.500 9.500V19M18.500 9.500V19M8.300 9.500V19M15.700 9.500V19" strokeWidth="1.300" /><path d="M12 11c.4 1.500 2.200 2.300 2.200 4.300a2.200 2.200 0 0 1-4.400 0c0-1.100.6-1.700 1-2.300.3.500.5.7.8.8-.1-1.200 0-2 .4-2.800z" fill="currentColor" strokeWidth=".7" /></>);
export const PLACE_ICON: Record<PlaceId, (p: P) => ReactNode> = { wands: wand, pets: paw, robes: robe, owls: quill, news: paper, vault };
