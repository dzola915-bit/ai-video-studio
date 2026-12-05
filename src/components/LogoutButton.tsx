"use client";
import { useRouter } from "next/navigation";
import { api } from "./api";
export function LogoutButton() {
  const r = useRouter();
  return <button onClick={async () => { await api("/api/auth/logout", { method: "POST" }); r.push("/"); r.refresh(); }} className="hover:text-white">Déconnexion</button>;
}
