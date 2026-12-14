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
            <a href="#precos" className="hidden px-3 text-slate-300 hover:text-white sm:block">Tarifs</a>
            <a href="#faq" className="hidden px-3 text-slate-300 hover:text-white sm:block">FAQ</a>
            {user ? <Link href="/app" className="btn-primary">Mon studio</Link> : <>
              <Link href="/login" className="btn-ghost">Connexion</Link>
              <Link href="/register" className="btn-primary">Essai gratuit</Link>
            </>}
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-16 pt-16 text-center md:pt-24">
        <span className="badge border border-brand-500/40 bg-brand-500/10 text-brand-400">🛍️ Pour les vendeurs Etsy, Vinted, Shopify, boutiques & créateurs</span>
        <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold leading-tight text-white md:text-6xl">
          Vos produits en <span className="gradient-text">vidéos qui vendent</span>, à partir d'une simple photo
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-400">
          Prenez votre produit en photo avec votre téléphone : l'IA en fait une vidéo prête pour TikTok, Instagram Reels et vos annonces. Sans caméra, sans montage, sans vidéaste.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/register" className="btn-primary px-6 py-3 text-base">Créer ma première vidéo — gratuit</Link>
          <a href="#modos" className="btn-ghost px-6 py-3 text-base">Voir les modes</a>
        </div>
        <p className="mt-3 text-xs text-slate-500">20 crédits offerts · sans carte bancaire · résiliable à tout moment</p>
        {/* Exemple Avant / Après : remplacer apres-lampe-lune.mp4 par une vraie vidéo IA avant le lancement */}
        <div className="mx-auto mt-12 grid max-w-5xl items-center gap-4 md:grid-cols-[1fr_auto_1.6fr]">
          <figure className="card overflow-hidden p-2">
            <img src="/samples/avant-lampe-lune.jpg" alt="Photo d'une lampe lune prise par le vendeur" className="aspect-square w-full rounded-xl object-cover" />
            <figcaption className="py-2 text-sm font-semibold text-slate-300">📷 Avant : votre photo</figcaption>
          </figure>
          <div className="text-3xl text-brand-400 md:text-4xl" aria-hidden>
            <span className="hidden md:inline">→</span><span className="md:hidden">↓</span>
          </div>
          <figure className="card overflow-hidden border-brand-500/50 p-2 shadow-2xl shadow-brand-600/20">
            <video src="/samples/apres-lampe-lune.mp4" poster="/samples/avant-lampe-lune.jpg" autoPlay muted loop playsInline className="aspect-video w-full rounded-xl object-cover" />
            <figcaption className="py-2 text-sm font-semibold text-white">🎬 Après : votre vidéo prête à publier</figcaption>
          </figure>
        </div>
      </section>

      <section id="modos" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-center text-3xl font-bold text-white">6 modes de création</h2>
        <p className="mt-2 text-center text-slate-400">Des modèles vidéo IA de pointe, réunis sur une seule plateforme.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODE_IDS.map((m) => (
            <div key={m} className="card p-6 transition hover:border-brand-500/50">
              <div className="text-3xl">{MODES[m].icon}</div>
              <h3 className="mt-3 font-semibold text-white">{MODES[m].label}</h3>
              <p className="mt-1 text-sm text-slate-400">{MODES[m].desc}</p>
              <p className="mt-3 text-xs text-accent-400">à partir de {MODES[m].baseCredits} crédits</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-center text-3xl font-bold text-white">Fait pour vous si vous vendez…</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["🧶", "Sur Etsy", "Créations, bijoux, déco, impression 3D : montrez vos pièces en mouvement."],
            ["👕", "Sur Vinted & Leboncoin", "Des annonces qui attirent l’œil et sortent du lot."],
            ["🛒", "Sur votre boutique en ligne", "Shopify, WooCommerce, TikTok Shop : une vidéo par fiche produit."],
            ["🏪", "En magasin ou au marché", "Promos, nouveautés, plats du jour : publiez chaque semaine sur vos réseaux."],
          ].map(([i, t, d]) => (
            <div key={t} className="card p-6"><div className="text-3xl">{i}</div><h3 className="mt-3 font-semibold text-white">{t}</h3><p className="mt-1 text-sm text-slate-400">{d}</p></div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-10">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-6">
            <h3 className="font-semibold text-slate-300">🎥 Avec un vidéaste</h3>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-400">
              <li>✗ Souvent plusieurs centaines d'euros par vidéo</li><li>✗ Rendez-vous, tournage, attente du montage</li><li>✗ Difficile de publier chaque semaine</li>
            </ul>
          </div>
          <div className="card border-brand-500/60 p-6">
            <h3 className="font-semibold text-white">✨ Avec AI Video Studio</h3>
            <ul className="mt-3 space-y-1.5 text-sm text-slate-200">
              <li>✓ Dès 0,75 € la vidéo</li><li>✓ Prête en quelques minutes, depuis votre téléphone</li><li>✓ Des dizaines de vidéos par mois pour vos réseaux</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="card grid gap-8 p-8 md:grid-cols-3">
          {[["1", "Envoyez la photo", "Photographiez votre produit avec votre téléphone."], ["2", "Décrivez", "Dites ce que vous voulez : présentateur, ambiance, style."], ["3", "Publiez", "Téléchargez la vidéo HD et partagez-la."]].map(([n, t, d]) => (
            <div key={n}><div className="gradient-text text-4xl font-extrabold">{n}</div><h3 className="mt-2 font-semibold text-white">{t}</h3><p className="text-sm text-slate-400">{d}</p></div>
          ))}
        </div>
      </section>

      <section id="precos" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-center text-3xl font-bold text-white">Des tarifs simples</h2>
        <p className="mb-10 mt-2 text-center text-slate-400">Sans engagement. Annulez quand vous voulez.</p>
        <Pricing />
      </section>

      <section id="faq" className="mx-auto max-w-3xl px-5 py-16">
        <h2 className="mb-8 text-center text-3xl font-bold text-white">Questions fréquentes</h2>
        {[
          ["Comment payer ?", "Par carte bancaire (paiement sécurisé Stripe) ou par virement. Les crédits sont activés dès la confirmation du paiement."],
          ["Qu'est-ce qu'un crédit ?", "Une vidéo de 5 s coûte entre 10 et 20 crédits selon le mode. Si une génération échoue, les crédits sont remboursés automatiquement."],
          ["Les personnes dans les vidéos sont-elles réelles ?", "Non. Les présentateurs sont des personnes fictives générées par IA. Il est interdit de créer des vidéos de personnes réelles sans leur consentement."],
          ["Puis-je utiliser les vidéos commercialement ?", "Oui, avec les plans payants vous pouvez les utiliser dans vos publicités et sur vos réseaux."],
          ["L'essai gratuit a-t-il des limites ?", "Avec l'essai, vos vidéos portent un filigrane « Essai gratuit ». Avec un abonnement, elles sont sans filigrane et vous recevez des crédits chaque mois."],
          ["Puis-je résilier quand je veux ?", "Oui, en un clic depuis votre espace, sans engagement. Votre abonnement reste actif jusqu'à la fin du mois déjà payé."],
          ["Mes données sont-elles protégées ?", "Oui. Vos photos ne sont jamais publiques, jamais utilisées pour entraîner des modèles, et vous pouvez supprimer votre compte et toutes vos données à tout moment."],
        ].map(([q, a]) => (
          <details key={q} className="card mb-3 p-5"><summary className="cursor-pointer font-medium text-white">{q}</summary><p className="mt-3 text-sm text-slate-400">{a}</p></details>
        ))}
      </section>

      <footer className="border-t border-ink-700/60 py-10 text-center text-sm text-slate-500">
        <div className="flex justify-center gap-6">
          <Link href="/legal/conditions" className="hover:text-slate-300">Conditions</Link>
          <Link href="/legal/confidentialite" className="hover:text-slate-300">Confidentialité</Link>
          <Link href="/legal/cgv" className="hover:text-slate-300">CGV</Link>
          <Link href="/legal/mentions" className="hover:text-slate-300">Mentions légales</Link>
        </div>
        <p className="mt-4">© {new Date().getFullYear()} AI Video Studio Pro · France</p>
      </footer>
    </div>
  );
}
