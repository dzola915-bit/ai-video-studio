import { LegalPage } from "@/components/LegalPage";
export const metadata = { title: "Conditions d'utilisation" };
export default function Page() {
  return (
    <LegalPage title="Conditions d'utilisation">
      <h2>1. Service</h2>
      <p>La plateforme permet de générer des vidéos par intelligence artificielle au moyen de crédits. Les résultats dépendent des modèles d'IA et peuvent varier.</p>
      <h2>2. Crédits et paiements</h2>
      <ul><li>Les plans sont prépayés par périodes de 30 jours ; les crédits sont ajoutés à la confirmation du paiement.</li><li>Une génération n'est lancée que si le solde est suffisant ; en cas d'échec technique, les crédits sont remboursés automatiquement.</li><li>Vous pouvez annuler le renouvellement à tout moment ; le plan reste actif jusqu'à la fin de la période payée.</li></ul>
      <h2>3. Personnes générées par IA et consentement</h2>
      <ul>
        <li>Les présentateurs du mode « Human AI » sont des <b>personnes fictives</b>. Il est interdit de les présenter comme des personnes réelles pour tromper le public.</li>
        <li>Il est <b>interdit</b> d'envoyer la photo d'une personne sans son consentement écrit, de créer des vidéos de personnalités publiques ou de personnes réelles identifiables, des contenus sexuels, impliquant des mineurs, violents, diffamatoires ou destinés à la fraude ou à la désinformation.</li>
        <li>En envoyant une image, vous déclarez détenir les droits d'utilisation et, le cas échéant, le consentement des personnes visibles.</li>
        <li>Conformément au règlement européen sur l'IA, indiquez « Vidéo générée par IA » lors de la publication.</li>
      </ul>
      <h2>4. Suspension</h2>
      <p>Les comptes qui enfreignent ces règles ou tentent de frauder peuvent être suspendus sans remboursement.</p>
      <h2>5. Droit applicable</h2>
      <p>Les présentes conditions sont soumises au droit français.</p>
    </LegalPage>
  );
}
