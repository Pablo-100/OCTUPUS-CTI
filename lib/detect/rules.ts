/**
 * Jeu de règles curées, à fort signal, pour les secrets les plus courants.
 *
 * NB produit : on ne réécrit PAS un moteur type Gitleaks/TruffleHog complet.
 * Ce fichier couvre le "fast path" (temps réel, dans une fonction Vercel).
 * Le scan approfondi (Gitleaks/TruffleHog en binaire) tournera dans un runner
 * GitHub Actions au sprint 2. Voir PROGRESS.md.
 *
 * NB sécurité : les regex sont ancrées sur les préfixes officiels des
 * fournisseurs quand ils existent (AKIA, ghp_, AIza, xox…) pour minimiser les
 * faux positifs. Les motifs génériques exigent une entropie minimale.
 *
 * Chaque règle est cartographiée sur MITRE ATT&CK (crédibilité "plateforme").
 */
import type { DetectionRule, MitreTechnique } from "@/lib/types"

/** Techniques ATT&CK réutilisées. */
const M: Record<string, MitreTechnique> = {
  credsInFiles: {
    id: "T1552.001",
    name: "Unsecured Credentials: Credentials In Files",
    url: "https://attack.mitre.org/techniques/T1552/001/",
  },
  privateKeys: {
    id: "T1552.004",
    name: "Unsecured Credentials: Private Keys",
    url: "https://attack.mitre.org/techniques/T1552/004/",
  },
  cloudCreds: {
    id: "T1552.005",
    name: "Unsecured Credentials: Cloud Instance Metadata / Keys",
    url: "https://attack.mitre.org/techniques/T1552/005/",
  },
  appAccessToken: {
    id: "T1528",
    name: "Steal Application Access Token",
    url: "https://attack.mitre.org/techniques/T1528/",
  },
  webSession: {
    id: "T1539",
    name: "Steal Web Session Cookie",
    url: "https://attack.mitre.org/techniques/T1539/",
  },
}

export const RULES: DetectionRule[] = [
  {
    id: "aws-access-key-id",
    name: "AWS Access Key ID",
    description: "Identifiant de clé d'accès AWS (AKIA/ASIA…).",
    severity: "high",
    regex: /\b((?:AKIA|ASIA|AGPA|AIDA|AROA|ANPA)[A-Z0-9]{16})\b/,
    mitre: [M.cloudCreds, M.credsInFiles],
    tags: ["cloud", "aws"],
  },
  {
    id: "aws-secret-access-key",
    name: "AWS Secret Access Key",
    description: "Clé secrète AWS (40 caractères base64) associée à une clé d'accès.",
    severity: "critical",
    regex: /\baws_secret_access_key\s*[=:]\s*['"]?([A-Za-z0-9/+=]{40})['"]?/i,
    minEntropy: 4,
    mitre: [M.cloudCreds, M.credsInFiles],
    tags: ["cloud", "aws"],
  },
  {
    id: "github-pat",
    name: "GitHub Token",
    description: "Personal Access Token / token GitHub (ghp_, gho_, ghu_, ghs_, ghr_).",
    severity: "critical",
    regex: /\b((?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36})\b/,
    mitre: [M.appAccessToken, M.credsInFiles],
    tags: ["vcs", "github"],
  },
  {
    id: "github-fine-grained-pat",
    name: "GitHub Fine-grained PAT",
    description: "Personal Access Token GitHub à granularité fine (github_pat_…).",
    severity: "critical",
    regex: /\b(github_pat_[A-Za-z0-9_]{82})\b/,
    mitre: [M.appAccessToken, M.credsInFiles],
    tags: ["vcs", "github"],
  },
  {
    id: "google-api-key",
    name: "Google API Key",
    description: "Clé d'API Google / Firebase (AIza…).",
    severity: "high",
    regex: /\b(AIza[0-9A-Za-z_-]{35})\b/,
    mitre: [M.credsInFiles],
    tags: ["cloud", "google"],
  },
  {
    id: "slack-token",
    name: "Slack Token",
    description: "Token Slack (xoxb/xoxp/xoxa/xoxr…).",
    severity: "high",
    regex: /\b(xox[baprs]-[0-9A-Za-z-]{10,48})\b/,
    mitre: [M.appAccessToken],
    tags: ["saas", "slack"],
  },
  {
    id: "slack-webhook",
    name: "Slack Webhook URL",
    description: "URL de webhook entrant Slack.",
    severity: "medium",
    regex: /(https:\/\/hooks\.slack\.com\/services\/T[A-Za-z0-9_]+\/B[A-Za-z0-9_]+\/[A-Za-z0-9_]+)/,
    mitre: [M.appAccessToken],
    tags: ["saas", "slack", "webhook"],
  },
  {
    id: "stripe-secret-key",
    name: "Stripe Secret Key",
    description: "Clé secrète Stripe en production (sk_live_…).",
    severity: "critical",
    regex: /\b(sk_live_[0-9a-zA-Z]{24,})\b/,
    mitre: [M.appAccessToken, M.credsInFiles],
    tags: ["payment", "stripe"],
  },
  {
    id: "private-key-block",
    name: "Private Key",
    description: "Bloc de clé privée PEM (RSA/EC/OPENSSH/PGP).",
    severity: "critical",
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |PGP |DSA )?PRIVATE KEY-----/,
    mitre: [M.privateKeys],
    tags: ["crypto", "key"],
  },
  {
    id: "jwt",
    name: "JSON Web Token",
    description: "JWT (header.payload.signature) — peut porter des identifiants.",
    severity: "medium",
    regex: /\b(eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/,
    mitre: [M.webSession, M.appAccessToken],
    tags: ["session", "jwt"],
  },
  {
    id: "npm-token",
    name: "npm Access Token",
    description: "Token d'accès npm (npm_…).",
    severity: "high",
    regex: /\b(npm_[A-Za-z0-9]{36})\b/,
    mitre: [M.appAccessToken, M.credsInFiles],
    tags: ["registry", "npm"],
  },
  {
    id: "generic-api-key",
    name: "Generic API Key/Secret",
    description:
      "Affectation générique (api_key, secret, token…) d'une valeur à forte entropie.",
    severity: "medium",
    regex:
      /(?:api[_-]?key|secret|token|passwd|password|access[_-]?token)\s*[=:]\s*['"]([A-Za-z0-9_\-+/=.]{16,64})['"]/i,
    minEntropy: 3.5,
    mitre: [M.credsInFiles],
    tags: ["generic"],
  },
]
