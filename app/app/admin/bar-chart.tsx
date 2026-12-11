type Point = { date: string; value: number }

const nf = new Intl.NumberFormat('nb-NO')

function formatDay(date: string, opts: Intl.DateTimeFormatOptions) {
    return new Date(`${date}T12:00:00Z`).toLocaleDateString('nb-NO', { timeZone: 'UTC', ...opts })
}

function niceMax(n: number) {
    if (n <= 4) return n <= 2 ? 2 : 4
    const magnitude = 10 ** Math.floor(Math.log10(n))
    const step = [1, 2, 2.5, 5, 10].map((s) => s * magnitude).find((s) => s * 4 >= n) ?? magnitude * 10
    return Math.ceil(n / step) * step
}

function tooltipAlign(index: number, count: number) {
    if (index < count / 4) return 'left-0'
    if (index >= (count * 3) / 4) return 'right-0'
    return 'left-1/2 -translate-x-1/2'
}

export function BarChart({
    title,
    description,
    unit,
    points,
    showSum = true,
}: {
    title: string
    description?: string
    unit: string
    points: Point[]
    showSum?: boolean
}) {
    const total = points.reduce((sum, p) => sum + p.value, 0)
    const max = niceMax(Math.max(0, ...points.map((p) => p.value)))
    const first = points[0]
    const last = points[points.length - 1]

    return (
        <section className="bg-card border border-border rounded-2xl p-4 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
                <div className="space-y-0.5">
                    <h2 className="text-sm font-semibold">{title}</h2>
                    {description && <p className="text-xs text-muted-foreground">{description}</p>}
                </div>
                {showSum && (
                    <p className="text-xs text-muted-foreground whitespace-nowrap">
                        Sum <span className="font-medium text-foreground tabular-nums">{nf.format(total)}</span>
                    </p>
                )}
            </div>

            <div className="grid grid-cols-[auto_1fr] gap-x-2">
                <div className="flex flex-col justify-between text-[10px] text-muted-foreground tabular-nums text-right h-32 -my-1.5">
                    <span>{nf.format(max)}</span>
                    <span>{nf.format(max / 2)}</span>
                    <span>0</span>
                </div>
                <div className="relative h-32">
                    <div aria-hidden className="absolute inset-x-0 top-0 border-t border-dashed border-border" />
                    <div aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
                    <div aria-hidden className="absolute inset-x-0 bottom-0 border-t border-zinc-300" />
                    <div className="absolute inset-0 flex items-end gap-[2px]">
                        {points.map((p, i) => (
                            <div key={p.date} className="group relative flex-1 h-full flex items-end">
                                <div
                                    className="w-full rounded-t-[4px] bg-rose-500 group-hover:bg-rose-700 transition-colors"
                                    style={{ height: p.value > 0 ? `max(${(p.value / max) * 100}%, 2px)` : 0 }}
                                />
                                <div
                                    role="tooltip"
                                    className={`pointer-events-none absolute bottom-full z-10 mb-1 ${tooltipAlign(i, points.length)} whitespace-nowrap rounded-lg border border-border bg-background px-2 py-1 text-[11px] shadow-sm opacity-0 group-hover:opacity-100 transition-opacity`}
                                >
                                    <span className="text-muted-foreground">{formatDay(p.date, { day: 'numeric', month: 'short' })}</span>{' '}
                                    <span className="font-medium tabular-nums">{nf.format(p.value)} {unit}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                <div />
                {first && last && (
                    <div className="flex justify-between pt-1.5 text-[10px] text-muted-foreground">
                        <span>{formatDay(first.date, { day: 'numeric', month: 'short' })}</span>
                        <span>{formatDay(last.date, { day: 'numeric', month: 'short' })}</span>
                    </div>
                )}
            </div>

            <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Vis som tabell</summary>
                <table className="mt-2 w-full tabular-nums">
                    <thead>
                        <tr className="text-muted-foreground">
                            <th className="text-left font-normal py-1">Dato</th>
                            <th className="text-right font-normal py-1">{unit}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {[...points].reverse().map((p) => (
                            <tr key={p.date} className="border-t border-border">
                                <td className="py-1">{formatDay(p.date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                                <td className="py-1 text-right">{nf.format(p.value)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </details>
        </section>
    )
}
