import { prisma } from "./db";
import { fmtEur } from "./plans";
import { asLang, dateLocale, tFor, type Lang, type T } from "./i18n";

const APP = () => process.env.APP_URL ?? "http://localhost:3000";
const BRAND = () => process.env.BRAND_NAME ?? "AI Video Studio Pro";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(t: T, title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#07070c;font-family:Inter,Arial,sans-serif;color:#e5e7eb">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<div style="font-weight:700;font-size:18px;color:#a78bfa;margin-bottom:24px">${esc(BRAND())}</div>
<div style="background:#13131f;border:1px solid #2a2a3d;border-radius:16px;padding:28px">
<h1 style="margin:0 0 12px;font-size:20px;color:#fff">${title}</h1>
<div style="font-size:15px;line-height:1.6;color:#cbd5e1">${body}</div>
${cta ? `<a href="${cta.url}" style="display:inline-block;margin-top:20px;background:linear-gradient(90deg,#7c3aed,#06b6d4);color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600">${cta.label}</a>` : ""}
</div>
<p style="font-size:12px;color:#64748b;margin-top:20px">${t("Vous recevez cet email car vous avez un compte {brand}.", { brand: esc(BRAND()) })} <a href="${APP()}/app/profile" style="color:#94a3b8">${t("Gérer mes préférences")}</a></p>
</div></body></html>`;
}

export type PaymentInstructions = { amountEur: number; label: string; orderCode: string; lines: [string, string][] };
const instructionsHtml = (t: T, p: PaymentInstructions) =>
  `<table style="width:100%;font-size:14px;margin:12px 0">${[[t("Montant"), fmtEur(p.amountEur)], [t("Libellé / référence"), p.orderCode], ...p.lines]
    .map(([k, v]) => `<tr><td style="padding:4px 0;color:#94a3b8">${esc(k)}</td><td style="text-align:right;color:#fff"><b>${esc(v)}</b></td></tr>`).join("")}</table>`;

export const userLang = (u: { locale?: string | null }): Lang => asLang(u.locale) ?? "pt";


export function templatesFor(lang: Lang) {
  const t = tFor(lang);
  const L = (title: string, body: string, cta?: { label: string; url: string }) => layout(t, title, body, cta);
  const d = (x: Date) => x.toLocaleDateString(dateLocale(lang));
  return {
    verify: (token: string) => ({
      subject: t("Confirmez votre email"),
      html: L(t("Bienvenue 👋"), t("Confirmez votre email pour activer vos 20 crédits offerts et créer vos premières vidéos IA."),
        { label: t("Confirmer mon email"), url: `${APP()}/api/auth/verify?token=${token}` }),
    }),
    generationDone: (id: string, prompt: string) => ({
      subject: t("Votre vidéo IA est prête 🎬"),
      html: L(t("Vidéo prête"), t("Génération terminée : « {p} »", { p: esc(prompt.slice(0, 120)) }), { label: t("Voir la vidéo"), url: `${APP()}/app/history#${id}` }),
    }),
    generationFailed: (prompt: string) => ({
      subject: t("Échec de génération – crédits remboursés"),
      html: L(t("La génération a échoué"), t("Impossible de générer « {p} ». Vos crédits ont été intégralement remboursés.", { p: esc(prompt.slice(0, 120)) }),
        { label: t("Réessayer"), url: `${APP()}/app/create` }),
    }),
    lowCredits: (credits: number) => ({
      subject: t("Vos crédits sont presque épuisés"),
      html: L(t("Crédits faibles"), t("Il vous reste <b>{n}</b> crédits. Rechargez ou changez de plan pour continuer à créer.", { n: credits }),
        { label: t("Recharger"), url: `${APP()}/app/billing` }),
    }),
    orderCreated: (p: PaymentInstructions) => ({
      subject: t("Paiement en attente – {label}", { label: p.label }),
      html: L(t("Instructions de paiement"), `${t("Pour activer <b>{label}</b>, effectuez le paiement :", { label: esc(p.label) })}${instructionsHtml(t, p)}${t("Les crédits sont activés dès que le paiement est confirmé.")}`,
        { label: t("Voir ma commande"), url: `${APP()}/app/billing` }),
    }),
    orderPaid: (label: string, credits: number) => ({
      subject: t("Paiement confirmé ✅"),
      html: L(t("Merci !"), t("Votre paiement pour <b>{label}</b> est confirmé. Solde actuel : <b>{n}</b> crédits.", { label: esc(label), n: credits }),
        { label: t("Créer une vidéo"), url: `${APP()}/app/create` }),
    }),
    renewalDue: (plan: string, p: PaymentInstructions, due: Date) => ({
      subject: t("Renouvellement du plan {plan} – paiement avant le {date}", { plan, date: d(due) }),
      html: L(t("Renouvelez votre abonnement"), `${t("Votre plan <b>{plan}</b> se termine le {date}. Pour continuer sans interruption :", { plan: esc(plan), date: d(due) })}${instructionsHtml(t, p)}`,
        { label: t("Renouveler"), url: `${APP()}/app/billing` }),
    }),
    subscriptionExpired: () => ({
      subject: t("Votre abonnement est terminé"),
      html: L(t("Abonnement terminé"), t("Votre plan a expiré faute de paiement. Vos vidéos restent téléchargeables. Vous pouvez le réactiver à tout moment."),
        { label: t("Voir les offres"), url: `${APP()}/app/billing` }),
    }),
    paymentFailed: () => ({
      subject: t("Échec de paiement – action requise"),
      html: L(t("Paiement refusé"), t("Le renouvellement a échoué. Mettez à jour votre moyen de paiement pour éviter l'interruption du service."),
        { label: t("Mettre à jour le paiement"), url: `${APP()}/app/billing` }),
    }),
    firstVideo: (credits: number) => ({
      subject: t("Votre première vidéo en 2 minutes 🎬"),
      html: L(t("Prêt pour votre première vidéo ?"), t("Il vous reste <b>{n}</b> crédits offerts. Prenez votre produit en photo avec votre téléphone, choisissez un <b>modèle prêt à l'emploi</b> (bijoux, mode, cosmétique, déco…) et votre vidéo est prête en quelques minutes.", { n: credits }),
        { label: t("Créer ma première vidéo"), url: `${APP()}/app/create?mode=PRODUCT_TO_VIDEO` }),
    }),
    welcomeOffer: (code?: string) => ({
      subject: code ? t("−30 % sur votre premier mois 🎁") : t("Passez à la vitesse supérieure 🚀"),
      html: L(t("Des vidéos sans filigrane, tous les mois"),
        `${t("Avec un abonnement, vos vidéos sont <b>sans filigrane</b>, en HD, et vous recevez des crédits chaque mois. Résiliable à tout moment.")}` +
        (code ? `<p style="font-size:18px;margin:16px 0">${t("Code de bienvenue : <b style=\"color:#fff\">{c}</b> (−30 % le premier mois)", { c: esc(code) })}</p>` : ""),
        { label: t("Voir les offres"), url: `${APP()}/app/billing` }),
    }),
    referralReward: (bonus: number, credits: number, sponsor: boolean) => ({
      subject: t("+{n} crédits offerts 🎁", { n: bonus }),
      html: L(t("Merci !"), (sponsor ? t("Une personne que vous avez invitée vient de s'abonner.") : t("Bienvenue parmi les abonnés !")) + " " +
        t("Vous recevez <b>{n}</b> crédits offerts. Solde : <b>{c}</b> crédits.", { n: bonus, c: credits }),
        { label: t("Créer une vidéo"), url: `${APP()}/app/create` }),
    }),
    adminNewOrder: (email: string, p: PaymentInstructions) => ({
      subject: t("💰 Nouvelle commande {code} – {amount}", { code: p.orderCode, amount: fmtEur(p.amountEur) }),
      html: L(t("Nouvelle commande à confirmer"), `${t("Client")}: <b>${esc(email)}</b>${instructionsHtml(t, p)}${t("Vérifiez la réception sur le compte bancaire puis confirmez dans l'admin.")}`,
        { label: t("Confirmer les paiements"), url: `${APP()}/admin#payments` }),
    }),
    adminProof: (email: string, code: string, amountEur: number, proof: string) => ({
      subject: t("🔔 Paiement déclaré {code} – {amount}", { code, amount: fmtEur(amountEur) }),
      html: L(t("Paiement déclaré"), t("{email} déclare avoir payé la commande {code}. Référence : {proof}", { email: esc(email), code: esc(code), proof: esc(proof) }),
        { label: t("Confirmer les paiements"), url: `${APP()}/admin#payments` }),
    }),
    adminReport: (r: Record<string, string | number>) => ({
      subject: t("Rapport d'activité – {date}", { date: d(new Date()) }),
      html: L(t("Dernières 24 h"),
        `<table style="width:100%;font-size:14px">${Object.entries(r).map(([k, v]) => `<tr><td style="padding:4px 0;color:#94a3b8">${esc(t(k))}</td><td style="text-align:right;color:#fff"><b>${esc(String(v))}</b></td></tr>`).join("")}</table>`,
        { label: t("Tableau de bord admin"), url: `${APP()}/admin` }),
    }),
  };
}
type TemplateName = keyof ReturnType<typeof templatesFor>;
export const templates = templatesFor("fr");

export async function sendEmail(to: string, template: TemplateName, content: { subject: string; html: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`📧 [email:${template}] → ${to} : ${content.subject}`);
    await prisma.emailLog.create({ data: { to, template, subject: content.subject, status: "LOGGED" } }).catch(() => {});
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject: content.subject, html: content.html }),
    });
    if (!res.ok) throw new Error(`Resend HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    await prisma.emailLog.create({ data: { to, template, subject: content.subject, status: "SENT" } });
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error("[email]", error);
    await prisma.emailLog.create({ data: { to, template, subject: content.subject, status: "FAILED", error } }).catch(() => {});
  }
}
