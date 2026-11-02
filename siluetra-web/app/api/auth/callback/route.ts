import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const errorParam = searchParams.get("error");

  const destination = new URL("/", origin);

  if (errorParam) {
    destination.searchParams.set("auth_error", "oauth_denied");
    return NextResponse.redirect(destination, 303);
  }

  if (code) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      destination.searchParams.set("auth_error", "missing_env");
      return NextResponse.redirect(destination, 303);
    }

    const redirectResponse = NextResponse.redirect(destination, 303);

    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            redirectResponse.cookies.set(name, value, options);
          });
        },
      },
    });

    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      console.error("❌ exchangeCodeForSession failed:", exchangeError.message);
      destination.searchParams.set("auth_error", "session_failed");
      return NextResponse.redirect(destination, 303);
    }

    // Login sukses: arahkan ke root tanpa query auth_error dan bawa cookie sesi aktif
    destination.search = "";
    return redirectResponse;
  }

  return NextResponse.redirect(destination, 303);
}