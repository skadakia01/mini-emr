export default function PageSkeleton() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-24 rounded-2xl bg-muted" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-28 rounded-xl bg-muted" />)}
      </div>
      {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-16 rounded-xl bg-muted" />)}
    </div>
  )
}
