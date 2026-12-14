// Informations légales (à renseigner dans .env). Affichées dans les mentions légales, CGV et reçus.
export const legal = {
  name: process.env.LEGAL_NAME || "[Votre nom et prénom]",
  status: process.env.LEGAL_STATUS || "Entrepreneur individuel (micro-entreprise)",
  siret: process.env.LEGAL_SIRET || "[SIRET à compléter]",
  address: process.env.LEGAL_ADDRESS || "[Adresse à compléter]",
  email: process.env.LEGAL_EMAIL || process.env.ADMIN_REPORT_EMAIL || "[email de contact]",
  vatFranchise: (process.env.VAT_FRANCHISE ?? "true") === "true",
  vatNumber: process.env.VAT_NUMBER || "",
  host: process.env.HOST_DETAILS || "OVH SAS, 2 rue Kellermann, 59100 Roubaix, France – www.ovhcloud.com",
  mediator: process.env.MEDIATOR_NAME || "[Médiateur de la consommation à désigner]",
  mediatorUrl: process.env.MEDIATOR_URL || "",
  brand: process.env.BRAND_NAME || "AI Video Studio Pro",
};
export const vatMention = () => (legal.vatFranchise ? "TVA non applicable, art. 293 B du CGI" : `TVA ${legal.vatNumber}`);
