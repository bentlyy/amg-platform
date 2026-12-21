import type { Metadata } from "next";

export const metadata: Metadata = {
  metadataBase: new URL("https://portafolio.amgdeveloper.cl"),
  title: "Alejandro Mu?oz Garay ? Desarrollador de Software",
  description: "Portafolio profesional de Alejandro Mu?oz Garay. Desarrollo de software, sistemas web, integraciones y productos digitales.",
  icons: { icon: "/favicon.png", apple: "/favicon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
