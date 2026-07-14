/**
 * Alerting zéro-coût via webhooks Discord/Slack (aucune clé payante).
 * Déclenché après un scan pour les findings à forte confiance.
 * Ne transmet JAMAIS le secret en clair — uniquement le masque.
 */
import type { Finding } from "@/lib/types"

const SEVERITY_EMOJI: Record<string, string> = {
  critical: "🔴",
  high: "🟠",
  medium: "🟡",
  low: "🔵",
  info: "⚪",
}

export interface AlertOptions {
  /** Confiance minimale pour alerter (défaut 0.7). */
  minConfidence?: number
}

/** Sélectionne les findings dignes d'alerte. */
export function alertable(findings: Finding[], minConfidence = 0.7): Finding[] {
  return findings.filter(
    (f) =>
      f.confidence >= minConfidence &&
      (f.severity === "critical" || f.severity === "high")
  )
}

function buildText(findings: Finding[]): string {
  const lines = findings
    .slice(0, 10)
    .map(
      (f) =>
        `${SEVERITY_EMOJI[f.severity] ?? "•"} *${f.ruleName}* \`${f.secretMasked}\` ` +
        `(conf. ${Math.round(f.confidence * 100)}%) — ${f.sourceUrl}`
    )
  const extra = findings.length > 10 ? `\n…+${findings.length - 10} autres` : ""
  return `🐙 *OCTUPUS CTI* — ${findings.length} finding(s) à forte confiance :\n${lines.join("\n")}${extra}`
}

async function post(url: string, payload: unknown): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
    return res.ok
  } catch {
    return false
  }
}

/**
 * Envoie une alerte vers les webhooks configurés (Discord et/ou Slack).
 * @returns liste des canaux notifiés.
 */
export async function sendAlerts(
  findings: Finding[],
  opts: AlertOptions = {}
): Promise<string[]> {
  const picked = alertable(findings, opts.minConfidence ?? 0.7)
  if (picked.length === 0) return []

  const text = buildText(picked)
  const notified: string[] = []

  const discord = process.env.DISCORD_WEBHOOK_URL
  if (discord && (await post(discord, { content: text }))) notified.push("discord")

  const slack = process.env.SLACK_WEBHOOK_URL
  if (slack && (await post(slack, { text }))) notified.push("slack")

  return notified
}
