import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { TranslatePanel, Translated } from '../../translation'
import { SeSomKnapp } from '../../se-som-knapp'

export const metadata = { title: 'Admin · Svar' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type AdminUser = {
    user_id: string
    email: string | null
    name: string | null
    partner_id: string | null
    partner_name: string | null
}

type AdminAnswer = {
    answer_id: string
    date_key: string
    question_text: string
    category: string | null
    answer_text: string
    created_at: string
    partner_name: string | null
    partner_answer_text: string | null
}

function formatDay(date: string) {
    return new Date(`${date}T12:00:00Z`).toLocaleDateString('nb-NO', {
        timeZone: 'UTC',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    })
}

export default async function AdminUserAnswersPage({ params }: { params: Promise<{ id: string }> }) {
    const id = (await params).id.toLowerCase()
    if (!UUID_RE.test(id)) notFound()

    const supabase = await createClient()

    const { data: isAdmin } = await supabase.rpc('is_admin')
    if (isAdmin !== true) notFound()

    const [usersRes, answersRes] = await Promise.all([
        supabase.rpc('admin_list_users'),
        supabase.rpc('admin_user_answers', { p_user_id: id }),
    ])
    if (usersRes.error) throw new Error(`admin_list_users feilet: ${usersRes.error.message}`)
    if (answersRes.error) throw new Error(`admin_user_answers feilet: ${answersRes.error.message}`)

    const user = ((usersRes.data ?? []) as AdminUser[]).find((u) => u.user_id === id)
    if (!user) notFound()
    const answers = (answersRes.data ?? []) as AdminAnswer[]
    const texts = answers.flatMap((a) => [a.question_text, a.answer_text, a.partner_answer_text ?? ''])

    return (
        <div className="p-4 space-y-6 pt-8 md:pt-12 pb-24 max-w-2xl mx-auto">
            <Link href="/app/admin/users" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ChevronLeft className="w-4 h-4" /> Brukere
            </Link>
            <div className="space-y-1">
                <h1 className="text-2xl font-semibold tracking-tight">{user.name || 'Uten navn'}</h1>
                <p className="text-sm text-muted-foreground">
                    {user.email} · {answers.length} svar
                    {user.partner_id && (
                        <>
                            {' · '}
                            <Link href={`/app/admin/users/${user.partner_id}`} className="underline underline-offset-2 hover:text-foreground">
                                {user.partner_name || 'Partner'}
                            </Link>
                        </>
                    )}
                </p>
                <div className="pt-2">
                    <SeSomKnapp userId={user.user_id} navn={user.name || user.email || 'brukeren'} />
                </div>
            </div>

            {answers.length > 0 && <TranslatePanel texts={texts} />}

            {answers.length === 0 ? (
                <p className="text-sm text-muted-foreground">Ingen svar ennå.</p>
            ) : (
                <ul className="space-y-3">
                    {answers.map((a) => (
                        <li key={a.answer_id} className="bg-card border border-border rounded-2xl p-4 space-y-3">
                            <div className="flex items-baseline justify-between gap-3 text-[11px] text-muted-foreground">
                                <span>{formatDay(a.date_key)}</span>
                                {a.category && <span className="uppercase tracking-wider">{a.category}</span>}
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-medium">{a.question_text}</p>
                                <Translated text={a.question_text} />
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm whitespace-pre-wrap">{a.answer_text}</p>
                                <Translated text={a.answer_text} />
                            </div>
                            {a.partner_answer_text && (
                                <div className="border-t border-border pt-3 space-y-1">
                                    <p className="text-[11px] text-muted-foreground">{a.partner_name || 'Partner'}</p>
                                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{a.partner_answer_text}</p>
                                    <Translated text={a.partner_answer_text} />
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
