import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { coupleTitle, type AdminRoom } from './types'

export const metadata = { title: 'Admin · Par' }

function formatDate(value: string | null) {
    if (!value) return 'aldri'
    return new Date(value).toLocaleDateString('nb-NO', { timeZone: 'Europe/Oslo', day: 'numeric', month: 'short', year: 'numeric' })
}

export default async function AdminCouplesPage() {
    const supabase = await createClient()

    const { data: isAdmin } = await supabase.rpc('is_admin')
    if (isAdmin !== true) notFound()

    const { data, error } = await supabase.rpc('admin_list_rooms')
    if (error) throw new Error(`admin_list_rooms feilet: ${error.message}`)
    const rooms = (data ?? []) as AdminRoom[]

    return (
        <div className="p-4 space-y-6 pt-8 md:pt-12 pb-24 max-w-2xl mx-auto">
            <Link href="/app/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ChevronLeft className="w-4 h-4" /> Admin
            </Link>
            <div className="space-y-1">
                <h1 className="text-2xl font-semibold tracking-tight">Par</h1>
                <p className="text-sm text-muted-foreground">{rooms.length} rom, sist aktive øverst.</p>
            </div>

            <ul className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
                {rooms.map((r) => (
                    <li key={r.room_id}>
                        <Link
                            href={`/app/admin/couples/${r.room_id}`}
                            className="flex items-center gap-3 p-4 hover:bg-muted transition-colors"
                        >
                            <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="font-medium text-sm truncate">{coupleTitle(r.members)}</p>
                                <p className="text-[11px] text-muted-foreground">
                                    {r.members.length === 1 ? 'Venter på partner · ' : ''}
                                    Sist svar {formatDate(r.last_answer_at)}
                                </p>
                            </div>
                            <div className="text-right shrink-0">
                                <p className="text-sm font-semibold tabular-nums">{r.both_answered}</p>
                                <p className="text-[11px] text-muted-foreground">begge svarte</p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    )
}
