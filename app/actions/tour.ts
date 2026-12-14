"use server";
import { cookies } from "next/headers";
import { TOUR_COOKIE } from "@/lib/tour";

/** Remembers on this device that the player has seen "How Venze works". */
export async function tourSeen() {
  (await cookies()).set(TOUR_COOKIE, "1", { maxAge: 60 * 60 * 24 * 365 * 2, sameSite: "lax", path: "/" });
}
