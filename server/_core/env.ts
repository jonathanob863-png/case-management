export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",

  // ─── LLM / OpenAI ────────────────────────────────────────────────────────
  // Set OPENAI_API_KEY for LLM, image generation, and voice transcription.
  // Set OPENAI_API_URL to override the base URL (Azure OpenAI, local Ollama, etc.)
  // Legacy Manus Forge env vars are accepted as fallbacks for backwards compatibility.
  openaiApiKey: process.env.OPENAI_API_KEY ?? process.env.BUILT_IN_FORGE_API_KEY ?? "",
  openaiApiUrl: process.env.OPENAI_API_URL ?? process.env.BUILT_IN_FORGE_API_URL ?? "",

  // ─── Google Maps ─────────────────────────────────────────────────────────
  // Set GOOGLE_MAPS_API_KEY to enable server-side Maps API calls.
  // Set VITE_GOOGLE_MAPS_API_KEY for client-side Maps JS SDK (must be prefixed VITE_).
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY ?? "",

  // ─── Notifications ────────────────────────────────────────────────────────
  // Self-hosted: configure SMTP to send email notifications
  smtpHost: process.env.SMTP_HOST ?? "",
  smtpPort: parseInt(process.env.SMTP_PORT ?? "587"),
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPass: process.env.SMTP_PASS ?? "",
  smtpFrom: process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "",
  notifyEmail: process.env.NOTIFY_EMAIL ?? "",

  // ─── Local Auth ───────────────────────────────────────────────────────────
  // Set LOCAL_AUTH_ENABLED=true to enable email+password login (self-hosted)
  // When false, only Manus OAuth is available
  localAuthEnabled: process.env.LOCAL_AUTH_ENABLED === "true",
  // Set ALLOW_REGISTRATION=false to lock down new account creation after the first admin is set up.
  // Defaults to true (open registration) so first-time setup works out of the box.
  allowRegistration: process.env.ALLOW_REGISTRATION !== "false",

  // ─── App Base URL ─────────────────────────────────────────────────────────
  // Self-hosted: set APP_BASE_URL to the public URL of the app (e.g. https://portal.example.com)
  // Used in email notifications for portal links. Falls back to VITE_OAUTH_PORTAL_URL on Manus.
  appBaseUrl: process.env.APP_BASE_URL ?? process.env.VITE_OAUTH_PORTAL_URL ?? "",
};
