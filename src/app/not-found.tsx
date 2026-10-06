import Link from "next/link"

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-5xl font-bold text-muted-foreground/40">404</p>
      <h1 className="text-lg font-semibold text-foreground">Page not found</h1>
      <Link href="/" className="text-sm font-medium text-primary hover:underline">Go home</Link>
    </div>
  )
}
