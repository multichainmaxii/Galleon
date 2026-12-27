const base = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const TestIcons: Record<string, React.ReactNode> = {
  mint: (
    <svg {...base}>
      <path d="M14.5 3.5l6 6-2.8 2.8-6-6zM12.4 7.6L3.5 16.5l4 4 8.9-8.9" />
    </svg>
  ),
  freeze: (
    <svg {...base}>
      <path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5" />
    </svg>
  ),
  enchantments: (
    <svg {...base}>
      <path d="M10 3l1.9 5.1L17 10l-5.1 1.9L10 17l-1.9-5.1L3 10l5.1-1.9zM18 14l.9 2.1L21 17l-2.1.9L18 20l-.9-2.1L15 17l2.1-.9z" />
    </svg>
  ),
  stamp: (
    <svg {...base}>
      <path d="M4 20.5h16M6 16.5l.6-3.6L16.8 2.7l3.5 3.5L10.1 16.4z" />
    </svg>
  ),
  hoard: (
    <svg {...base}>
      <ellipse cx="12" cy="6.5" rx="8" ry="3" />
      <path d="M4 6.5v5.5c0 1.7 3.6 3 8 3s8-1.3 8-3V6.5M4 12v5.5c0 1.7 3.6 3 8 3s8-1.3 8-3V12" />
    </svg>
  ),
  float: (
    <svg {...base}>
      <path d="M3 7.5c3-3 6 3 9 0s6 3 9 0M3 12.5c3-3 6 3 9 0s6 3 9 0M3 17.5c3-3 6 3 9 0s6 3 9 0" />
    </svg>
  ),
  lock: (
    <svg {...base}>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V8a4 4 0 018 0v2.5M12 14.5v2.5" />
    </svg>
  ),
  age: (
    <svg {...base}>
      <path d="M6.5 3h11M6.5 21h11M8 3c0 5 8 5.5 8 9s-8 4-8 9M16 3c0 5-8 5.5-8 9s8 4 8 9" />
    </svg>
  ),
};

export const MarkIcons: Record<string, React.ReactNode> = {
  sound: (
    <svg {...base} strokeWidth={2.2}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  ),
  caution: (
    <svg {...base} strokeWidth={2.2}>
      <path d="M12 7v6.5M12 17.2v.1" />
    </svg>
  ),
  fault: (
    <svg {...base} strokeWidth={2.2}>
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </svg>
  ),
  noted: (
    <svg {...base} strokeWidth={2.2}>
      <path d="M6 12h12" />
    </svg>
  ),
  unknown: (
    <svg {...base} strokeWidth={2.2}>
      <path d="M9 9.5a3 3 0 115 2.2c-.9.7-2 1.3-2 2.8M12 17.7v.1" />
    </svg>
  ),
};

export const SearchIcon = (
  <svg {...base} strokeWidth={1.8}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </svg>
);

export const CopyIcon = (
  <svg {...base} strokeWidth={1.8}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a2 2 0 012-2h9" />
  </svg>
);
