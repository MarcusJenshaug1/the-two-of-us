'use client'

import { Analytics } from '@vercel/analytics/next'

export function AppAnalytics() {
    return (
        <Analytics
            beforeSend={(event) => (new URL(event.url).pathname.startsWith('/app/admin') ? null : event)}
        />
    )
}
