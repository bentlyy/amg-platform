import { redirect } from "next/navigation";
import { getIdentity } from "@/lib/amg";
import { products } from "@/lib/products";
import Workspace from "@/components/Workspace";
export const dynamic = "force-dynamic";
export const metadata = { title: "AMG Workspace", robots: { index: false, follow: false } };

export default async function HubPage({ searchParams }: { searchParams: Promise<{ unavailable?: string }> }) {
  const identity = await getIdentity();
  if (!identity) redirect("/auth/login?returnTo=/hub");
  const query = await searchParams;
  return <Workspace
    products={products().map(({ url, ...p }) => ({
      ...p,
      available: Boolean(url),
      permitted: identity.tools.some(tool => tool.slug === p.id),
    }))}
    notice={query.unavailable ? "Esta aplicación no está configurada o no está habilitada para tu cuenta." : undefined}
  />;
}
