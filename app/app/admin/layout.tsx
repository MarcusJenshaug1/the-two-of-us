import { TranslationProvider } from './translation'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return <TranslationProvider>{children}</TranslationProvider>
}
