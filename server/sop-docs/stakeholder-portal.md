# Stakeholder Portal — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations — Intelligence Team
**Last Reviewed:** Q1 2026
**Classification:** Internal Use Only
**Applies To:** All analysts distributing intelligence to external stakeholders

---

## 1. Purpose

The Stakeholder Portal enables analysts to share curated intelligence with external stakeholders (clients, partners, senior management) via a secure, token-based read-only link — without granting access to the full platform. Each portal is individually configured to expose only the content relevant to the recipient.

---

## 2. What Can Be Shared

| Content | Notes |
|---|---|
| RAZOR Intelligence Feed | Filtered by minimum severity level |
| Country Risk Register | Can be restricted to specific countries |
| Periodic Reviews | Only Published reviews are visible |

---

## 3. Creating a Stakeholder Portal

1. Navigate to **Stakeholder Portals** in the sidebar
2. Click **Create Portal**
3. Complete the form:
   - **Portal Name** — descriptive name for internal reference (e.g. "Client A — Monthly Brief")
   - **Recipient Name** — name of the person receiving the link
   - **Organisation** — recipient's organisation
   - **Email** — recipient's email (for reference only; no automated email is sent)
4. Configure content:
   - Toggle **RAZOR Intelligence Feed** on/off; if on, set minimum severity (recommend HIGH or CRITICAL for external sharing)
   - Toggle **Country Risk Register** on/off; optionally restrict to specific countries
   - Toggle **Published Reviews** on/off
5. Set an expiry date (recommended; portals should not be open-ended)
6. Click **Create Portal & Generate Link**
7. Copy the link immediately — it will not be shown again in full

---

## 4. Sharing the Link

- Copy the link and share directly with the recipient via secure channel (encrypted email, secure messaging)
- Do not share portal links via unencrypted channels
- Do not share portal links with multiple recipients — create a separate portal for each recipient
- Inform the recipient that the link is confidential and must not be forwarded

---

## 5. Managing Active Portals

- The portal list shows all active portals with access count and last accessed date
- Monitor access counts to confirm the recipient has accessed the portal
- Revoke portals that are no longer needed using the **Revoke** button
- Revoked portals immediately become inaccessible

---

## 6. Expiry

- Set an expiry date appropriate to the sharing period (e.g. end of engagement, end of month)
- Expired portals automatically become inaccessible
- Review active portals monthly and revoke any that are no longer required

---

## 7. Security Considerations

- Portal tokens are 64-character cryptographically random strings — they cannot be guessed
- Tokens are single-use per portal — each portal has one token
- If a token is compromised, revoke the portal immediately and create a new one
- Do not share RAZOR entries below HIGH severity with external stakeholders without senior approval
- All portal access is logged (access count and last accessed timestamp)

---

## 8. Quality Standards

- Always set an expiry date
- Never expose CRITICAL-only intelligence without senior approval
- Create a separate portal for each recipient — never share one link with multiple parties
- Review active portals monthly
