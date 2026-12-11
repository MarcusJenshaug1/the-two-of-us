export const SE_SOM_COOKIE = 'se_som'
export const SE_SOM_VIS_COOKIE = 'se_som_vis'
export const SE_SOM_TTL_MS = 60 * 60 * 1000
// Matches the Supabase auth cookies (400 days) and outlives the session TTL on purpose: if the cookies vanished at expiry, the browser would stay
// signed in as the user with no banner and nothing left to end it. Expiry is enforced from `exp`.
export const SE_SOM_COOKIE_MAX_AGE = 60 * 60 * 24 * 400

export type SeSomVis = { navn: string; exp: number }

export function seSomVisRaw(): string | null {
    if (typeof document === 'undefined') return null
    return (
        document.cookie
            .split('; ')
            .find((c) => c.startsWith(`${SE_SOM_VIS_COOKIE}=`))
            ?.slice(SE_SOM_VIS_COOKIE.length + 1) ?? null
    )
}

export function parseSeSomVis(raw: string | null): SeSomVis | null {
    if (!raw) return null
    try {
        const value = JSON.parse(decodeURIComponent(raw)) as Partial<SeSomVis>
        if (typeof value.navn !== 'string' || typeof value.exp !== 'number') return null
        return { navn: value.navn, exp: value.exp }
    } catch {
        return null
    }
}

export function lesSeSomVis(): SeSomVis | null {
    return parseSeSomVis(seSomVisRaw())
}

// Ends "Se som" and navigates to where the server says. Returns false when no session is active,
// and throws when the server could not end it, so the caller never falls through to a normal sign-out.
export async function stoppSeSom(): Promise<boolean> {
    if (!seSomVisRaw()) return false
    const res = await fetch('/api/admin/se-som', { method: 'DELETE' })
    const data = (await res.json().catch(() => ({}))) as { til?: string; error?: string }
    if (!res.ok || !data.til) throw new Error(data.error ?? 'Kunne ikke avslutte «Se som». Prøv igjen.')
    window.location.href = data.til
    return true
}
