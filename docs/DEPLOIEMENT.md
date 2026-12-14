# Déploiement en production

## Option recommandée : 1 serveur VPS + Docker (≈ 10–25 €/mois)

**Pourquoi** : simple, peu coûteux, tout sur une machine (base, app, worker, HTTPS).
Choix du serveur : OVH, Scaleway (France) ou Hetzner (Allemagne). 2 vCPU / 4 Go RAM / 80 Go suffisent pour démarrer.

### Étapes
1. Acheter un nom de domaine (ex. `.fr` ou `.com`) et pointer un enregistrement **A** vers l'IP du serveur.
2. Sur le serveur (Ubuntu 24.04) :
   ```bash
   curl -fsSL https://get.docker.com | sh
   git clone <votre-dépôt> /opt/avs && cd /opt/avs
   cp .env.example .env && nano .env
   ```
   Renseigner : `APP_URL=https://votre-domaine`, `DOMAIN=votre-domaine`, `POSTGRES_PASSWORD`, `AUTH_SECRET`,
   `CRON_SECRET`, `ENABLE_MOCK_PROVIDER=false`, au moins une clé vidéo (`FAL_KEY` recommandé), `RESEND_API_KEY`,
   Stripe et/ou coordonnées bancaires.
3. Lancer : `docker compose up -d --build`
   - les migrations s'appliquent automatiquement au démarrage ;
   - Caddy obtient le certificat HTTPS tout seul.
4. Créer l'admin : `docker compose exec app npx tsx prisma/seed.ts`
5. Sauvegardes : `crontab -e` → `0 3 * * * /opt/avs/scripts/backup.sh`
   (copier aussi régulièrement le dossier `backups/` hors du serveur).

### Mise à jour
```bash
cd /opt/avs && git pull && docker compose up -d --build
```

## Avant d'ouvrir aux clients (France)
1. **Statut** : micro-entreprise sur autoentrepreneur.urssaf.fr (gratuit) → numéro SIRET.
2. **Compte bancaire dédié** : un compte Revolut (ou autre) à votre nom avec IBAN européen convient.
3. **Médiateur de la consommation** : obligatoire pour vendre à des particuliers (ex. CM2C, Medicys ; ≈ 50–150 €/an).
4. Compléter dans `.env` : `LEGAL_NAME`, `LEGAL_SIRET`, `LEGAL_ADDRESS`, `LEGAL_EMAIL`, `MEDIATOR_NAME`, `MEDIATOR_URL`
   (affichés automatiquement dans les mentions légales, CGV et reçus), et `BANK_IBAN` (votre IBAN Revolut) pour les virements.

## Stripe : abonnements automatiques (en 1 commande)
1. Créer un compte sur stripe.com, renseigner le SIRET et **l'IBAN Revolut** comme compte de versement.
2. Copier la clé secrète (`sk_live_…`) **directement dans `.env`** sur le serveur (`STRIPE_SECRET_KEY`) — jamais par message.
3. Lancer :
   ```bash
   docker compose exec app npm run stripe:setup
   ```
   Le script crée les 3 plans (19 €, 49 €, 149 €/mois), l'espace client (changer de plan, carte, factures, résiliation
   en fin de période) et le webhook, puis affiche les lignes `STRIPE_PRICE_*`, `STRIPE_PORTAL_CONFIG` et
   `STRIPE_WEBHOOK_SECRET` à coller dans `.env`. Relançable sans créer de doublons de plans.
4. `docker compose up -d` pour recharger la configuration.

Événements traités : `checkout.session.completed`, `customer.subscription.created/updated/deleted`,
`invoice.paid` (crédits mensuels à chaque renouvellement), `invoice.payment_failed` (email + statut impayé).
Si vous changez un prix dans `src/lib/plans.ts`, relancez `npm run stripe:setup` (un nouveau prix est créé).

## Plusieurs serveurs (plus tard)
- Remplacer le stockage local (`src/lib/storage.ts`) par S3 / Cloudflare R2.
- Remplacer le limiteur en mémoire (`src/lib/ratelimit.ts`) par Redis.
- Un seul worker suffit pour des milliers de générations/jour ; plusieurs workers sont sûrs (verrou par génération).
