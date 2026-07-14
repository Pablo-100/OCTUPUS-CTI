"use client"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

export interface FindingView {
  id?: number
  ruleName: string
  ruleId: string
  severity: string
  source: string
  sourceUrl: string
  secretMasked: string
  confidence: number
  entropy: number
  snippet?: string | null
  tlp?: string
  mitre?: { id: string; name: string; url: string }[]
  tags?: string[]
  status?: string
}

const SEV_CLASS: Record<string, string> = {
  critical: "bg-red-500/15 text-red-400 ring-red-500/30",
  high: "bg-orange-500/15 text-orange-400 ring-orange-500/30",
  medium: "bg-amber-500/15 text-amber-400 ring-amber-500/30",
  low: "bg-sky-500/15 text-sky-400 ring-sky-500/30",
  info: "bg-slate-500/15 text-slate-400 ring-slate-500/30",
}

const TLP_CLASS: Record<string, string> = {
  CLEAR: "bg-slate-400/15 text-slate-300 ring-slate-400/30",
  GREEN: "bg-emerald-500/15 text-emerald-400 ring-emerald-500/30",
  AMBER: "bg-amber-500/15 text-amber-400 ring-amber-500/30",
  RED: "bg-red-500/15 text-red-400 ring-red-500/30",
}

const STATUSES = ["new", "triaged", "false_positive", "resolved"]

function Chip({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1",
        className
      )}
    >
      {children}
    </span>
  )
}

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  const color = value >= 0.8 ? "bg-red-400" : value >= 0.5 ? "bg-amber-400" : "bg-sky-400"
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10">
        <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-xs tabular-nums text-muted-foreground">{pct}%</span>
    </div>
  )
}

export function FindingsTable({
  findings,
  onStatusChange,
}: {
  findings: FindingView[]
  onStatusChange?: (id: number, status: string) => void
}) {
  if (findings.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-white/[0.02] p-10 text-center text-sm text-muted-foreground">
        Aucun finding pour l'instant. Lancez un scan ci-dessus.
      </div>
    )
  }
  const showTriage = Boolean(onStatusChange)
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Sévérité</TableHead>
            <TableHead>Type · MITRE</TableHead>
            <TableHead>Secret (masqué)</TableHead>
            <TableHead>Confiance</TableHead>
            <TableHead>Source</TableHead>
            {showTriage && <TableHead>Triage</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {findings.map((f, i) => (
            <TableRow key={f.id ?? `${f.ruleId}-${i}`}>
              <TableCell className="space-y-1 align-top">
                <Chip className={SEV_CLASS[f.severity] ?? SEV_CLASS.info}>{f.severity}</Chip>
                {f.tlp && (
                  <div>
                    <Chip className={TLP_CLASS[f.tlp] ?? TLP_CLASS.AMBER}>TLP:{f.tlp}</Chip>
                  </div>
                )}
              </TableCell>
              <TableCell className="align-top">
                <div className="font-medium">{f.ruleName}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(f.mitre ?? []).map((m) => (
                    <a
                      key={m.id}
                      href={m.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={m.name}
                      className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] text-primary ring-1 ring-primary/20 hover:bg-primary/20"
                    >
                      {m.id}
                    </a>
                  ))}
                </div>
              </TableCell>
              <TableCell className="align-top font-mono text-xs">{f.secretMasked}</TableCell>
              <TableCell className="align-top">
                <ConfidenceBar value={f.confidence} />
              </TableCell>
              <TableCell className="align-top">
                <a
                  href={f.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  {f.source} ↗
                </a>
              </TableCell>
              {showTriage && (
                <TableCell className="align-top">
                  {f.id != null ? (
                    <select
                      value={f.status ?? "new"}
                      onChange={(e) => onStatusChange!(f.id!, e.target.value)}
                      className="rounded-md border border-border bg-background px-2 py-1 text-xs"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
