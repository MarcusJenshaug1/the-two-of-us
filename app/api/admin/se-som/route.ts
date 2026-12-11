import { NextResponse } from 'next/server'
import { cookies, headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { SE_SOM_COOKIE, SE_SOM_COOKIE_MAX_AGE, SE_SOM_TTL_MS, SE_SOM_VIS_COOKIE } from '@/lib/se-som'
import { avsluttSeSom, lesSeSomOkt, type SeSomOkt } from '@/lib/se-som-server'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function feil(melding: string, status: number) {
    return NextResponse.json({ error: melding }, { status })
}

async function sammeOpphav() {
    const h = await headers()
    const origin = h.get('origin')
    const host = h.get('x-forwarded-host') ?? h.get('host')
    if (!origin || !host) return false
    try {
        return new URL(origin).host === host
    } catch {
        return false
    }
}

// Starts "Se som": the admin's browser is signed in as the user with full access for at most an hour.
export async function POST(req: Request) {
    if (!(await sammeOpphav())) return feil('Ugyldig opphav', 403)

    let body: { userId?: unknown }
    try {
        body = await req.json()
    } catch {
        return feil('Ugyldig body', 400)
    }
    const targetId = typeof body.userId === 'string' ? body.userId.trim().toLowerCase() : ''
    if (!UUID_RE.test(targetId)) return feil('Ugyldig bruker-id', 400)

    const cookieStore = await cookies()
    if (cookieStore.get(SE_SOM_COOKIE)) return feil('Avslutt «Se som» før du starter en ny', 409)

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return feil('Ikke innlogget', 401)
    const { data: isAdmin } = await supabase.rpc('is_admin')
    if (isAdmin !== true) return feil('Ikke tilgang', 403)
    if (targetId === user.id) return feil('Du kan ikke se som deg selv', 400)

    const service = createServiceClient()
    if (!service) return feil('SUPABASE_SERVICE_ROLE_KEY mangler på serveren', 500)

    // Signed in as another admin, the session would carry that admin's rights.
    const { data: targetAdmin, error: adminError } = await service
        .from('admins')
        .select('user_id')
        .eq('user_id', targetId)
        .maybeSingle()
    if (adminError) return feil('Kunne ikke sjekke brukeren', 500)
    if (targetAdmin) return feil('Du kan ikke se som en annen admin', 403)

    const { data: target, error: targetError } = await service.auth.admin.getUserById(targetId)
    if (targetError || !target.user?.email) return feil('Fant ikke brukeren', 404)

    const { data: profile } = await service.from('profiles').select('name').eq('id', targetId).maybeSingle()

    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.refresh_token) return feil('Fant ikke økten din', 401)
    const adminRefresh = session.refresh_token

    const { data: link, error: linkError } = await service.auth.admin.generateLink({
        type: 'magiclink',
        email: target.user.email,
    })
    if (linkError || !link.properties?.hashed_token) return feil('Kunne ikke lage innlogging for brukeren', 500)

    // Replaces the session cookies with the user's. The admin's own session stays valid on the
    // server, and its refresh token is kept below to switch back.
    const { error: verifyError } = await supabase.auth.verifyOtp({
        type: 'email',
        token_hash: link.properties.hashed_token,
    })
    if (verifyError) return feil('Kunne ikke logge inn som brukeren', 500)

    const exp = Date.now() + SE_SOM_TTL_MS
    const okt: SeSomOkt = { adminRefresh, targetId, exp }
    const secure = process.env.NODE_ENV === 'production'
    cookieStore.set(SE_SOM_COOKIE, JSON.stringify(okt), {
        httpOnly: true,
        secure,
        sameSite: 'lax',
        path: '/',
        maxAge: SE_SOM_COOKIE_MAX_AGE,
    })
    cookieStore.set(SE_SOM_VIS_COOKIE, JSON.stringify({ navn: profile?.name || target.user.email, exp }), {
        httpOnly: false,
        secure,
        sameSite: 'lax',
        path: '/',
        maxAge: SE_SOM_COOKIE_MAX_AGE,
    })

    return NextResponse.json({ til: '/app/questions' })
}

export async function DELETE() {
    if (!(await sammeOpphav())) return feil('Ugyldig opphav', 403)

    const cookieStore = await cookies()
    const raw = cookieStore.get(SE_SOM_COOKIE)?.value
    if (!raw && !cookieStore.get(SE_SOM_VIS_COOKIE)) return NextResponse.json({ til: '/app/questions' })

    // Without `se_som` the admin's session cannot be restored, but the browser may still be signed
    // in as the user, so it is signed out rather than left without a banner.
    const okt = lesSeSomOkt(raw)
    const supabase = await createClient()
    const resultat = await avsluttSeSom(supabase, okt)
    if (resultat === 'feil') return feil('Kunne ikke avslutte «Se som». Prøv igjen.', 503)

    cookieStore.delete(SE_SOM_COOKIE)
    cookieStore.delete(SE_SOM_VIS_COOKIE)
    return NextResponse.json({ til: resultat === 'admin' && okt ? `/app/admin/users/${okt.targetId}` : '/sign-in' })
}
