# OCTUPUS CTI

Module **Cyber Threat Intelligence** de la suite OCTUPUS — détection automatisée
de secrets exposés, fuites de données et identifiants compromis à partir de
**sources publiques et légales**. Module frère de
[OCTUPUS VOC](https://octupus-voc.vercel.app) (priorisation des CVE).

## Stack

Next.js 16 · React 19 · TypeScript strict · Tailwind v4 · shadcn/ui · Neon
(Postgres serverless) · Bun. Aucun conteneur, aucune VM — 100 % serverless.

## Démarrage local

```bash
bun install
cp .env.example .env.local   # renseigner GITHUB_TOKEN (et DATABASE_URL si base)
bun run dev                  # http://localhost:3000
```

Le moteur de détection et le dashboard fonctionnent **sans base** : si
`DATABASE_URL` est vide, les findings du dernier scan sont affichés en mémoire.

## Scripts

```bash
bun test          # tests du moteur de détection
bun run typecheck # tsc --noEmit
bun run build     # build de production
bun run lint      # eslint
```

## Architecture

```
app/
  api/scan/        POST — collecte + détection + persistance
  api/findings/    GET  — liste des findings
  dashboard/       UI : scan + table des findings
lib/
  collectors/github.ts   Collecteur GitHub Code Search (API officielle)
  detect/                Moteur : entropy · rules · score · dedup
  db.ts                  Persistance Neon (tolérante sans DATABASE_URL)
db/schema.sql            Schéma Postgres de référence
tests/detect.test.ts     Tests du moteur (bun test)
```

## Sécurité & légalité

- **Aucun secret stocké en clair** : uniquement un masque (`AKIA••••••XY`) et un
  SHA-256 pour la corrélation/dédup.
- Sources **publiques et légales** uniquement (API officielle GitHub). Pas de
  scraping, pas de dark web, pas de ressources authentifiées de tiers.
- Toutes les clés via variables d'environnement — jamais en dur, jamais commitées.

Voir [PROGRESS.md](./PROGRESS.md) pour l'avancement et la feuille de route.
