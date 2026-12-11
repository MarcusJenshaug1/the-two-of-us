import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AdminDashboard, PERIODS, type AdminStats, type Period } from './dashboard'

export const metadata = { title: 'Admin' }

function parsePeriod(value: string | string[] | undefined): Period {
    const n = Number(Array.isArray(value) ? value[0] : value)
    return (PERIODS as readonly number[]).includes(n) ? (n as Period) : 30
}

export default async function AdminPage({
    searchParams,
}: {
    searchParams: Promise<{ d?: string | string[] }>
}) {
    const supabase = await createClient()

    const { data: isAdmin } = await supabase.rpc('is_admin')
    if (isAdmin !== true) notFound()

    const period = parsePeriod((await searchParams).d)
    const { data, error } = await supabase.rpc('admin_stats', { days_param: period })
    if (error) throw new Error(`admin_stats feilet: ${error.message}`)

    return <AdminDashboard stats={data as AdminStats} period={period} />
}
