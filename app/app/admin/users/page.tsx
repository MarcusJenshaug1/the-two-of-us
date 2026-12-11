import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'Admin · Brukere' }

type AdminUser = {
    user_id: string
    email: string | null
    name: string | null
    created_at: string
    last_sign_in_at: string | null
    room_id: string | null
    partner_id: string | null
    partner_name: string | null
    answer_count: number
    last_answer_at: string | null
}

function formatDate(value: string | null) {
    if (!value) return 'aldri'
    return new Date(value).toLocaleDateString('nb-NO', { timeZone: 'Europe/Oslo', day: 'numeric', month: 'short', year: 'numeric' })
}

export default async function AdminUsersPage() {
    const supabase = await createClient()

    const { data: isAdmin } = await supabase.rpc('is_admin')
    if (isAdmin !== true) notFound()

    const { data, error } = await supabase.rpc('admin_list_users')
    if (error) throw new Error(`admin_list_users feilet: ${error.message}`)
    const users = (data ?? []) as AdminUser[]

    return (
        <div className="p-4 space-y-6 pt-8 md:pt-12 pb-24 max-w-2xl mx-auto">
            <Link href="/app/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ChevronLeft className="w-4 h-4" /> Admin
            </Link>
            <div className="space-y-1">
                <h1 className="text-2xl font-semibold tracking-tight">Brukere</h1>
                <p className="text-sm text-muted-foreground">{users.length} brukere, sist aktive øverst.</p>
            </div>

            <ul className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
                {users.map((u) => (
                    <li key={u.user_id}>
                        <Link
                            href={`/app/admin/users/${u.user_id}`}
                            className="flex items-center gap-3 p-4 hover:bg-muted transition-colors"
                        >
                            <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="font-medium text-sm truncate">{u.name || 'Uten navn'}</p>
                                <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                                <p className="text-[11px] text-muted-foreground">
                                    {u.room_id
                                        ? u.partner_id
                                            ? `Par med ${u.partner_name || 'uten navn'}`
                                            : 'Venter på partner'
                                        : 'Ikke i et rom'}
                                    {' · '}Registrert {formatDate(u.created_at)}
                                </p>
                            </div>
                            <div className="text-right shrink-0">
                                <p className="text-sm font-semibold tabular-nums">{u.answer_count}</p>
                                <p className="text-[11px] text-muted-foreground">svar</p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    )
}
