import { useId } from "react";

/** The Venze mark: a V made of two glass blades (white rim, teal body, dark core). Drawn inline so it stays sharp at any size. */
export function Logo({ size = 48, className, title = "Venze" }: { size?: number; className?: string; title?: string }) {
  const k = useId().replace(/:/g, "");
  const id = (n: string) => `${n}-${k}`;
  const u = (n: string) => `url(#${id(n)})`;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 512 512" role="img" aria-label={title}>
      <defs>
        <path id={id("blade")} d="M34 112 C78 92 138 90 176 106 C206 200 232 300 251 404 C250 422 238 430 228 420 C150 330 80 230 34 112 Z" />
        <clipPath id={id("clip")}><use href={`#${id("blade")}`} /></clipPath>
        <radialGradient id={id("core")} cx="62%" cy="62%" r="70%">
          <stop offset="0" stopColor="#010706" /><stop offset=".55" stopColor="#05231F" /><stop offset="1" stopColor="#1D5F57" />
        </radialGradient>
        <linearGradient id={id("rim")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4FFFD" /><stop offset=".35" stopColor="#BFEDE6" /><stop offset="1" stopColor="#4F9E95" />
        </linearGradient>
        <linearGradient id={id("spec")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".95" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <filter id={id("soft")} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="13" /></filter>
        <filter id={id("hair")} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.2" /></filter>
        <filter id={id("halo")} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="22" /></filter>
        <g id={id("glass")}>
          <use href={`#${id("blade")}`} fill="#2C8A7E" opacity=".35" filter={u("halo")} />
          <use href={`#${id("blade")}`} fill={u("core")} />
          <g clipPath={u("clip")}>
            <use href={`#${id("blade")}`} fill="none" stroke="#5DB5A9" strokeWidth="64" filter={u("soft")} />
            <use href={`#${id("blade")}`} fill="none" stroke={u("rim")} strokeWidth="13" filter={u("hair")} />
            <path d="M46 116 C88 100 136 99 170 110 C150 132 96 136 46 116 Z" fill={u("spec")} filter={u("hair")} />
          </g>
        </g>
      </defs>
      <use href={`#${id("glass")}`} />
      <use href={`#${id("glass")}`} transform="translate(512 0) scale(-1 1)" />
    </svg>
  );
}
