export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",

  // ─── LLM ─────────────────────────────────────────────────────────────────
  // Self-hosted: set OPENAI_API_KEY (and optionally OPENAI_API_URL for Azure/local models)
  // On Manus: falls back to BUILT_IN_FORGE_API_KEY / BUILT_IN_FORGE_API_URL automatically
  forgeApiUrl: process.env.OPENAI_API_URL ?? process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.OPENAI_API_KEY ?? process.env.BUILT_IN_FORGE_API_KEY ?? "",

  // ─── Notifications ────────────────────────────────────────────────────────
  // Self-hosted: configure SMTP to send email notifications instead of Manus notifyOwner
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
