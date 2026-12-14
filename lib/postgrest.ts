/**
 * PostgREST answers a range that starts past the last row (e.g. ?page=2 when
 * there is only one page of vehicles) with this error rather than an empty
 * list. Callers treat it as "no rows" so the page can answer with a 404
 * instead of a server error.
 */
export function isRangeNotSatisfiable(error: { code?: string } | null | undefined): boolean {
  return error?.code === "PGRST103";
}
