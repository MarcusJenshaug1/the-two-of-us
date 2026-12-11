import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { CoupleAnswers } from './couple-answers'
import type { AdminRoom, AdminRoomQuestion } from '../types'

export const metadata = { title: 'Admin · Par' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export default async function AdminCouplePage({ params }: { params: Promise<{ id: string }> }) {
    const id = (await params).id.toLowerCase()
    if (!UUID_RE.test(id)) notFound()

    const supabase = await createClient()

    const { data: isAdmin } = await supabase.rpc('is_admin')
    if (isAdmin !== true) notFound()

    const [roomsRes, answersRes] = await Promise.all([
        supabase.rpc('admin_list_rooms'),
        supabase.rpc('admin_room_answers', { p_room_id: id }),
    ])
    if (roomsRes.error) throw new Error(`admin_list_rooms feilet: ${roomsRes.error.message}`)
    if (answersRes.error) throw new Error(`admin_room_answers feilet: ${answersRes.error.message}`)

    const room = ((roomsRes.data ?? []) as AdminRoom[]).find((r) => r.room_id === id)
    if (!room) notFound()

    return (
        <div className="p-4 pt-8 md:pt-12 pb-24 max-w-2xl mx-auto space-y-6">
            <Link href="/app/admin/couples" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ChevronLeft className="w-4 h-4" /> Par
            </Link>
            <CoupleAnswers room={room} questions={(answersRes.data ?? []) as AdminRoomQuestion[]} />
        </div>
    )
}
