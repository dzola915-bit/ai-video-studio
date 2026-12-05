import { LegalPage } from "@/components/LegalPage";
export const metadata = { title: "Politique de confidentialité" };
export default function Page() {
  return (
    <LegalPage title="Politique de confidentialité">
      <p>Vos données personnelles sont traitées conformément au <b>Règlement général sur la protection des données (RGPD)</b> et à la loi Informatique et Libertés.</p>
      <h2>Données collectées</h2>
      <ul><li>Compte : nom, email, téléphone (facultatif), mot de passe chiffré (bcrypt).</li><li>Contenus : images envoyées, descriptions, vidéos générées.</li><li>Paiements : commandes, montants. Aucune donnée de carte n'est stockée (gérée par Stripe).</li><li>Techniques : journaux d'erreurs et de sécurité.</li></ul>
      <h2>Finalités et bases légales</h2>
      <ul><li>Fournir le service et gérer votre compte (exécution du contrat).</li><li>Prévenir la fraude et les abus (intérêt légitime).</li><li>Emails commerciaux uniquement avec votre consentement.</li></ul>
      <h2>Sous-traitants</h2>
      <p>Pour générer les vidéos, vos descriptions et images sont transmises de façon sécurisée à des fournisseurs d'IA (fal.ai, Replicate, Runway), qui agissent uniquement pour exécuter la demande. Vos images ne sont <b>jamais publiques</b> et <b>jamais utilisées pour entraîner des modèles</b> par nous. Certains fournisseurs sont situés hors UE (encadrement par clauses contractuelles types).</p>
      <h2>Durées de conservation</h2>
      <ul><li>Images non utilisées : supprimées automatiquement après 30 jours.</li><li>Vidéos : jusqu'à leur suppression ou celle du compte.</li><li>Données de facturation : 10 ans (obligation comptable).</li></ul>
      <h2>Vos droits</h2>
      <p>Accès, rectification, portabilité (export JSON dans votre profil), effacement (suppression du compte dans votre profil), opposition. Vous pouvez introduire une réclamation auprès de la <b>CNIL</b> (cnil.fr).</p>
    </LegalPage>
  );
}
