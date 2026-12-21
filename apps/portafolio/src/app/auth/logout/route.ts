import { logout } from "@/lib/amg";

export const dynamic = "force-dynamic";

export async function GET() { await logout(); }
export async function POST() { await logout(); }
