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

## Webhooks à configurer
| Service | URL |
|---|---|
| Stripe | `https://votre-domaine/api/webhooks/stripe` – événement `checkout.session.completed` |

## Plusieurs serveurs (plus tard)
- Remplacer le stockage local (`src/lib/storage.ts`) par S3 / Cloudflare R2.
- Remplacer le limiteur en mémoire (`src/lib/ratelimit.ts`) par Redis.
- Un seul worker suffit pour des milliers de générations/jour ; plusieurs workers sont sûrs (verrou par génération).
