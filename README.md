# 🎬 AI Video Studio Pro — SaaS de génération vidéo IA (Angola)

Plateforme SaaS complète : les clients s'abonnent en **Kwanza** et génèrent des vidéos IA
(texte, image, produit, présentateur IA, publicité, cinéma). Interface en **portugais (Angola)**,
paiement **Multicaixa Express / virement / référence Multicaixa**, carte internationale en option.

![Accueil](docs/screenshots/01-accueil.png)

## Fonctionnalités

| Domaine | Inclus |
|---|---|
| Espace client | Inscription, confirmation email, tableau de bord, studio, historique, téléchargement, profil, export/suppression des données |
| Modes IA | Text, Image, Product, Human AI (présentateur fictif tient votre produit), Advertising, Cinematic |
| Moteur | Multi-fournisseurs (fal.ai, Replicate, Runway) + bascule automatique, file d'attente, verrous, reprises, délai max, rapatriement des vidéos |
| Crédits | Débit **atomique** avant tout appel payant, remboursement automatique en cas d'échec, journal complet |
| Paiements | Virement / Multicaixa Express (validation admin en 1 clic), ProxyPay (références Multicaixa automatiques), Stripe (option) |
| Abonnements | Starter / Pro / Business prépayés 30 jours, rappels de renouvellement, expiration, annulation, recharges, reçus |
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

Avec `ENABLE_MOCK_PROVIDER=true`, tout fonctionne **sans clé API** (vidéo de démonstration).

## Documentation

- [Installation](docs/INSTALLATION.md)
- [Déploiement en production](docs/DEPLOIEMENT.md)
- [Paiements en Angola](docs/PAIEMENTS-ANGOLA.md)
- [Maintenance & exploitation](docs/MAINTENANCE.md)
- [Plan de lancement commercial en Angola](docs/LANCEMENT-ANGOLA.md)

## Tests

```bash
npm run build && npm start   # serveur
node tests/e2e.mjs           # 30 vérifications de bout en bout
```
