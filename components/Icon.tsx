// Venze icon set (line icons, 24×24, stroke = currentColor).
const ICONS: Record<string, string> = {
 "globe": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5S9.6 5.8 12 3.5z\"/></svg>",
 "calendar": "<svg viewBox=\"0 0 24 24\"><rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15.5\" rx=\"3\"/><path d=\"M3.5 10h17M8 3v4M16 3v4\"/><path d=\"M7.5 14h2M11 14h2M14.5 14h2M7.5 17h2M11 17h2\"/></svg>",
 "crown": "<svg viewBox=\"0 0 24 24\"><path d=\"M4 8l4 4 4-6 4 6 4-4-1.5 10.5h-13z\" fill=\"currentColor\" stroke-linejoin=\"round\"/></svg>",
 "note": "<svg viewBox=\"0 0 24 24\"><path d=\"M6 3.5h8l4 4V20a.5.5 0 0 1-.5.5h-11.5a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z\"/><path d=\"M14 3.5V8h4M8.5 12h7M8.5 15.5h5\"/></svg>",
 "timer": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"13\" r=\"7.5\"/><path d=\"M12 9v4l2.5 2M9.5 2.5h5M12 2.5v3\"/></svg>",
 "sound": "<svg viewBox=\"0 0 24 24\"><path d=\"M4 9.5h3.5L12 5.5v13l-4.5-4H4z\"/><path d=\"M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11\"/></svg>",
 "mute": "<svg viewBox=\"0 0 24 24\"><path d=\"M4 9.5h3.5L12 5.5v13l-4.5-4H4z\"/><path d=\"M16 9.5l5 5M21 9.5l-5 5\"/></svg>",
 "home": "<svg viewBox=\"0 0 24 24\"><path d=\"M3.5 10.5 12 3.5l8.5 7V19a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5A1.5 1.5 0 0 1 3.5 19z\"/></svg>",
 "games": "<svg viewBox=\"0 0 24 24\"><path d=\"M7.5 7h9a4.5 4.5 0 0 1 4.4 5.4l-.9 4.6a2.4 2.4 0 0 1-4.2 1.1L14 16h-4l-1.8 2.1A2.4 2.4 0 0 1 4 17l-.9-4.6A4.5 4.5 0 0 1 7.5 7z\"/><path d=\"M8 10v4M6 12h4\"/><circle cx=\"15.5\" cy=\"11\" r=\".6\" fill=\"currentColor\"/><circle cx=\"17\" cy=\"13\" r=\".6\" fill=\"currentColor\"/></svg>",
 "arrow": "<svg viewBox=\"0 0 24 24\"><path d=\"M5 12h14M13 6l6 6-6 6\"/></svg>",
 "chev": "<svg viewBox=\"0 0 24 24\"><path d=\"M9 6l6 6-6 6\"/></svg>",
 "feed": "<svg viewBox=\"0 0 24 24\"><rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"4\"/><path d=\"M10 9.5v5l4.5-2.5z\" fill=\"currentColor\" stroke=\"none\"/></svg>",
 "map": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z\"/><circle cx=\"12\" cy=\"10\" r=\"2.4\"/></svg>",
 "play": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4\"/><path d=\"M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6\" opacity=\".0\"/></svg>",
 "crew": "<svg viewBox=\"0 0 24 24\"><circle cx=\"9\" cy=\"8.5\" r=\"3.2\"/><path d=\"M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5\"/><circle cx=\"16.8\" cy=\"9.5\" r=\"2.5\"/><path d=\"M15.5 14.2c2.6-.2 4.5 1.4 5 4.3\"/></svg>",
 "me": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"8.5\" r=\"3.6\"/><path d=\"M5 20c.8-3.8 3.6-5.8 7-5.8s6.2 2 7 5.8\"/></svg>",
 "plus": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 5v14M5 12h14\"/></svg>",
 "search": "<svg viewBox=\"0 0 24 24\"><circle cx=\"11\" cy=\"11\" r=\"6.5\"/><path d=\"M16 16l4 4\"/></svg>",
 "bell": "<svg viewBox=\"0 0 24 24\"><path d=\"M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z\"/><path d=\"M10 20.5a2 2 0 0 0 4 0\"/></svg>",
 "heart": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z\"/></svg>",
 "chat": "<svg viewBox=\"0 0 24 24\"><path d=\"M4.5 18.5V7.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H9z\"/></svg>",
 "send": "<svg viewBox=\"0 0 24 24\"><path d=\"M20.5 3.5L10 14M20.5 3.5l-6.5 17-4-6.5-6.5-4z\"/></svg>",
 "save": "<svg viewBox=\"0 0 24 24\"><path d=\"M6.5 3.5h11v17l-5.5-4-5.5 4z\"/></svg>",
 "ball": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5l3.4 2.5-1.3 4h-4.2l-1.3-4z\"/><path d=\"M12 3.5v4M15.4 10l4.2-1.4M14.1 14l2.6 3.6M9.9 14l-2.6 3.6M8.6 10L4.4 8.6\"/></svg>",
 "clock": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5V12l3 2\"/></svg>",
 "pin": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z\"/></svg>",
 "users": "<svg viewBox=\"0 0 24 24\"><circle cx=\"9\" cy=\"8.5\" r=\"3.2\"/><path d=\"M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5\"/><path d=\"M16 5.5a3 3 0 0 1 0 6M17.5 14.5c1.8.6 2.8 2.2 3 4.5\"/></svg>",
 "back": "<svg viewBox=\"0 0 24 24\"><path d=\"M15 5l-7 7 7 7\"/></svg>",
 "more": "<svg viewBox=\"0 0 24 24\"><circle cx=\"6\" cy=\"12\" r=\"1.3\" fill=\"currentColor\"/><circle cx=\"12\" cy=\"12\" r=\"1.3\" fill=\"currentColor\"/><circle cx=\"18\" cy=\"12\" r=\"1.3\" fill=\"currentColor\"/></svg>",
 "music": "<svg viewBox=\"0 0 24 24\"><path d=\"M9 18V6l10-2v12\"/><circle cx=\"6.5\" cy=\"18\" r=\"2.5\"/><circle cx=\"16.5\" cy=\"16\" r=\"2.5\"/></svg>",
 "locate": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 3v3M12 18v3M3 12h3M18 12h3\"/><circle cx=\"12\" cy=\"12\" r=\"7\"/></svg>",
 "filter": "<svg viewBox=\"0 0 24 24\"><path d=\"M4 6h16M7 12h10M10 18h4\"/></svg>",
 "wallet": "<svg viewBox=\"0 0 24 24\"><path d=\"M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3\"/><rect x=\"4\" y=\"8\" width=\"16\" height=\"11\" rx=\"2.5\"/><path d=\"M16 13.5h.01\"/></svg>",
 "link": "<svg viewBox=\"0 0 24 24\"><path d=\"M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1\"/><path d=\"M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1\"/></svg>",
 "trophy": "<svg viewBox=\"0 0 24 24\"><path d=\"M8 4h8v5a4 4 0 0 1-8 0z\"/><path d=\"M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7\"/></svg>",
 "flame": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 21c-3.6 0-6-2.6-6-6 0-4 3.5-5.5 3.5-9.5 2.5 1.5 3.5 3.5 3.5 5.5 1-1 1.5-2 1.5-3.2 2 1.8 3.5 4.2 3.5 7.2 0 3.4-2.4 6-6 6z\"/></svg>",
 "share": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 15V4M8 8l4-4 4 4\"/><path d=\"M5 12v6.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V12\"/></svg>",
 "gear": "<svg viewBox=\"0 0 24 24\"><path d=\"M10.3 3.4a1 1 0 0 1 1-.9h1.4a1 1 0 0 1 1 .9l.2 1.6a7 7 0 0 1 1.7 1l1.5-.6a1 1 0 0 1 1.2.4l.7 1.2a1 1 0 0 1-.2 1.3l-1.3 1a7 7 0 0 1 0 2l1.3 1a1 1 0 0 1 .2 1.3l-.7 1.2a1 1 0 0 1-1.2.4l-1.5-.6a7 7 0 0 1-1.7 1l-.2 1.6a1 1 0 0 1-1 .9h-1.4a1 1 0 0 1-1-.9l-.2-1.6a7 7 0 0 1-1.7-1l-1.5.6a1 1 0 0 1-1.2-.4l-.7-1.2a1 1 0 0 1 .2-1.3l1.3-1a7 7 0 0 1 0-2l-1.3-1a1 1 0 0 1-.2-1.3l.7-1.2a1 1 0 0 1 1.2-.4l1.5.6a7 7 0 0 1 1.7-1z\"/><circle cx=\"12\" cy=\"12\" r=\"2.8\"/></svg>",
 "check": "<svg viewBox=\"0 0 24 24\"><path d=\"M5 12.5l4.5 4.5L19 7.5\"/></svg>",
 "live": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"3\" fill=\"currentColor\"/><path d=\"M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8\"/></svg>",
 "lock": "<svg viewBox=\"0 0 24 24\"><rect x=\"5\" y=\"10.5\" width=\"14\" height=\"10\" rx=\"2.5\"/><path d=\"M8 10.5V8a4 4 0 0 1 8 0v2.5\"/></svg>",
 "camera": "<svg viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"6.5\" width=\"13\" height=\"11\" rx=\"2.5\"/><path d=\"M16 10.5l5-3v9l-5-3\"/></svg>",
 "x": "<svg viewBox=\"0 0 24 24\"><path d=\"M6 6l12 12M18 6L6 18\"/></svg>",
 "star": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z\"/></svg>",
 "shield": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 3l7 3v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6z\"/></svg>",
 "whistle": "<svg viewBox=\"0 0 24 24\"><circle cx=\"9\" cy=\"14\" r=\"5\"/><path d=\"M12.5 10.5L20 7v4l-5 1.5M9 14h.01\"/></svg>",
 "upload": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 16V4M7.5 8.5L12 4l4.5 4.5\"/><path d=\"M4 15v4a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-4\"/></svg>",
 "flag": "<svg viewBox=\"0 0 24 24\"><path d=\"M5 21V4M5 4h11l-2 4 2 4H5\"/></svg>",
 "comment": "<svg viewBox=\"0 0 24 24\"><path d=\"M4.5 18.5V7.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H9z\"/></svg>"
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 24, className = "" }: { name: string; size?: number; className?: string }) {
  return (
    <i
      className={`ic ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: ICONS[name] ?? "" }}
    />
  );
}
