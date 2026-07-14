import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const FEATURES = [
  {
    title: "Secrets exposés",
    body: "Détection de clés API, tokens et clés privées publiées par erreur dans du code public (AWS, GitHub, Google, Stripe…).",
    icon: "🔑",
  },
  {
    title: "Scoring de confiance",
    body: "Chaque finding est noté [0–1] en combinant spécificité de règle, entropie de Shannon et détection des faux positifs.",
    icon: "🎯",
  },
  {
    title: "MITRE ATT&CK + TLP",
    body: "Chaque secret est cartographié sur une technique ATT&CK (T1552…) et marqué TLP — le langage des équipes CTI pro.",
    icon: "🧭",
  },
  {
    title: "Export STIX 2.1",
    body: "Interopérabilité directe avec OpenCTI, MISP et ThreatConnect via un bundle STIX standard (indicateurs par hash).",
    icon: "🔗",
  },
  {
    title: "Données sensibles protégées",
    body: "Aucun secret n'est stocké en clair : seulement un masque affichable et un hash SHA-256 pour la corrélation.",
    icon: "🛡️",
  },
  {
    title: "Alerting temps réel",
    body: "Notification Discord/Slack (zéro coût) dès qu'un secret à forte confiance est détecté. Périmètre d'actifs surveillé.",
    icon: "🚨",
  },
]

const STANDARDS = ["STIX 2.1", "TAXII-ready", "MITRE ATT&CK", "TLP", "SHA-256", "Shannon entropy"]

export default function Home() {
  return (
    <main className="app-main mx-auto max-w-6xl px-4">
      {/* Hero */}
      <section className="relative mt-16 overflow-hidden rounded-3xl glass p-8 sm:p-14">
        <p className="eyebrow">OCTUPUS · Threat Intelligence</p>
        <h1 className="mt-3 max-w-3xl font-heading text-4xl leading-tight font-extrabold sm:text-5xl">
          Détectez les <span className="neon-text">fuites de secrets</span> avant
          les attaquants.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          OCTUPUS CTI collecte des sources publiques, détecte les identifiants et
          clés exposés, les note par confiance et sévérité, puis vous alerte —
          sans jamais stocker le moindre secret en clair.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/dashboard"
            className="rounded-full bg-gradient-to-r from-violet-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
          >
            Ouvrir le dashboard
          </Link>
          <a
            href="#modules"
            className="rounded-full border border-border bg-white/5 px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/50"
          >
            Voir les modules
          </a>
        </div>
        <div className="mt-8 flex flex-wrap gap-2">
          {STANDARDS.map((s) => (
            <span
              key={s}
              className="rounded-full border border-border bg-white/5 px-3 py-1 font-mono text-xs text-muted-foreground"
            >
              {s}
            </span>
          ))}
        </div>
      </section>

      {/* Modules */}
      <section id="modules" className="mt-16">
        <h2 className="font-heading text-2xl font-bold">Ce que fait le module</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <Card key={f.title} className="accent-top glow-hover">
              <CardHeader>
                <div className="text-2xl">{f.icon}</div>
                <CardTitle className="mt-2">{f.title}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {f.body}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Bandeau suite OCTUPUS */}
      <section className="my-16 rounded-2xl border border-border bg-white/[0.02] p-6 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">Suite OCTUPUS</span> — CTI
        est le module de threat intelligence, complémentaire de{" "}
        <a
          href="https://octupus-voc.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          OCTUPUS VOC
        </a>{" "}
        (priorisation des vulnérabilités CVE · CVSS · EPSS · CISA KEV).
      </section>
    </main>
  )
}
