/**
 * Collecteur GitHub Code Search.
 *
 * Légalité : n'interroge que du code PUBLIC via l'API officielle GitHub
 * (usage prévu et autorisé). Aucun scraping, aucune ressource authentifiée
 * d'un tiers.
 *
 * Auth : l'endpoint /search/code EXIGE un token. Fournir GITHUB_TOKEN
 * (PAT en lecture seule) — sinon on lève une erreur explicite.
 *
 * Scaling : Code Search est limité (~30 req/min authentifié). On reste sur une
 * page par scan en MVP et on ne récupère le contenu brut que des N premiers
 * résultats pour ménager le quota.
 */
import type { RawItem } from "@/lib/types"

const API = "https://api.github.com"

interface CodeSearchItem {
  name: string
  path: string
  html_url: string
  url: string
  repository: { full_name: string; html_url: string }
  text_matches?: { fragment: string }[]
}

function headers(token: string, accept = "application/vnd.github.text-match+json") {
  return {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "octupus-cti",
  }
}

/** Récupère le contenu brut d'un fichier (borné en taille). */
async function fetchRaw(apiUrl: string, token: string, maxBytes = 60_000): Promise<string> {
  const res = await fetch(apiUrl, { headers: headers(token, "application/vnd.github.raw") })
  if (!res.ok) return ""
  const text = await res.text()
  return text.slice(0, maxBytes)
}

export interface GitHubScanOptions {
  /** Nombre de résultats de recherche (max 30 côté API). */
  perPage?: number
  /** Nombre de fichiers dont on télécharge le contenu brut complet. */
  fetchRawCount?: number
  token?: string
}

/**
 * Exécute une recherche de code et renvoie des `RawItem` prêts pour la détection.
 * @param query requête GitHub Code Search, ex. `"AKIA" in:file`.
 */
export async function collectGitHub(
  query: string,
  opts: GitHubScanOptions = {}
): Promise<RawItem[]> {
  const token = opts.token ?? process.env.GITHUB_TOKEN ?? ""
  if (!token) {
    throw new Error(
      "GITHUB_TOKEN manquant : l'API GitHub Code Search exige une authentification."
    )
  }
  const perPage = Math.min(opts.perPage ?? 20, 30)
  const fetchRawCount = opts.fetchRawCount ?? 5

  const u = new URL(`${API}/search/code`)
  u.searchParams.set("q", query)
  u.searchParams.set("per_page", String(perPage))

  const res = await fetch(u, { headers: headers(token) })
  if (!res.ok) {
    const body = await res.text().catch(() => "")
    throw new Error(`GitHub Code Search ${res.status}: ${body.slice(0, 200)}`)
  }
  const data = (await res.json()) as { items?: CodeSearchItem[] }
  const items = data.items ?? []

  const out: RawItem[] = []
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    // Contenu : fragments de la recherche, + contenu brut pour les premiers.
    const fragments = (it.text_matches ?? []).map((t) => t.fragment).join("\n")
    let content = fragments
    if (i < fetchRawCount) {
      const raw = await fetchRaw(it.url, token).catch(() => "")
      if (raw) content = raw
    }
    if (!content) continue
    out.push({
      source: "github",
      sourceUrl: it.html_url,
      content,
      meta: { repo: it.repository.full_name, path: it.path },
    })
  }
  return out
}
