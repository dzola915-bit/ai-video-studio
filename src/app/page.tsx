import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Pricing } from "@/components/Pricing";
import { MODES, MODE_IDS } from "@/lib/plans";
import { getCurrentUser } from "@/lib/auth";

export default async function Home() {
  const user = await getCurrentUser();
  return (
    <div>
      <header className="sticky top-0 z-20 border-b border-ink-700/60 bg-ink-950/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <Logo />
          <nav className="flex items-center gap-2 text-sm">
            <a href="#precos" className="hidden px-3 text-slate-300 hover:text-white sm:block">Preços</a>
            <a href="#faq" className="hidden px-3 text-slate-300 hover:text-white sm:block">FAQ</a>
            {user ? <Link href="/app" className="btn-primary">O meu estúdio</Link> : <>
              <Link href="/login" className="btn-ghost">Entrar</Link>
              <Link href="/register" className="btn-primary">Começar grátis</Link>
            </>}
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-16 pt-16 text-center md:pt-24">
        <span className="badge border border-brand-500/40 bg-brand-500/10 text-brand-400">🇦🇴 Feito para os negócios de Angola</span>
        <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold leading-tight text-white md:text-6xl">
          Vídeos profissionais com <span className="gradient-text">inteligência artificial</span>, em minutos
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-400">
          Envie a foto do seu produto e um apresentador IA mostra-o aos seus clientes. Anúncios para Instagram, TikTok e WhatsApp sem câmara, sem estúdio, sem atores.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/register" className="btn-primary px-6 py-3 text-base">Criar o meu primeiro vídeo — grátis</Link>
          <a href="#modos" className="btn-ghost px-6 py-3 text-base">Ver os modos</a>
        </div>
        <p className="mt-3 text-xs text-slate-500">20 créditos oferecidos · sem cartão bancário</p>
        <div className="card mx-auto mt-12 max-w-4xl overflow-hidden p-2">
          <video src="/samples/demo.mp4" autoPlay muted loop playsInline className="aspect-video w-full rounded-xl object-cover" />
        </div>
      </section>

      <section id="modos" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-center text-3xl font-bold text-white">6 modos de criação</h2>
        <p className="mt-2 text-center text-slate-400">Os melhores modelos de vídeo IA do mundo, numa só plataforma.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODE_IDS.map((m) => (
            <div key={m} className="card p-6 transition hover:border-brand-500/50">
              <div className="text-3xl">{MODES[m].icon}</div>
              <h3 className="mt-3 font-semibold text-white">{MODES[m].label}</h3>
              <p className="mt-1 text-sm text-slate-400">{MODES[m].desc}</p>
              <p className="mt-3 text-xs text-accent-400">a partir de {MODES[m].baseCredits} créditos</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="card grid gap-8 p-8 md:grid-cols-3">
          {[["1", "Envie a foto", "Fotografe o seu produto com o telemóvel."], ["2", "Descreva", "Diga o que quer: apresentador, ambiente, estilo."], ["3", "Publique", "Descarregue o vídeo HD e partilhe nas redes."]].map(([n, t, d]) => (
            <div key={n}><div className="gradient-text text-4xl font-extrabold">{n}</div><h3 className="mt-2 font-semibold text-white">{t}</h3><p className="text-sm text-slate-400">{d}</p></div>
          ))}
        </div>
      </section>

      <section id="precos" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-center text-3xl font-bold text-white">Preços simples, em Kwanza</h2>
        <p className="mb-10 mt-2 text-center text-slate-400">Sem fidelização. Cancele quando quiser.</p>
        <Pricing />
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-5 py-16">
        <h2 className="mb-8 text-center text-3xl font-bold text-white">Perguntas frequentes</h2>
        {[
          ["Como pago?", "Por Multicaixa Express, referência Multicaixa (ATM / app do banco) ou transferência bancária. Os créditos são ativados após confirmação do pagamento."],
          ["O que é um crédito?", "Um vídeo de 5 s custa entre 10 e 20 créditos consoante o modo. Se uma geração falhar, os créditos são devolvidos automaticamente."],
          ["As pessoas nos vídeos são reais?", "Não. Os apresentadores são pessoas fictícias geradas por IA. É proibido gerar vídeos de pessoas reais sem o seu consentimento."],
          ["Posso usar os vídeos comercialmente?", "Sim, com os planos pagos pode usar os vídeos nos seus anúncios e redes sociais."],
          ["Os meus dados estão protegidos?", "Sim. As suas fotos nunca são públicas, nunca são usadas para treinar modelos, e pode apagar a sua conta e todos os dados a qualquer momento."],
        ].map(([q, a]) => (
          <details key={q} className="card mb-3 p-5"><summary className="cursor-pointer font-medium text-white">{q}</summary><p className="mt-3 text-sm text-slate-400">{a}</p></details>
        ))}
      </section>

      <footer className="border-t border-ink-700/60 py-10 text-center text-sm text-slate-500">
        <div className="flex justify-center gap-6">
          <Link href="/legal/termos" className="hover:text-slate-300">Termos</Link>
          <Link href="/legal/privacidade" className="hover:text-slate-300">Privacidade</Link>
        </div>
        <p className="mt-4">© {new Date().getFullYear()} AI Video Studio Pro · Luanda, Angola</p>
      </footer>
    </div>
  );
}
