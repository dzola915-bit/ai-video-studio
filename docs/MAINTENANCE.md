# Maintenance & exploitation

## Routine quotidienne (5 minutes)
1. `/admin#payments` → confirmer les paiements reçus sur le compte.
2. Vérifier « Taxa de sucesso » (> 90 %) et « Erros técnicos ».
3. Lire le rapport quotidien reçu par email (06:00, heure de Luanda).

## Tâches automatiques (worker)
| Quand | Action |
|---|---|
| toutes les 5 s | envoi/suivi des générations, bascule de fournisseur, remboursements, emails « vidéo prête » |
| chaque jour 06:00 | rappels de renouvellement, expiration des plans et commandes, alertes crédits faibles, suppression des images inutilisées > 30 j, récupération ProxyPay, rapport admin |

Sans le service `worker`, les générations avancent quand même quand le client consulte sa page
(sécurité), mais **le worker doit tourner en production**.

## Commandes utiles
```bash
docker compose logs -f app worker          # journaux
docker compose restart worker              # relancer le worker
docker compose exec db psql -U avs avs     # base de données
./scripts/backup.sh                        # sauvegarde manuelle
```
Restaurer : `gunzip -c backups/DATE/db.sql.gz | docker compose exec -T db psql -U avs avs`

## Changer de fournisseur vidéo
Modifier `VIDEO_PROVIDER_PRIORITY` dans `.env` puis `docker compose up -d`. Ajouter un fournisseur :
créer `src/lib/providers/<nom>.ts` qui implémente l'interface `VideoProvider` (submit / status /
estimateCostUsd) et l'ajouter dans `src/lib/providers/index.ts`.
Les noms de modèles (`FAL_T2V_MODEL`, `REPLICATE_MODEL`, `RUNWAY_MODEL`) se changent dans `.env`.

## Surveiller la marge
Le tableau admin affiche coût API (USD), revenus (Kz) et marge. Si la marge passe sous 40 % :
augmenter le coût en crédits des modes chers (`src/lib/plans.ts`) ou placer un fournisseur moins cher en premier.

## Fraude & abus
- Suspendre un compte : `/admin#users` → Suspender (déconnexion immédiate).
- Rembourser une vidéo ratée : `/admin#generations` → Reembolsar.
- Mots interdits : `src/lib/moderation.ts`.

## Sécurité
- Ne jamais commiter `.env`. Faire tourner les clés (API, `AUTH_SECRET`) en cas de doute — changer
  `AUTH_SECRET` déconnecte tout le monde.
- Mettre à jour régulièrement : `npm outdated`, puis tester (`node tests/e2e.mjs`) avant de déployer.
