"use client";
import Link from "next/link";
export default function HubLink({ signedIn, email }: { signedIn: boolean; email?: string }) {
  return (
    <div style={{ position: "fixed", top: 12, right: 12, zIndex: 9999 }}>
      {signedIn ? <Link href="/hub">Hub ({email})</Link> : <Link href="/hub">Iniciar sesión</Link>}
    </div>
  );
}