import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, publicProcedure, router } from "./trpc";
import { ENV } from "./env";
import { getModuleStatus } from "../moduleGating";

export const systemRouter = router({
  /** Safe deployment configuration — no secrets, only booleans and non-sensitive values */
  deploymentConfig: adminProcedure.query(() => {
    const modules = getModuleStatus();
    return {
      // Auth
      localAuthEnabled: ENV.localAuthEnabled,
      allowRegistration: ENV.allowRegistration,
      oauthEnabled: !!ENV.appId && !!ENV.oAuthServerUrl,
      // App URL
      appBaseUrl: ENV.appBaseUrl || null,
      // LLM
      llmConfigured: !!(ENV.forgeApiKey),
      llmProvider: ENV.forgeApiKey
        ? (process.env.OPENAI_API_KEY ? "openai" : "manus-forge")
        : "none",
      llmBaseUrl: ENV.forgeApiUrl || null,
      // SMTP
      smtpConfigured: !!(ENV.smtpHost && ENV.smtpUser),
      smtpHost: ENV.smtpHost || null,
      smtpPort: ENV.smtpPort,
      smtpFrom: ENV.smtpFrom || null,
      notifyEmail: ENV.notifyEmail || null,
      // Database
      databaseConfigured: !!ENV.databaseUrl,
      // Modules
      modules,
      // Runtime
      nodeEnv: process.env.NODE_ENV ?? "development",
      version: process.env.npm_package_version ?? "unknown",
    };
  }),

  health: publicProcedure
    .input(
      z.object({
        timestamp: z.number().min(0, "timestamp cannot be negative"),
      })
    )
    .query(() => ({
      ok: true,
    })),

  notifyOwner: adminProcedure
    .input(
      z.object({
        title: z.string().min(1, "title is required"),
        content: z.string().min(1, "content is required"),
      })
    )
    .mutation(async ({ input }) => {
      const delivered = await notifyOwner(input);
      return {
        success: delivered,
      } as const;
    }),
});
