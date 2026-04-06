# Domain Management — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** Platform administrators and tenant admins
**Tool Key:** domain_management
**SOP Type:** sop
**Estimated Minutes:** 45
---
## 1. Purpose
This SOP covers the management of custom domains for the TriveraCore platform, including DNS configuration, SSL certificates, subdomain routing, and the in-platform domain purchase workflow.
---
## 2. Scope
Applies to all administrators responsible for configuring and managing platform domains.
---
## 3. Roles and Responsibilities
| Role | Responsibility |
|------|---------------|
| Platform Admin | Configure DNS records. Manage SSL certificates. Purchase and assign domains. |
| Tenant Admin | Request custom domain assignment. Verify domain ownership. |
---
## 4. Domain Types
| Type | Description | Example |
|------|-------------|---------|
| Default subdomain | Auto-generated on tenant creation | `team.manus.space` |
| Custom domain | User-owned domain pointed to platform | `portal.company.com` |
| Purchased domain | Domain bought through the platform | `companyops.com` |
---
## 5. Process Steps
### 5.1 Configuring a Custom Domain
1. Navigate to **Settings → Domains** in the admin panel.
2. Click **Add Custom Domain**.
3. Enter the domain name (e.g., `portal.company.com`).
4. The system generates DNS records to configure:
   - **CNAME record**: Point your domain to the platform endpoint.
   - **TXT record**: For domain ownership verification.
5. Configure the DNS records with your domain registrar.
6. Click **Verify Domain** — the system checks DNS propagation.
7. Once verified, SSL certificate is auto-provisioned via Let's Encrypt.

### 5.2 Purchasing a Domain
1. Navigate to **Settings → Domains**.
2. Click **Purchase New Domain**.
3. Search for available domain names.
4. Select the desired domain and complete payment.
5. The domain is automatically configured and assigned.

### 5.3 Modifying the Default Subdomain
1. Navigate to **Settings → Domains**.
2. Under **Default Subdomain**, click **Edit**.
3. Enter the desired prefix (e.g., `myteam` for `myteam.manus.space`).
4. Click **Save** — changes propagate within minutes.
---
## 6. SSL Certificate Management
- Certificates are auto-provisioned and renewed via Let's Encrypt.
- Custom certificates can be uploaded for enterprise requirements.
- Certificate status is visible in the Domains settings panel.
---
## 7. Troubleshooting
| Issue | Resolution |
|-------|-----------|
| Domain verification failing | Check DNS propagation (allow up to 48 hours). Verify CNAME and TXT records. |
| SSL certificate not provisioning | Ensure domain points to the correct endpoint. Check for CAA records blocking Let's Encrypt. |
| Subdomain prefix unavailable | Choose a different prefix — must be unique across the platform. |
---
## 8. Related SOPs
- Tenant Administration SOP
- MCP Security Dashboard SOP
