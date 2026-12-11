'use client'

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Eye, Loader2 } from 'lucide-react'
import { parseSeSomVis, seSomVisRaw, stoppSeSom } from '@/lib/se-som'

const ingenAbonnement = () => () => {}

export function SeSomBanner() {
    // The cookie only changes on a full page load, so there is nothing to subscribe to.
    const raw = useSyncExternalStore(ingenAbonnement, seSomVisRaw, () => null)
    const vis = useMemo(() => parseSeSomVis(raw), [raw])
    const [stopper, setStopper] = useState(false)
    const [feil, setFeil] = useState<string | null>(null)
    const [forsok, setForsok] = useState(0)

    const stopp = useCallback(async () => {
        setStopper(true)
        setFeil(null)
        try {
            await stoppSeSom()
        } catch (err) {
            setFeil(err instanceof Error ? err.message : 'Kunne ikke avslutte. Prøv igjen.')
            setStopper(false)
            setForsok((n) => n + 1)
        }
    }, [])

    useEffect(() => {
        if (!vis) return
        // After a failed attempt the expiry is retried every 15 seconds.
        const vent = forsok > 0 ? Math.max(15_000, vis.exp - Date.now()) : Math.max(0, vis.exp - Date.now())
        const timer = setTimeout(stopp, vent)
        return () => clearTimeout(timer)
    }, [vis, stopp, forsok])

    if (!vis) return null

    return (
        <div className="fixed top-[calc(0.5rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 rounded-full bg-red-600 text-white text-xs shadow-lg pl-3 pr-1 py-1 max-w-[calc(100vw-1rem)]">
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
                {feil ?? (
                    <>
                        Ser som <strong>{vis.navn}</strong>
                    </>
                )}
            </span>
            <button
                onClick={stopp}
                disabled={stopper}
                className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white text-red-700 font-semibold px-2.5 py-1 disabled:opacity-60"
            >
                {stopper && <Loader2 className="w-3 h-3 animate-spin" />}
                Stopp
            </button>
        </div>
    )
}
