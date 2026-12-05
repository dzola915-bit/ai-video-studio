# Paiements en Angola

Stripe n'accepte pas les entreprises angolaises et peu de clients ont une carte internationale.
La plateforme gère donc 3 méthodes (activées automatiquement selon les variables renseignées).

## 1. Virement / Multicaixa Express — **pour démarrer (recommandé maintenant)**
Aucun contrat nécessaire. Le client choisit un plan → reçoit un **code** (ex. `AVS482913`), l'IBAN et le
numéro Multicaixa Express → paie en indiquant le code dans le descriptif → clique « Já paguei » et
saisit le n° de transaction. Vous recevez un email, vérifiez le compte bancaire, puis cliquez
**✓ Confirmar** dans `/admin` : plan + crédits + reçu sont activés automatiquement.

Variables : `BANK_NAME`, `BANK_ACCOUNT_HOLDER`, `BANK_IBAN`, `MCX_EXPRESS_PHONE`, `ADMIN_REPORT_EMAIL`.

> ⚠️ **Compte de votre sœur** : c'est possible pour tester le marché, mais l'argent d'une activité
> commerciale versé sur un compte personnel d'un tiers pose des problèmes fiscaux (AGT) et bancaires
> (le banque peut bloquer des encaissements répétés). Recommandé : qu'elle s'enregistre comme
> **empresária em nome individual** (Guiché Único da Empresa, rapide et peu coûteux) ou créer une
> société (Lda), puis ouvrir un compte professionnel. Formalisez par écrit votre accord avec elle.

## 2. ProxyPay — références Multicaixa automatiques (étape suivante)
Le client paie au guichet ATM, dans Multicaixa Express ou son homebanking avec **Entidade + Referência** ;
la confirmation arrive par webhook et tout s'active sans intervention.
- Nécessite une entreprise + contrat ProxyPay (proxypay.co.ao) → ils fournissent la clé API et l'Entidade.
- Variables : `PROXYPAY_API_URL` (sandbox puis `https://api.proxypay.co.ao`), `PROXYPAY_API_KEY`, `PROXYPAY_ENTITY_ID`.
- Webhook : `https://votre-domaine/api/webhooks/proxypay`.
- Le worker récupère aussi chaque jour les paiements non notifiés (sécurité si un webhook est perdu).
- ⚠️ L'intégration (`src/lib/proxypay.ts`) suit l'API v2 publique de ProxyPay mais n'a pas pu être
  testée contre leur serveur depuis l'environnement de développement : **faire un paiement test en
  sandbox avant la mise en production** (création de référence, webhook signé, montant).

Alternatives équivalentes si besoin : EMIS GPO direct, AppyPay, Unitel Money.

## 3. Carte internationale — Stripe (option diaspora)
Uniquement si vous avez une entreprise dans un pays supporté par Stripe (Portugal, France…).
Variables : `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `KZ_PER_EUR`.

## Abonnements prépayés
Multicaixa ne permet pas le prélèvement automatique. Fonctionnement :
- 5 jours avant la fin → une nouvelle commande est créée et l'instruction de paiement envoyée par email ;
- paiement reçu → +30 jours (cumulés) + crédits du mois ;
- pas de paiement 2 jours après la fin → retour au plan gratuit (les crédits restants sont conservés) ;
- le client peut annuler le renouvellement à tout moment.

## Facturation légale
Les **reçus** générés par la plateforme sont des justificatifs de paiement. En Angola, les factures
fiscales doivent être émises par un **logiciel certifié par l'AGT** (ex. PRIMAVERA, Sage, Zenith…
ou le portail e-Fatura de l'AGT). Faites valider ce point par un comptable local.
