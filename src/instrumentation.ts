import type { Instrumentation } from "next"

export async function register() {}

// Every uncaught server error (pages, route handlers, server actions, proxy) is logged as JSON and,
// when SENTRY_DSN is set, reported to Sentry. Only the route template is sent, never the real URL.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { reportError } = await import("@/lib/observability")
  await reportError(err, { route: context.routePath, routeType: context.routeType, method: request.method })
}
