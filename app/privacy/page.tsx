import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export const metadata: Metadata = {
    title: 'Privacy Policy — The Two of Us',
    description: 'How we handle your data in The Two of Us.',
}

export default function PrivacyPage() {
    return (
        <main className="mx-auto max-w-2xl px-4 py-16">
            <Link
                href="/"
                className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to home
            </Link>

            <h1 className="text-3xl font-bold tracking-tight mb-8">Privacy Policy</h1>

            <div className="prose prose-zinc prose-sm max-w-none space-y-6 text-foreground leading-relaxed">
                <p>
                    <strong>Last updated:</strong> December 2026
                </p>

                <section className="space-y-3">
                    <h2 className="text-xl font-semibold text-foreground">What we collect</h2>
                    <p>
                        When you create an account, we store your email address and the data you
                        choose to share within your couple room — answers to daily questions,
                        planner events, memories, and milestones.
                    </p>
                </section>

                <section className="space-y-3">
                    <h2 className="text-xl font-semibold text-foreground">How we use it</h2>
                    <p>
                        Your data is used to power The Two of Us experience for you and your
                        partner, and by the administrator as described under Data storage. We
                        do not sell, share, or monetise your personal data.
                    </p>
                </section>

                <section className="space-y-3">
                    <h2 className="text-xl font-semibold text-foreground">Data storage</h2>
                    <p>
                        All data is stored securely using Supabase infrastructure with
                        row-level security policies. No users other than you and your
                        partner can see your room&apos;s data.
                    </p>
                    <p>
                        The administrator of The Two of Us can see your answers to the daily
                        questions and your partner&apos;s answers to the same questions,
                        together with your name, email address, when you signed up and last
                        signed in, who your partner is, and how many questions you have
                        answered. This is used for support, moderation and to improve the
                        questions, and is limited to the administrator.
                    </p>
                </section>

                <section className="space-y-3">
                    <h2 className="text-xl font-semibold text-foreground">Cookies</h2>
                    <p>
                        We use essential cookies for authentication and no tracking cookies.
                        We use Vercel Web Analytics to count page views; it does not use
                        cookies or identify you personally.
                    </p>
                </section>

                <section className="space-y-3">
                    <h2 className="text-xl font-semibold text-foreground">Your rights</h2>
                    <p>
                        You can request a copy of your data or ask for your account to be
                        deleted at any time by contacting us.
                    </p>
                </section>

                <section className="space-y-3">
                    <h2 className="text-xl font-semibold text-foreground">Contact</h2>
                    <p>
                        If you have any questions about this policy, please reach out through
                        the app settings or email us directly.
                    </p>
                </section>
            </div>
        </main>
    )
}
