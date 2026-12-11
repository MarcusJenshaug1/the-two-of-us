import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'

export type SeSomOkt = { adminRefresh: string; targetId: string; exp: number }

export function lesSeSomOkt(raw: string | undefined): SeSomOkt | null {
    if (!raw) return null
    try {
        const value = JSON.parse(raw) as Partial<SeSomOkt>
        if (typeof value.adminRefresh !== 'string' || typeof value.targetId !== 'string' || typeof value.exp !== 'number') {
            return null
        }
        return { adminRefresh: value.adminRefresh, targetId: value.targetId, exp: value.exp }
    } catch {
        return null
    }
}

// 'admin': the admin's own session is back. 'utlogget': the user's session is gone but the admin's
// could not be restored, so the caller sends them to sign-in. 'feil': the user's session could not
// be ended (Auth unreachable), so the browser is still signed in as the user and the cookies must stay.
export type SeSomAvslutning = 'admin' | 'utlogget' | 'feil'

export async function avsluttSeSom(supabase: SupabaseClient, okt: SeSomOkt | null): Promise<SeSomAvslutning> {
    // signOut removes the session itself when it is already dead, but keeps it when Auth fails
    // (unreachable, 429, 500). Whether a session is left decides if the user is still signed in.
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) {
        const { data, error: sessionError } = await supabase.auth.getSession()
        if (data.session || (sessionError && isAuthRetryableFetchError(sessionError))) return 'feil'
    }
    if (!okt) return 'utlogget'
    const { data, error: refreshError } = await supabase.auth.refreshSession({ refresh_token: okt.adminRefresh })
    return !refreshError && data.session ? 'admin' : 'utlogget'
}
