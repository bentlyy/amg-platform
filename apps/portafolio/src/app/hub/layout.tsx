import type { Metadata } from "next";
import "../globals.css";
import { LanguageProvider } from "@/lib/LanguageProvider";

export const metadata: Metadata = {
  title: "AMG Workspace",
  robots: { index: false, follow: false },
};

export default function HubLayout({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>{children}</LanguageProvider>
  );
}
