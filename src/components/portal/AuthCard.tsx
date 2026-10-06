import Link from "next/link"
import { Heart } from "lucide-react"

/** Centered card shell for the signed-out password pages. */
export default function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-card border border-border rounded-2xl shadow-sm p-8">
        <Link href="/" className="flex items-center gap-2.5 mb-8">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Heart className="w-4 h-4 text-white" fill="currentColor" />
          </div>
          <span className="font-bold text-foreground text-sm">Mini EMR</span>
        </Link>
        <h1 className="text-xl font-bold text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground mt-1 mb-6">{subtitle}</p>
        {children}
        <Link href="/login" className="block text-center text-sm text-muted-foreground hover:text-foreground mt-6">← Back to sign in</Link>
      </div>
    </div>
  )
}
