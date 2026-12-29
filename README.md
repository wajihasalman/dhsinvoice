# Digital Hub Sol CRM

A full-stack CRM starter with a Next.js client workspace and a Node.js/Express API. It includes customer management, invoice tracking, multi-currency amounts, branded PDF downloads, automated invoice email, reminders, and editable workspace branding.

## Requirements

- Node.js 18.17 or newer
- npm

Node.js v24.24.0 and npm 11.21.3 are installed user-locally at `~/.local/opt/node-v24.24.0`. The VS Code workspace terminal is configured to include this runtime on `PATH`; open a new integrated terminal and run `node --version` and `npm --version` to verify.

## Run locally

```sh
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The Next.js app proxies `/api/*` to the Express API on port `4000`. Create the first owner account from the sign-in screen. The API initializes fictional sample customers and invoices in `server/data/store.json` on first run; subsequent changes are persisted there.

Edit or delete customers and invoices from their respective tables. Customers include address, country, and an optional default VAT rate; new invoices use that preference, and VAT can be toggled or adjusted per invoice. Invoice totals and branded PDFs show the saved subtotal, VAT, and total. Existing invoices keep their saved billing and VAT details when a customer is edited or deleted. Delete actions ask for confirmation.

Use the Settings page to change the business name, business address and country, logo URL, invoice footer, brand color, and default invoice currency. Business and customer addresses appear on branded invoice PDFs and automated email attachments. Existing invoices retain their own currency; amounts are not automatically converted between currencies. USD, EUR, GBP, CAD, AUD, JPY, SAR, AED, and BHD are available. Invoice PDFs download directly from the invoice table.

## Automatic invoice emails and reminders

The CRM automatically emails a branded invoice PDF when a new invoice is created. It also checks hourly for one reminder the day before an invoice is due and one reminder at seven days overdue. Paid invoices are not reminded. Reminders apply to invoices created after this automation is enabled; existing invoices are left alone. Failed reminder deliveries are logged and retried no more than once every 24 hours.

Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` in `.env` and restart the API. The Settings page indicates whether SMTP is configured. Without SMTP, invoices still save normally, but automatic email is unavailable and the CRM reports that clearly. The manual email-composer page has been removed.

## Deployment notes

This starter is intended for local development and as a foundation for a hosted CRM. It uses a single owner account with password hashing and secure, HTTP-only sessions; it does not support multiple users or separate tenants. Before production use, replace the JSON store with a managed database and persistent backups, add rate limiting and account recovery, and review your hosting provider's security controls. In production, set a private `CRM_SIGNUP_TOKEN` on the API before initial setup; registration is first-owner-only. Optionally set `CRM_DATA_DIR` to a persistent directory for the JSON store. Configure `CRM_API_URL` to point the Next.js rewrite at the deployed API and use HTTPS.
