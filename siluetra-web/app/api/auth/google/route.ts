import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

async function handleGoogleAuth(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const searchParams = request.nextUrl.searchParams;
  const prompt = searchParams.get("prompt") || undefined;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { error: "Konfigurasi Supabase environment variable belum lengkap." },
      { status: 500 }
    );
  }

  // Siapkan objek respons sementara untuk menampung cookie PKCE dari Supabase
  let response = NextResponse.next();

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/api/auth/callback`,
      queryParams: prompt
        ? { prompt, access_type: "offline" }
        : { access_type: "offline" },
    },
  });

  if (error || !data?.url) {
    return NextResponse.redirect(
      `${origin}?auth_error=oauth_init_failed`,
      { status: 302 }
    );
  }

  // Buat respons redirect akhir dan transfer seluruh cookie PKCE ke browser
  const redirectResponse = NextResponse.redirect(data.url, { status: 302 });
  response.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });

  return redirectResponse;
}

export async function GET(request: NextRequest) {
  return handleGoogleAuth(request);
}

export async function POST(request: NextRequest) {
  return handleGoogleAuth(request);
}