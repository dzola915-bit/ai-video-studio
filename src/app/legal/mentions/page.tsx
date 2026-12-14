import { LegalPage } from "@/components/LegalPage";
import { legal } from "@/lib/legal";
export const metadata = { title: "Mentions légales" };
export default function Page() {
  return (
    <LegalPage title="Mentions légales">
      <h2>Éditeur du site</h2>
      <p>{legal.name} — {legal.status}<br />SIRET : {legal.siret}<br />Adresse : {legal.address}<br />Contact : {legal.email}<br />{legal.vatFranchise ? "TVA non applicable, art. 293 B du CGI" : `N° TVA : ${legal.vatNumber}`}</p>
      <p>Directeur de la publication : {legal.name}</p>
      <h2>Hébergement</h2>
      <p>{legal.host}</p>
      <h2>Paiements</h2>
      <p>Les paiements par carte sont traités par Stripe Payments Europe Ltd. Aucune donnée de carte bancaire n'est stockée sur ce site.</p>
      <h2>Cookies</h2>
      <p>Ce site utilise uniquement un cookie strictement nécessaire (maintien de la connexion). Aucun cookie publicitaire ou de mesure d'audience n'est déposé ; aucun consentement n'est donc requis.</p>
      <h2>Propriété intellectuelle</h2>
      <p>Les éléments du site (marque, textes, interface) sont protégés. Les vidéos générées appartiennent à leurs auteurs dans les conditions prévues par les CGV.</p>
    </LegalPage>
  );
}
