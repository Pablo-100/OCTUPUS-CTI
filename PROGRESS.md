# OCTUPUS CTI — PROGRESS

Suivi d'avancement (double usage : pilotage + matière pour le rapport de stage).

## Décisions d'architecture (verrouillées)

| Sujet | Décision | Raison |
|---|---|---|
| Backend | **Tout TypeScript** dans Next.js (`lib/`), pas de FastAPI | Miroir de OCTUPUS VOC, un seul repo/langage/déploiement, contrainte « serverless, git push » |
| Détection | **Hybride** : fast path TS (entropie + règles curées) en fonction Vercel ; scan profond Gitleaks/TruffleHog dans un **runner GitHub Actions** (sprint 2) | Binaires impossibles dans une fonction Vercel + interdiction des conteneurs ; le runner GH n'est ni un conteneur qu'on gère ni un serveur always-on |
| Repo | Nouveau repo `octupus-cti`, développé **en local d'abord** dans `OCTUPUS-CTI` | Séparation propre de VOC, déploiement indépendant à venir |
| Auth | better-auth (comme VOC) — **différé** au-delà du MVP vertical | On priorise le slice ingest→detect→store→display |
| Données sensibles | Jamais de secret en clair : masque + SHA-256 uniquement | Mindset RGPD dès le jour 1 |

## Stack

Next.js 16 · React 19 · TS strict · Tailwind v4 · shadcn (base-nova) · Neon (Postgres serverless) · Recharts · Bun. Identité visuelle copiée de VOC (tokens oklch violet, `octo-bg`, branding OCTUPUS).

## Sprint 1 — Fondations + 1 collecteur bout-en-bout ✅ (en local)

- [x] Scaffold Next.js 16 + config (tsconfig, eslint, prettier, postcss)
- [x] Design system copié de VOC (globals.css, ui/, navbar, footer, thème)
- [x] `.env.example` + `.gitignore` corrects dès le 1er commit (aucun secret committé)
- [x] Schéma Neon (`db/schema.sql`) + couche `lib/db.ts` (tolérante sans DATABASE_URL)
- [x] **Moteur de détection** : entropie de Shannon, règles curées (AWS, GitHub, Google, Slack, Stripe, clés privées, JWT…), scoring de confiance, masquage/hachage, déduplication
- [x] **Tests** du moteur (`bun test`) — partie critique pour la crédibilité
- [x] **Collecteur GitHub Code Search** (API officielle, sources publiques)
- [x] API : `POST /api/scan`, `GET /api/findings`
- [x] Landing + Dashboard (formulaire de scan, table des findings masqués, sévérité, confiance)

### Reste à faire pour clôturer le sprint 1
- [x] `bun install` + `bun test` (15/15) + `next build` OK
- [x] **Scan live validé** : PAT GitHub OK, 8 fichiers analysés, 29 findings
      masqués + notés (query `AKIAIOSFODNN7EXAMPLE` → docs/exemples en faible
      confiance : le scoring anti-faux-positifs marche sur données réelles)
- [ ] Créer un **projet Neon dédié CTI** et brancher `DATABASE_URL`
      ⚠️ NE PAS réutiliser la base de VOC : collision de schéma sur `assets`
- [ ] Premier commit + push vers un nouveau repo `octupus-cti`

## Signaux « plateforme pro » — LIVRÉS ✅ (tout en 0-coût)

Ce qui fait passer le projet de « scanner » à « plateforme CTI » :

- [x] **MITRE ATT&CK** : chaque règle cartographiée (T1552.001/.004/.005, T1528, T1539…)
- [x] **TLP** (Traffic Light Protocol) : marquage CLEAR/GREEN/AMBER/RED sur chaque finding
- [x] **Export STIX 2.1** (`/api/stix` GET+POST) : bundle interopérable OpenCTI/MISP,
      indicateurs par **hash SHA-256** (jamais le secret), refs MITRE, marquages TLP
      — validé live : pattern `[artifact:hashes.'SHA-256' = …]`, confidence 0–100
- [x] **Alerting 0-coût** : webhooks Discord/Slack sur findings à forte confiance
- [x] **Triage** : statut new/triaged/false_positive/resolved (API + UI)
- [x] **Périmètre / watchlist** : page + API assets (modèle GitGuardian/SpyCloud)
- [x] **Dashboards Recharts** : KPI + sévérité (donut) + confiance + sources + MITRE
      (palette validée dataviz : status pour la sévérité, teinte unique pour les magnitudes)
- [x] **Rapport imprimable** (`/report`) : synthèse exécutive, export PDF via impression

## Sprint 2 — reste à faire
- [ ] Workflow GitHub Actions `scan-deep.yml` : Gitleaks/TruffleHog sur la file → Neon
- [ ] Collecteur HIBP (corrélation de brèches)
- [ ] Auth better-auth + RBAC + audit log
- [ ] Email (Gmail SMTP gratuit / Resend) en plus des webhooks

## Sprint 3 — Sources + recherche + durcissement
- [ ] Collecteurs GrayHatWarfare + Google dorking
- [ ] Recherche plein-texte (tsvector Neon)
- [ ] Durcissement masquage/accès, gestion des quotas
- [ ] Graphiques Recharts (findings dans le temps / par source / par sévérité)

## Sprint 4 — Telegram + IA + finition + rapport
- [ ] Collecteur canaux Telegram publics
- [ ] Synthèse IA (OpenRouter, comme VOC)
- [ ] Finition UI, doc, déploiement Vercel, matière rapport

## Décisions ouvertes / à valider avec l'encadrant
- Nom d'organisation GitHub du nouveau repo (`Pablo-100` ?)
- Base Neon dédiée CTI vs. branche du projet VOC existant
- Périmètre exact « legal » du dorking Google (à cadrer avant sprint 3)
