export const ENV = {
  // ─── OAuth (optional — only needed when using SSO/OAuth login) ───────────────
  // Leave these empty for self-hosted deployments using email+password auth.
  appId: process.env.VITE_APP_ID ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  // Used by the dev-autologin endpoint (development only) to identify the owner account.
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",

  // ─── Core ─────────────────────────────────────────────────────────────────
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  isProduction: process.env.NODE_ENV === "production",

  // ─── LLM / OpenAI ────────────────────────────────────────────────────────
  // Set OPENAI_API_KEY for LLM, image generation, and voice transcription.
  // Set OPENAI_API_URL to override the base URL (Azure OpenAI, local Ollama, or other
  // OpenAI-compatible endpoints). Defaults to https://api.openai.com/v1.
  // BUILT_IN_FORGE_API_KEY / BUILT_IN_FORGE_API_URL are accepted as fallbacks for
  // backwards compatibility when migrating from a managed hosting environment.
  openaiApiKey: process.env.OPENAI_API_KEY ?? process.env.BUILT_IN_FORGE_API_KEY ?? "",
  // Prefer OPENAI_BASE_URL / OPENAI_API_BASE (standard env vars) over BUILT_IN_FORGE_API_URL
  // because BUILT_IN_FORGE_API_URL points to forge.manus.ai which is not the LLM proxy.
  openaiApiUrl: process.env.OPENAI_API_URL ?? process.env.OPENAI_BASE_URL ?? process.env.OPENAI_API_BASE ?? (process.env.BUILT_IN_FORGE_API_URL ? process.env.BUILT_IN_FORGE_API_URL.replace(/\/$/, "") + "/v1" : ""),

  // ─── Google Maps ─────────────────────────────────────────────────────────
  // Set GOOGLE_MAPS_API_KEY to enable server-side Maps API calls (geocoding, directions, etc.)
  // Set VITE_GOOGLE_MAPS_API_KEY for client-side Maps JS SDK (must be prefixed VITE_).
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY ?? "",

  // ─── Notifications / SMTP ─────────────────────────────────────────────────
  // Configure SMTP to enable email notifications (password resets, case alerts, etc.)
  smtpHost: process.env.SMTP_HOST ?? "",
  smtpPort: parseInt(process.env.SMTP_PORT ?? "587"),
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPass: process.env.SMTP_PASS ?? "",
  smtpFrom: process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "",
  notifyEmail: process.env.NOTIFY_EMAIL ?? "",

  // ─── Local Auth ───────────────────────────────────────────────────────────
  // Set LOCAL_AUTH_ENABLED=true to enable email+password login (required for self-hosted).
  // When false, only OAuth/SSO is available (requires OAUTH_SERVER_URL to be configured).
  localAuthEnabled: process.env.LOCAL_AUTH_ENABLED === "true",
  // Set ALLOW_REGISTRATION=false to lock down new account creation after the first admin
  // is set up. Defaults to true (open registration) so first-time setup works out of the box.
  allowRegistration: process.env.ALLOW_REGISTRATION !== "false",

  // ─── App Base URL ─────────────────────────────────────────────────────────
  // Set APP_BASE_URL to the public URL of the app (e.g. https://portal.example.com).
  // Used in email notifications, password reset links, and service request portal links.
  // Must not have a trailing slash.
  appBaseUrl: process.env.APP_BASE_URL ?? process.env.VITE_OAUTH_PORTAL_URL ?? "",
};
