import { LegalPage } from "@/components/LegalPage";
import { legal, vatMention } from "@/lib/legal";
import { PLANS, PAID_PLANS, TOPUP, fmtEur } from "@/lib/plans";
export const metadata = { title: "Conditions générales de vente" };
export default function Page() {
  return (
    <LegalPage title="Conditions générales de vente">
      <h2>1. Vendeur</h2>
      <p>{legal.brand} est édité par {legal.name}, {legal.status}, SIRET {legal.siret}, {legal.address}. Contact : {legal.email}.</p>
      <h2>2. Offres et prix</h2>
      <ul>
        {PAID_PLANS.map((id) => <li key={id}>{PLANS[id].name} : {fmtEur(PLANS[id].priceEur)} par mois — {PLANS[id].monthlyCredits} crédits par mois.</li>)}
        <li>Recharge : {TOPUP.credits} crédits pour {fmtEur(TOPUP.priceEur)}, sans date d'expiration.</li>
      </ul>
      <p>Prix en euros, toutes taxes comprises. {vatMention()}.</p>
      <h2>3. Abonnement et renouvellement</h2>
      <ul>
        <li>Paiement par carte : l'abonnement est renouvelé automatiquement chaque mois à date anniversaire, jusqu'à résiliation.</li>
        <li>Paiement par virement : abonnement prépayé de 30 jours, non reconduit sans nouveau paiement.</li>
        <li>Résiliation à tout moment depuis « Abonnement → Gérer mon abonnement », sans frais. Le plan reste actif jusqu'à la fin de la période payée ; aucun prorata n'est remboursé.</li>
        <li>Les crédits non utilisés restent disponibles sur le compte tant que celui-ci existe.</li>
      </ul>
      <h2>4. Droit de rétractation</h2>
      <p>Le service fournit un contenu numérique non fourni sur support matériel. Conformément à l'article L221-28 13° du Code de la consommation, le client demande l'exécution immédiate du service lors de la commande et renonce expressément à son droit de rétractation, ce qu'il reconnaît en cochant la case prévue avant le paiement.</p>
      <h2>5. Exécution du service</h2>
      <p>Une génération consomme des crédits selon le mode et la durée affichés avant validation. En cas d'échec technique, les crédits sont automatiquement restitués. Les résultats produits par l'IA peuvent varier et ne sont pas garantis conformes à une attente esthétique particulière.</p>
      <h2>6. Utilisation interdite</h2>
      <p>Voir les <a href="/legal/conditions" className="text-brand-400 underline">conditions d'utilisation</a> (contenus illicites, personnes réelles sans consentement, deepfakes…). Tout manquement peut entraîner la suspension du compte sans remboursement.</p>
      <h2>7. Facturation</h2>
      <p>Une facture est émise pour chaque paiement et disponible dans l'espace « Abonnement ».</p>
      <h2>8. Médiation et litiges</h2>
      <p>En cas de litige, le client peut recourir gratuitement au médiateur de la consommation : {legal.mediator}{legal.mediatorUrl && <> ({legal.mediatorUrl})</>}. Plateforme européenne de règlement en ligne des litiges : https://ec.europa.eu/consumers/odr. Droit applicable : droit français.</p>
    </LegalPage>
  );
}
