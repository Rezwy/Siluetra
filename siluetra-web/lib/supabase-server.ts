import { cookies } from "next/headers";
import { supabaseAuthConfig } from "@/lib/access-mode";
import { createCookieAuthClient } from "@/lib/supabase-auth";

// Used exclusively by Route Handlers, where cookie writes and token refresh are
// allowed. Auth tokens stay in HttpOnly cookies; no browser Auth SDK is needed.
export async function createRouteAuthClient() {
  const config = supabaseAuthConfig();
  if (!config) throw new Error("Account configuration unavailable");
  const store = await cookies();
  return createCookieAuthClient(config, {
    getAll: () => store.getAll(),
    setAll: values => {
      for (const { name, value, options } of values) store.set(name, value, options);
    },
  }, process.env.NODE_ENV === "production");
}
