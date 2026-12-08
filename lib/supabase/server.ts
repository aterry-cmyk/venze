import { createServerClient } from "@supabase/ssr";
import type { Database } from "../database.types";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/** Supabase client for server components, server actions and route handlers, signed in as the visitor. */
export async function db() {
  // signed-in data is per request: never part of a prerendered shell
  await io();
  const store = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // called from a server component: the proxy refreshes the session instead
        }
      },
    },
  });
}
