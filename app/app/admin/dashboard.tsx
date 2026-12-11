import Link from 'next/link'
import { BarChart } from './bar-chart'

export const PERIODS = [7, 30, 90] as const
export type Period = (typeof PERIODS)[number]

type DailyPoint = { date: string; signups: number; active: number; answers: number }

export type AdminStats = {
    days: number
    generated_at: string
    totals: {
        users: number
        rooms: number
        paired_rooms: number
        solo_rooms: number
        answers: number
        memories: number
        push_users: number
        active_today: number
        active_7d: number
        active_period: number
        signups_period: number
        both_answered_today: number
    }
    daily: DailyPoint[]
    features: Record<string, number>
}

const FEATURE_LABELS: Record<string, string> = {
    answers: 'Svar på dagens spørsmål',
    messages: 'Meldinger',
    reactions: 'Reaksjoner',
    mood_checkins: 'Humørsjekk',
    daily_logs: 'Dagbok',
    memories: 'Minner',
    milestones: 'Milepæler',
    shared_events: 'Avtaler i planleggeren',
    shared_tasks: 'Oppgaver i planleggeren',
    date_completions: 'Date-idéer',
    nudges: 'Kjærlighetsdytt',
    answer_nudges: 'Svar-påminnelser',
}

const nf = new Intl.NumberFormat('nb-NO')

export function AdminDashboard({ stats, period }: { stats: AdminStats; period: Period }) {
    const { totals } = stats
    const features = Object.entries(stats.features).sort((a, b) => b[1] - a[1])
    const featureMax = Math.max(1, ...features.map(([, n]) => n))
    const pairedShare = totals.rooms > 0 ? Math.round((totals.paired_rooms / totals.rooms) * 100) : 0
    const generatedAt = new Date(stats.generated_at).toLocaleString('nb-NO', {
        timeZone: 'Europe/Oslo',
        dateStyle: 'short',
        timeStyle: 'short',
    })

    return (
        <div className="p-4 space-y-8 pt-8 md:pt-12 pb-24 max-w-2xl mx-auto">
            <div className="flex items-end justify-between gap-4">
                <div className="space-y-1">
                    <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
                    <p className="text-sm text-muted-foreground">Bruk av appen. Oppdatert {generatedAt}.</p>
                    <div className="flex gap-4 text-sm font-medium">
                        <Link href="/app/admin/couples" className="text-primary hover:underline underline-offset-4">
                            Par og svar
                        </Link>
                        <Link href="/app/admin/users" className="text-primary hover:underline underline-offset-4">
                            Brukere
                        </Link>
                    </div>
                </div>
                <nav aria-label="Periode" className="flex rounded-xl border border-border bg-card p-1 text-xs font-medium">
                    {PERIODS.map((p) => (
                        <Link
                            key={p}
                            href={`/app/admin?d=${p}`}
                            aria-current={p === period ? 'page' : undefined}
                            className={`rounded-lg px-3 py-1.5 transition-colors ${
                                p === period
                                    ? 'bg-primary text-primary-foreground'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            {p} d
                        </Link>
                    ))}
                </nav>
            </div>

            <section className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <StatTile label="Brukere" value={totals.users} hint={`+${nf.format(totals.signups_period)} siste ${period} d`} />
                <StatTile label="Aktive i dag" value={totals.active_today} hint={`${nf.format(totals.active_7d)} siste 7 d`} />
                <StatTile label={`Aktive siste ${period} d`} value={totals.active_period} />
                <StatTile label="Par" value={totals.paired_rooms} hint={`${pairedShare} % av ${nf.format(totals.rooms)} rom`} />
                <StatTile label="Rom uten partner" value={totals.solo_rooms} />
                <StatTile label="Begge svarte i dag" value={totals.both_answered_today} hint="par" />
                <StatTile label="Svar totalt" value={totals.answers} />
                <StatTile label="Minner totalt" value={totals.memories} />
                <StatTile label="Med push på" value={totals.push_users} hint="brukere" />
            </section>

            <BarChart
                title="Aktive brukere per dag"
                description="Unike brukere som gjorde noe i appen"
                unit="aktive"
                showSum={false}
                points={stats.daily.map((d) => ({ date: d.date, value: d.active }))}
            />
            <BarChart
                title="Nye brukere per dag"
                unit="nye"
                points={stats.daily.map((d) => ({ date: d.date, value: d.signups }))}
            />
            <BarChart
                title="Svar per dag"
                unit="svar"
                points={stats.daily.map((d) => ({ date: d.date, value: d.answers }))}
            />

            <section className="bg-card border border-border rounded-2xl p-4 space-y-4">
                <div className="space-y-0.5">
                    <h2 className="text-sm font-semibold">Funksjonsbruk siste {period} d</h2>
                    <p className="text-xs text-muted-foreground">Antall nye registreringer per funksjon</p>
                </div>
                <ul className="space-y-2.5">
                    {features.map(([key, n]) => (
                        <li key={key} className="grid grid-cols-[9.5rem_1fr_3rem] items-center gap-3 text-xs">
                            <span className="text-muted-foreground truncate">{FEATURE_LABELS[key] ?? key}</span>
                            <span className="h-2.5 rounded-full bg-muted overflow-hidden">
                                <span
                                    className="block h-full rounded-full bg-rose-500"
                                    style={{ width: `${(n / featureMax) * 100}%` }}
                                />
                            </span>
                            <span className="text-right tabular-nums font-medium">{nf.format(n)}</span>
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    )
}

function StatTile({ label, value, hint }: { label: string; value: number; hint?: string }) {
    return (
        <div className="bg-card border border-border rounded-2xl p-4 space-y-1">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold tabular-nums tracking-tight">{nf.format(value)}</p>
            {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
        </div>
    )
}
