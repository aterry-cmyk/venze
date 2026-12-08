/** Chat fills the screen: the tab bar would sit on top of the message box. */
export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<style>{`.tabs{display:none}`}</style></>;
}
