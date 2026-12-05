import { Logo } from "./Logo";
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold text-white">{title}</h1>
      <p className="mt-1 text-sm text-slate-500">Dernière mise à jour : {new Date().getFullYear()}</p>
      <div className="mt-8 space-y-4 text-sm leading-relaxed text-slate-300 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc">{children}</div>
    </main>
  );
}
