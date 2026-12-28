import "./base.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  metadataBase: new URL("https://portafolio.amgdeveloper.cl"),
  title: "Alejandro Muñoz Garay — Desarrollador de Software",
  description: "Portafolio profesional de Alejandro Muñoz Garay. Desarrollo de software, sistemas web, integraciones y productos digitales.",
  icons: { icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/favicon.png", type: "image/png", sizes: "64x64" }], apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preload" as="image" href="/images/portfolio/original-art.webp" fetchPriority="high" />
      </head>
      <body>{children}</body>
    </html>
  );
}
