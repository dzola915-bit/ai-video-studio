# Installation

## Prérequis
- Node.js 20+ (testé avec 22)
- PostgreSQL 16 (ou Docker)
- ffmpeg n'est **pas** nécessaire

## Étapes
1. `npm install`
2. `cp .env.example .env` et remplir au minimum :
   - `AUTH_SECRET` → `openssl rand -base64 48`
   - `CRON_SECRET` → `openssl rand -hex 24`
   - `DATABASE_URL`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (≥ 10 caractères)
   - Paiement par carte : `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
   - Virement : `BANK_NAME`, `BANK_ACCOUNT_HOLDER`, `BANK_IBAN`, `BANK_BIC`
3. Base de données : `docker compose -f docker-compose.dev.yml up -d` puis `npx prisma migrate deploy`
4. Compte admin : `npm run db:seed`
5. `npm run dev` + `npm run worker`
6. Se connecter avec le compte admin → `/admin`

## Variables d'environnement importantes

| Variable | Rôle |
|---|---|
| `VIDEO_PROVIDER_PRIORITY` | Ordre des fournisseurs (ex. `fal,replicate,runway`). Le premier configuré qui supporte la demande est utilisé ; en cas d'échec → suivant |
| `ENABLE_MOCK_PROVIDER` | `true` = fournisseur démo gratuit. **Mettre `false` en production** |
| `FAL_KEY`, `REPLICATE_API_TOKEN`, `RUNWAY_API_KEY` | Clés API vidéo (jamais exposées au navigateur) |
| `*_COST_PER_SECOND_USD` | Coût estimé par seconde, utilisé pour le suivi des dépenses et de la marge |
| `RESEND_API_KEY`, `EMAIL_FROM` | Envoi des emails (sinon affichés dans la console) |
| `ADMIN_REPORT_EMAIL` | Reçoit le rapport quotidien et les alertes de nouvelles commandes |
| `EUR_PER_USD` | Taux de change pour calculer la marge (les API sont facturées en dollars) |

## Changer les prix
Fichier `src/lib/plans.ts` : prix en euros, crédits mensuels, coût en crédits de chaque mode.
