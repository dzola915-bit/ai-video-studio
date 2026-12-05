import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { AuthForm } from "@/components/AuthForm";

export default function Page() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-5 py-10">
      <Logo />
      <Suspense><AuthForm mode="register" /></Suspense>
    </main>
  );
}
