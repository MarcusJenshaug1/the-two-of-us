import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { SE_SOM_COOKIE, SE_SOM_VIS_COOKIE } from '@/lib/se-som'
import { avsluttSeSom, lesSeSomOkt } from '@/lib/se-som-server'

export async function middleware(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    })

    // ── Locale cookie (set once based on domain) ──
    if (!request.cookies.get('locale')) {
        const host = request.headers.get('host') || ''
        const locale = host.endsWith('.no') ? 'no' : 'en'
        const isSecure = request.nextUrl.protocol === 'https:'
        response.cookies.set('locale', locale, {
            path: '/',
            maxAge: 365 * 24 * 60 * 60,
            sameSite: 'lax',
            secure: isSecure,
        })
    }

    // Every cookie the auth client writes, so a redirect can carry all of them. Each set/remove
    // below replaces `response`, which would otherwise keep only the last one.
    const authCookies = new Map<string, { value: string; options: CookieOptions }>()

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                get(name: string) {
                    return request.cookies.get(name)?.value
                },
                set(name: string, value: string, options: CookieOptions) {
                    authCookies.set(name, { value, options })
                    request.cookies.set({
                        name,
                        value,
                        ...options,
                    })
                    response = NextResponse.next({
                        request: {
                            headers: request.headers,
                        },
                    })
                    response.cookies.set({
                        name,
                        value,
                        ...options,
                    })
                },
                remove(name: string, options: CookieOptions) {
                    authCookies.set(name, { value: '', options })
                    request.cookies.set({
                        name,
                        value: '',
                        ...options,
                    })
                    response = NextResponse.next({
                        request: {
                            headers: request.headers,
                        },
                    })
                    response.cookies.set({
                        name,
                        value: '',
                        ...options,
                    })
                },
            },
        }
    )

    const seSomRaw = request.cookies.get(SE_SOM_COOKIE)?.value
    if (seSomRaw) {
        const okt = lesSeSomOkt(seSomRaw)
        if (!okt || okt.exp <= Date.now()) {
            const resultat = await avsluttSeSom(supabase, okt)
            if (resultat === 'feil') {
                // Still signed in as the user. Keep the cookies so the next request tries again.
                const feil = new NextResponse('Kunne ikke avslutte «Se som». Last siden på nytt om litt.', {
                    status: 503,
                    headers: { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '5' },
                })
                for (const [name, { value, options }] of authCookies) feil.cookies.set({ name, value, ...options })
                return feil
            }
            const til = resultat === 'admin' && okt ? `/app/admin/users/${okt.targetId}` : '/sign-in'
            const redirect = NextResponse.redirect(new URL(til, request.url))
            for (const [name, { value, options }] of authCookies) redirect.cookies.set({ name, value, ...options })
            redirect.cookies.delete(SE_SOM_COOKIE)
            redirect.cookies.delete(SE_SOM_VIS_COOKIE)
            return redirect
        }
    }

    const { data: { user } } = await supabase.auth.getUser()

    const pathname = request.nextUrl.pathname
    const isAppRoute = pathname.startsWith('/app')
    const isOnboardingRoute = pathname.startsWith('/onboarding')
    const isSignIn = pathname === '/sign-in'
    const isRoot = pathname === '/'

    // 1. Not logged in -> can only access /sign-in and /invite (invite handles its own redirect)
    if (!user && (isAppRoute || isOnboardingRoute)) {
        return NextResponse.redirect(new URL('/sign-in', request.url))
    }

    // 2. Logged in -> check room membership for /app routes, /sign-in, and / redirect
    if (user && (isAppRoute || isSignIn || isRoot)) {
        const { data: membership } = await supabase
            .from('room_members')
            .select('room_id')
            .eq('user_id', user.id)
            .maybeSingle()

        // No room yet -> send to onboarding (not /app)
        if (!membership && isAppRoute) {
            return NextResponse.redirect(new URL('/onboarding/room', request.url))
        }

        // Signed in on /sign-in or / -> send to correct place (PWA start_url is /)
        if (isSignIn || isRoot) {
            if (!membership) {
                return NextResponse.redirect(new URL('/onboarding/profile', request.url))
            }
            return NextResponse.redirect(new URL('/app/questions', request.url))
        }
    }

    return response
}

export const config = {
    matcher: ['/', '/app/:path*', '/onboarding/:path*', '/sign-in', '/invite/:path*'],
}
