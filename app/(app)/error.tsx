"use client";
import { useEffect } from "react";
import Link from "next/link";
import { BT } from "@/components/ui";

/** Something failed to load: say so plainly and offer a retry, never an empty screen pretending there's no data. */
export default function ScreenError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="page center errscreen">
      <BT size={40}>OFFSIDE</BT>
      <p className="t15 mut mt12">This screen didn&apos;t load. Check your connection and try again.</p>
      {error.digest && <p className="t12 mut2 mt8">Reference {error.digest}</p>}
      <div className="stack mt24">
        <button className="btn pri" onClick={reset}>Try again</button>
        <Link href="/play" className="btn sec">Back to Play</Link>
      </div>
    </main>
  );
}
