/** The guide covers the screen; the tab bar comes back when it's done. */
export default function HowLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<style>{`.tabs{display:none}`}</style></>;
}
