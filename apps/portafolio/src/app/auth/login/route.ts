import { NextResponse } from "next/server";
import { buildLoginUrl, isSafeReturnTo } from "@bentlyy/auth-client";
import { getAmgConfig } from "@/lib/amg";
import { createHmac, randomBytes } from "node:crypto";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const returnTo = isSafeReturnTo(url.searchParams.get("returnTo")) ? url.searchParams.get("returnTo")! : "/hub";
  const config = getAmgConfig();
  const nonce = randomBytes(18).toString("base64url");
  const encoded = Buffer.from(returnTo, "utf8").toString("base64url");
  const payload = `${nonce}.${encoded}`;
  const state = `${payload}.${createHmac("sha256", config.clientSecret).update(payload).digest("hex").slice(0, 32)}`;
  const res = NextResponse.redirect(buildLoginUrl(config, returnTo, state));
  res.cookies.set("amg_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/", maxAge: 600 });
  return res;
}
