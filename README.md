# 🎬 AI Video Studio Pro — SaaS de génération vidéo IA

Plateforme SaaS complète, en français : abonnements en euros et génération de vidéos IA
(texte, image, produit, présentateur IA, publicité, cinéma). Paiement par **carte (Stripe)** ou **virement**.

![Accueil](docs/screenshots/01-accueil.png)

## Fonctionnalités

| Domaine | Inclus |
|---|---|
| Espace client | Inscription, confirmation email, tableau de bord, studio, historique, téléchargement, profil, export/suppression des données |
| Modes IA | Text, Image, Product, Human AI (présentateur fictif tient votre produit), Advertising, Cinematic |
| Moteur | Multi-fournisseurs (fal.ai, Replicate, Runway) + bascule automatique, file d'attente, verrous, reprises, délai max, rapatriement des vidéos |
| Crédits | Débit **atomique** avant tout appel payant, remboursement automatique en cas d'échec, journal complet |
| Paiements | Carte bancaire (Stripe), virement sur votre IBAN (Revolut accepté, validation admin en 1 clic) |
| Abonnements | Starter / Pro / Business **à prélèvement automatique** (Stripe), espace client (changer de plan, carte, factures, résilier), relances d'impayés ; ou prépayé 30 jours par virement |
| Croissance | Import par lien produit (Etsy, Shopify…), 1 à 3 variantes par clic, modèles prêts à l'emploi (bijoux, mode, cosmétique, déco, food, tech, promo), filigrane sur l'essai gratuit, parrainage (+50 crédits chacun), emails d'accompagnement J+1 / J+4 (offre −30 % avec consentement) |
| Légal France | Mentions légales, CGV, renonciation au droit de rétractation (L221-28), « TVA non applicable, art. 293 B du CGI », médiateur, RGPD/CNIL |
| Admin | Revenus, MRR, coûts API & marge, utilisateurs, crédits, suspension, paiements à valider, générations, remboursements, erreurs |
| Automatisation | Emails : confirmation, vidéo prête, échec, crédits faibles, paiement, renouvellement, expiration, rapport quotidien admin |
| Sécurité | Clés API côté serveur, sessions JWT httpOnly révocables, bcrypt, limitation de débit, contrôle d'origine (CSRF), vérification binaire des images, modération, consentement, en-têtes de sécurité |

## Démarrage rapide (développement)

```bash
npm install
cp .env.example .env               # puis compléter
docker compose -f docker-compose.dev.yml up -d   # PostgreSQL local
npx prisma migrate deploy && npm run db:seed
npm run dev                         # http://localhost:3000
npm run worker                      # dans un 2e terminal
```

Avec `ENABLE_MOCK_PROVIDER=true`, tout fonctionne **sans clé API** : la photo envoyée est animée (zoom lent + légende « SIMULATION », via ffmpeg). Ce n'est pas de l'IA. Voir `docs/simulation-A-a-Z.mp4`.

## Documentation

- [Installation](docs/INSTALLATION.md)
- [Déploiement en production](docs/DEPLOIEMENT.md)
- [Maintenance & exploitation](docs/MAINTENANCE.md)
- [Étude de marché](docs/RECHERCHE-MARCHE.md)

## Tests

```bash
npm run build && npm start   # serveur
node tests/e2e.mjs           # 51 vérifications de bout en bout (Stripe : définir STRIPE_WEBHOOK_SECRET et STRIPE_PRICE_* factices)
```
