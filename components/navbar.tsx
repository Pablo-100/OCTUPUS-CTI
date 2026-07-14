"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/perimeter", label: "Périmètre" },
  { href: "/report", label: "Rapport" },
]

export function Navbar() {
  const pathname = usePathname()
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const [now, setNow] = useState("")
  useEffect(() => {
    const upd = () => setNow(new Date().toLocaleTimeString("fr-FR"))
    upd()
    const id = setInterval(upd, 1000)
    return () => clearInterval(id)
  }, [])

  function toggleTheme() {
    setTheme(theme === "dark" ? "light" : "dark")
  }

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/logo.png"
            alt="OCTUPUS CTI"
            width={34}
            height={34}
            className="drop-shadow-[0_2px_10px_rgba(139,92,246,0.7)]"
          />
          <span className="flex flex-col leading-none">
            <span className="text-sm font-extrabold tracking-tight sm:text-base">
              <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
                OCTUPUS
              </span>{" "}
              <span className="bg-gradient-to-r from-cyan-400 to-emerald-400 bg-clip-text text-transparent">
                CTI
              </span>
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              By OCTUPUS
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-1">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "relative rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
                pathname === l.href && "text-foreground"
              )}
            >
              {pathname === l.href && (
                <span className="absolute inset-0 -z-10 rounded-full bg-primary/15 ring-1 ring-primary/40" />
              )}
              {l.label}
            </Link>
          ))}
          <span
            className="mx-2 hidden items-center gap-1.5 rounded-full border border-border bg-white/5 px-3 py-1 font-mono text-sm tabular-nums text-foreground sm:inline-flex"
            title="Heure locale"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            {mounted ? now : "--:--:--"}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Basculer le thème"
            onClick={toggleTheme}
          >
            {mounted && theme === "dark" ? "☀️" : "🌙"}
          </Button>
        </div>
      </div>
    </nav>
  )
}
