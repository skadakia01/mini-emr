/** JSON fetch for client components; throws Error(message from the API) on non-2xx. */
export async function apiFetch<T = unknown>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(json.error ?? `Request failed (${res.status})`), { code: json.code as string | undefined })
  return json as T
}
