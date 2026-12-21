import { redirect, notFound } from "next/navigation";
import { getIdentity } from "@/lib/amg";
import { products, launchUrl } from "@/lib/products";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default async function Open({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = products().find(p => p.id === id);
  if (!product) notFound();
  const identity = await getIdentity();
  if (!identity) redirect("/auth/login?returnTo=" + encodeURIComponent("/hub/open/" + id));
  const destination = launchUrl(product);
  if (!destination || !identity.tools.some(tool => tool.slug === id)) redirect("/hub?unavailable=" + id);
  redirect(destination);
}
