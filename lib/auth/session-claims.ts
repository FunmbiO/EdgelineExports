// Edge-safe decoding of a Supabase access token's claims. No signature
// check: only use on a token Supabase has already validated (after
// auth.getUser()), to read the session id and how the user signed in.

export interface SessionClaims {
  sessionId: string | null;
  /** Sign-in methods, e.g. ["password"], or ["otp"] after a reset link. */
  methods: string[];
}

export function sessionClaims(accessToken: string | null | undefined): SessionClaims {
  try {
    const payload = accessToken?.split(".")[1];
    if (!payload) return { sessionId: null, methods: [] };
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    const methods = Array.isArray(json.amr)
      ? json.amr.map((entry: { method?: string } | string) => (typeof entry === "string" ? entry : entry?.method)).filter(Boolean)
      : [];
    return { sessionId: typeof json.session_id === "string" ? json.session_id : null, methods };
  } catch {
    return { sessionId: null, methods: [] };
  }
}
