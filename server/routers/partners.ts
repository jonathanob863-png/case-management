/**
 * partners.ts — tRPC router for partner programme applications.
 * Stores applications in partner_applications table and notifies owner.
 */
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { rawExecute } from "../rawDb";
import { notifyOwner } from "../_core/notification";

export const partnersRouter = router({
  submitApplication: publicProcedure
    .input(
      z.object({
        companyName: z.string().min(1).max(255),
        contactName: z.string().min(1).max(255),
        email: z.string().email().max(320),
        phone: z.string().max(64).optional(),
        website: z.string().max(512).optional(),
        partnerTier: z.enum(["referral", "reseller", "white_label"]),
        companySize: z.string().max(64).optional(),
        regions: z.string().max(1000).optional(),
        existingClients: z.string().max(2000).optional(),
        message: z.string().max(5000).optional(),
      })
    )
    .mutation(async ({ input }) => {
      await rawExecute(
        `INSERT INTO partner_applications (companyName, contactName, email, phone, website, partnerTier, companySize, regions, existingClients, message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.companyName, input.contactName, input.email,
          input.phone ?? null, input.website ?? null, input.partnerTier,
          input.companySize ?? null, input.regions ?? null,
          input.existingClients ?? null, input.message ?? null,
        ]
      );

      const tierLabels: Record<string, string> = {
        referral: "Referral Partner (15% commission)",
        reseller: "Reseller Partner (25% margin)",
        white_label: "White-Label / OEM Partner",
      };

      await notifyOwner({
        title: `New Partner Application — ${input.companyName}`,
        content: `**${input.contactName}** from **${input.companyName}** has applied for the **${tierLabels[input.partnerTier]}** programme.\n\nEmail: ${input.email}\nPhone: ${input.phone || "N/A"}\nWebsite: ${input.website || "N/A"}\nCompany Size: ${input.companySize || "N/A"}\nRegions: ${input.regions || "N/A"}\nExisting Clients: ${input.existingClients || "N/A"}\n\nMessage: ${input.message || "None"}`,
      });

      return { success: true };
    }),
});
