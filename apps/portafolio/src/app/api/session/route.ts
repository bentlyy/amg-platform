import { NextResponse } from "next/server";
import { getIdentity } from "@/lib/amg";

export const dynamic = "force-dynamic";
export async function GET() {
  const identity = await getIdentity();
  return NextResponse.json(
    { signedIn: Boolean(identity) },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}
