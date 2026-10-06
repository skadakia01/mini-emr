"use client"

export default function ReloadButton() {
  return (
    <button onClick={() => location.reload()} className="mt-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
      Try again
    </button>
  )
}
