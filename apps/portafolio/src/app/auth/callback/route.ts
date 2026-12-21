import { NextResponse } from "next/server";
import { completeLogin, getAmgConfig } from "@/lib/amg";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const base = getAmgConfig().productUrl;
  const code = url.searchParams.get("code") || undefined;
  const state = url.searchParams.get("state") || undefined;
  if (!code) return NextResponse.redirect(new URL("/?auth_error=1", base));
  const result = await completeLogin(code, state);
  if (!result.ok) return NextResponse.redirect(new URL("/?auth_error=1", base));
  return NextResponse.redirect(new URL(result.returnTo || "/hub", base));
}
