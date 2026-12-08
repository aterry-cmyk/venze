"use server";
import { cookies } from "next/headers";

/** Remembers on this device that the player has seen "How Venze works". */
export async function tourSeen() {
  (await cookies()).set("venze_tour", "1", { maxAge: 60 * 60 * 24 * 365 * 2, sameSite: "lax", path: "/" });
}
