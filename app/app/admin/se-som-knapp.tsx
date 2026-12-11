'use client'

import { useState } from 'react'
import { Eye, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function SeSomKnapp({ userId, navn }: { userId: string; navn: string }) {
    const [bekreft, setBekreft] = useState(false)
    const [starter, setStarter] = useState(false)
    const [feil, setFeil] = useState<string | null>(null)

    const start = async () => {
        setStarter(true)
        setFeil(null)
        try {
            const res = await fetch('/api/admin/se-som', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId }),
            })
            const data = (await res.json()) as { til?: string; error?: string }
            if (!res.ok || !data.til) throw new Error(data.error ?? 'Kunne ikke starte «Se som»')
            window.location.href = data.til
        } catch (err) {
            setFeil(err instanceof Error ? err.message : 'Kunne ikke starte «Se som»')
            setStarter(false)
        }
    }

    if (!bekreft) {
        return (
            <Button variant="outline" size="sm" onClick={() => setBekreft(true)}>
                <Eye className="w-4 h-4 mr-1" /> Se som
            </Button>
        )
    }

    return (
        <div className="rounded-xl border border-red-500/40 bg-red-500/5 p-3 space-y-2 text-sm">
            <p>
                Du blir logget inn som <strong>{navn}</strong> i inntil én time. Alt du gjør skjer som {navn}, og partneren
                kan få varsler om det. Trykk «Stopp» i det røde feltet øverst for å gå tilbake.
            </p>
            <div className="flex gap-2">
                <Button size="sm" onClick={start} disabled={starter} className="bg-red-600 hover:bg-red-700 text-white">
                    {starter && <Loader2 className="w-4 h-4 mr-1 animate-spin" />} Se som {navn}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setBekreft(false)} disabled={starter}>
                    Avbryt
                </Button>
            </div>
            {feil && <p className="text-xs text-destructive">{feil}</p>}
        </div>
    )
}
