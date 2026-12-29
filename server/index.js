const crypto = require("node:crypto");
const { promisify } = require("node:util");
require("dotenv").config();
const express = require("express");
const nodemailer = require("nodemailer");
const { jsPDF } = require("jspdf");
const { readStore, writeStore } = require("./store");

const app = express();
const port = Number(process.env.PORT || 4000);
const supportedCurrencies = new Set(["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "SAR", "AED", "BHD"]);
const scrypt = promisify(crypto.scrypt);
const sessionDuration = 7 * 24 * 60 * 60 * 1000;
let ownerRegistrationInProgress = false;
let reminderCheckInProgress = false;

app.use(express.json({ limit: "1mb" }));
app.use((request, _response, next) => {
  if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) {
    request.body = {};
  }
  next();
});

class ValidationError extends Error {}

function validateText(value, label, maxLength = 180) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new ValidationError(`${label} is required and must be under ${maxLength} characters.`);
  }
  return value.trim();
}

function validateEmail(value) {
  const email = validateText(value, "Email", 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError("Enter a valid email address.");
  }
  return email;
}

function validateCustomer(body, existing = {}) {
  const vatEnabled = body.vatEnabled === true || body.vatEnabled === "true";
  const vatRate = body.vatRate === undefined || body.vatRate === ""
    ? Number(existing.vatRate ?? 20)
    : Number(body.vatRate);
  if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
    throw new ValidationError("VAT rate must be between 0 and 100 percent.");
  }
  return {
    name: validateText(body.name, "Name"),
    company: validateText(body.company, "Company"),
    email: validateEmail(body.email),
    phone: typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : "",
    address: typeof body.address === "string" ? body.address.trim().slice(0, 500) : "",
    country: typeof body.country === "string" ? body.country.trim().slice(0, 100) : "",
    vatEnabled,
    vatRate,
  };
}

function buildInvoice(body, customer, existing = {}, settings = {}) {
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) {
    throw new ValidationError("Enter an invoice amount greater than zero and under one billion.");
  }
  const vatEnabled = body.vatEnabled === true || body.vatEnabled === "true";
  const vatRate = vatEnabled ? Number(body.vatRate) : 0;
  if (!Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
    throw new ValidationError("VAT rate must be between 0 and 100 percent.");
  }
  const currency = validateText(body.currency || existing.currency, "Currency", 3).toUpperCase();
  if (!supportedCurrencies.has(currency)) {
    throw new ValidationError("Choose a supported currency.");
  }
  const roundedAmount = roundCurrency(amount, currency);
  const vatAmount = vatEnabled ? roundCurrency(roundedAmount * vatRate / 100, currency) : 0;
  const dueDate = body.dueDate || existing.dueDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  const parsedDueDate = typeof dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
    ? new Date(`${dueDate}T00:00:00Z`)
    : null;
  if (!parsedDueDate || Number.isNaN(parsedDueDate.getTime()) || parsedDueDate.toISOString().slice(0, 10) !== dueDate) {
    throw new ValidationError("Enter a valid invoice due date.");
  }
  return {
    customerId: customer.id,
    customer: customer.company,
    email: customer.email,
    address: customer.address || "",
    country: customer.country || "",
    businessAddress: settings.businessAddress ?? existing.businessAddress ?? "",
    businessCountry: settings.businessCountry ?? existing.businessCountry ?? "",
    amount: roundedAmount,
    currency,
    vatEnabled,
    vatRate,
    vatAmount,
    totalAmount: roundCurrency(roundedAmount + vatAmount, currency),
    dueDate,
    description: validateText(body.description, "Description"),
  };
}

function getCookie(request, name) {
  const cookieHeader = request.headers.cookie || "";
  const entry = cookieHeader.split(";").map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : "";
}

function setSessionCookie(response, token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader("Set-Cookie", `crm_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sessionDuration / 1000}${secure}`);
}

function clearSessionCookie(response) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader("Set-Cookie", `crm_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}

function sessionKey(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function emailIsConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function formatCurrency(value, currency) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
}

function roundCurrency(value, currency) {
  const fractionDigits = new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const scale = 10 ** fractionDigits;
  return Math.round((value + Number.EPSILON) * scale) / scale;
}

function formatInvoiceDate(value) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function generateInvoicePdf(invoice, settings) {
  const document = new jsPDF();
  const color = (settings.primaryColor || "#5146e5").match(/[a-f\d]{2}/gi)?.map((part) => parseInt(part, 16)) ?? [81, 70, 229];
  document.setFillColor(color[0], color[1], color[2]);
  document.rect(0, 0, 210, 55, "F");
  document.setTextColor(255, 255, 255);
  document.setFontSize(20);
  document.text(settings.brandName || "Digital Hub Sol", 18, 22);
  document.setFontSize(11);
  const businessAddress = [
    invoice.businessAddress,
    invoice.businessCountry,
  ].filter(Boolean).join(", ");
  if (businessAddress) {
    document.setFontSize(8);
    document.text(document.splitTextToSize(businessAddress, 145).slice(0, 2), 18, 30);
  }
  document.setFontSize(11);
  document.text("INVOICE", 192, 24, { align: "right" });
  document.text(invoice.id, 192, 33, { align: "right" });
  document.setTextColor(38, 42, 59);
  document.setFontSize(12);
  document.text("BILL TO", 18, 67);
  document.setFontSize(11);
  document.text(invoice.customer, 18, 76);
  document.text(invoice.email, 18, 84);
  const customerAddress = [invoice.address, invoice.country].filter(Boolean).join(", ");
  if (customerAddress) document.text(customerAddress, 18, 92);
  document.text(`Issued ${formatInvoiceDate(invoice.issuedAt)}`, 192, 76, { align: "right" });
  document.text(`Due ${formatInvoiceDate(invoice.dueDate)}`, 192, 84, { align: "right" });
  const rowStart = customerAddress ? 119 : 112;
  document.setDrawColor(225, 227, 236);
  document.line(18, customerAddress ? 108 : 101, 192, customerAddress ? 108 : 101);
  document.setFontSize(10);
  document.setTextColor(120, 124, 142);
  document.text("DESCRIPTION", 18, rowStart);
  document.text("AMOUNT", 192, rowStart, { align: "right" });
  document.setTextColor(38, 42, 59);
  document.setFontSize(12);
  document.text(document.splitTextToSize(invoice.description, 115), 18, rowStart + 12);
  document.text(formatCurrency(invoice.amount, invoice.currency), 192, rowStart + 12, { align: "right" });
  document.setFontSize(10);
  document.text("Subtotal", 142, rowStart + 34);
  document.text(formatCurrency(invoice.amount, invoice.currency), 192, rowStart + 34, { align: "right" });
  if (invoice.vatEnabled && invoice.vatAmount > 0) {
    document.text(`VAT (${invoice.vatRate}%)`, 142, rowStart + 44);
    document.text(formatCurrency(invoice.vatAmount, invoice.currency), 192, rowStart + 44, { align: "right" });
  }
  document.line(18, rowStart + 51, 192, rowStart + 51);
  document.setFontSize(15);
  document.text("Total due", 142, rowStart + 65);
  document.text(formatCurrency(invoice.totalAmount, invoice.currency), 192, rowStart + 65, { align: "right" });
  document.setFontSize(10);
  document.setTextColor(120, 124, 142);
  document.text(settings.invoiceFooter || "Thank you for your business.", 18, 274);
  return Buffer.from(document.output("arraybuffer"));
}

async function sendAutomatedInvoiceEmail(invoice, settings, reminderType = null) {
  if (!emailIsConfigured()) {
    return { status: "not_configured" };
  }
  let transporter;
  try {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    const brandName = settings.brandName || "Digital Hub Sol";
    const total = formatCurrency(invoice.totalAmount, invoice.currency);
    const reminder = reminderType !== null;
    const subject = reminderType === "before_due"
      ? `Reminder: ${invoice.id} is due tomorrow`
      : reminderType === "overdue"
        ? `Payment reminder: ${invoice.id} is overdue`
        : `Your invoice ${invoice.id} from ${brandName}`;
    const greeting = `Hello,\n\n${reminder
      ? `This is a friendly reminder about invoice ${invoice.id}${reminderType === "before_due" ? ", which is due tomorrow" : ", which is now overdue"}.`
      : `Please find invoice ${invoice.id} attached. Thank you for working with ${brandName}.`}`;
      const businessAddress = [invoice.businessAddress, invoice.businessCountry].filter(Boolean).join(", ");
    const vatLine = invoice.vatEnabled ? `\nVAT (${invoice.vatRate}%): ${formatCurrency(invoice.vatAmount, invoice.currency)}` : "";
      const text = `${greeting}\n\n${invoice.description}\nSubtotal: ${formatCurrency(invoice.amount, invoice.currency)}${vatLine}\nTotal due: ${total}\nDue date: ${formatInvoiceDate(invoice.dueDate)}\n\nThe invoice PDF is attached.\n\n${settings.invoiceFooter || "Thank you for your business."}\n${brandName}${businessAddress ? `\n${businessAddress}` : ""}`;
    const safeBrand = escapeHtml(brandName);
    const safeDescription = escapeHtml(invoice.description);
    const safeId = escapeHtml(invoice.id);
    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: invoice.email,
      subject,
      text,
      html: `<div style="font-family:Arial,sans-serif;color:#25263a;max-width:560px;margin:0 auto"><div style="background:${settings.primaryColor || "#5146e5"};padding:22px;color:#fff"><strong>${safeBrand}</strong></div><div style="padding:24px"><p>Hello,</p><p>${reminder ? `This is a friendly reminder about invoice <strong>${safeId}</strong>${reminderType === "before_due" ? ", which is due tomorrow." : ", which is now overdue."}` : `Please find invoice <strong>${safeId}</strong> attached. Thank you for working with ${safeBrand}.`}</p><p>${safeDescription}</p><p>Subtotal: ${escapeHtml(formatCurrency(invoice.amount, invoice.currency))}${invoice.vatEnabled ? `<br>VAT (${invoice.vatRate}%): ${escapeHtml(formatCurrency(invoice.vatAmount, invoice.currency))}` : ""}<br><strong>Total due: ${escapeHtml(total)}</strong><br>Due date: ${escapeHtml(formatInvoiceDate(invoice.dueDate))}</p><p>The invoice PDF is attached.</p><p>${escapeHtml(settings.invoiceFooter || "Thank you for your business.")}<br>${safeBrand}${businessAddress ? `<br>${escapeHtml(businessAddress)}` : ""}</p></div></div>`,
      attachments: [{
        filename: `${invoice.id}.pdf`,
        content: generateInvoicePdf(invoice, settings),
        contentType: "application/pdf",
      }],
    });
    return { status: "sent" };
  } catch (error) {
    console.error(`Automated email failed for invoice ${invoice.id}:`, error);
    return { status: "failed" };
  } finally {
    transporter?.close();
  }
}

function utcDayDifference(from, to) {
  const fromTime = Date.parse(`${from}T00:00:00Z`);
  const toTime = Date.parse(`${to}T00:00:00Z`);
  return Math.floor((toTime - fromTime) / 86400000);
}

async function checkInvoiceReminders() {
  if (!emailIsConfigured() || reminderCheckInProgress) return;
  reminderCheckInProgress = true;
  try {
    const data = await readStore();
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    for (const invoice of data.invoices) {
      if (!invoice.autoEmailEligible || invoice.status === "Paid") continue;
      const daysOverdue = utcDayDifference(invoice.dueDate, today);
      const reminderType = invoice.dueDate === tomorrow
        ? "before_due"
        : daysOverdue >= 7
          ? "overdue"
          : null;
      if (!reminderType || invoice.remindersSent.includes(reminderType)) continue;
      const lastAttempt = invoice.reminderAttempts[reminderType];
      if (lastAttempt && Date.now() - Date.parse(lastAttempt) < 86400000) continue;
      invoice.reminderAttempts[reminderType] = new Date().toISOString();
      await writeStore(data);
      const result = await sendAutomatedInvoiceEmail(invoice, data.settings, reminderType);
      if (result.status === "sent") invoice.remindersSent.push(reminderType);
      await writeStore(data);
    }
  } catch (error) {
    console.error("Invoice reminder check failed:", error);
  } finally {
    reminderCheckInProgress = false;
  }
}

async function createSession(user, data, response) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + sessionDuration;
  for (const [key, expiration] of Object.entries(data.sessions)) {
    if (expiration <= Date.now()) delete data.sessions[key];
  }
  data.sessions[sessionKey(token)] = expiresAt;
  await writeStore(data);
  setSessionCookie(response, token);
  return { id: user.id, name: user.name, email: user.email };
}

async function requireSession(request, response, next) {
  try {
    const token = getCookie(request, "crm_session");
    const data = await readStore();
    const user = data.users[0];
    const expiresAt = token ? data.sessions[sessionKey(token)] : undefined;
    if (!user || !expiresAt || expiresAt <= Date.now()) {
      if (token && expiresAt) delete data.sessions[sessionKey(token)];
      clearSessionCookie(response);
      response.status(401).json({ error: "Please sign in to continue." });
      return;
    }
    request.crmUser = user;
    next();
  } catch (error) {
    next(error);
  }
}

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.post("/api/auth/register", async (request, response, next) => {
  try {
    if (process.env.NODE_ENV === "production" && !process.env.CRM_SIGNUP_TOKEN) {
      response.status(503).json({ error: "Set CRM_SIGNUP_TOKEN on the API before creating the first account." });
      return;
    }
    if (process.env.CRM_SIGNUP_TOKEN && request.body.signupToken !== process.env.CRM_SIGNUP_TOKEN) {
      response.status(403).json({ error: "The workspace setup code is incorrect." });
      return;
    }
    if (ownerRegistrationInProgress) {
      response.status(409).json({ error: "Workspace setup is already in progress." });
      return;
    }
    ownerRegistrationInProgress = true;
    const data = await readStore();
    if (data.users.length > 0) {
      response.status(409).json({ error: "A workspace owner already exists. Sign in with the owner account." });
      return;
    }
    const name = validateText(request.body.name, "Name", 80);
    const email = validateEmail(request.body.email).toLowerCase();
    const password = request.body.password;
    if (typeof password !== "string" || password.length < 10 || password.length > 128) {
      throw new ValidationError("Password must be between 10 and 128 characters.");
    }
    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = await scrypt(password, salt, 64);
    const user = { id: crypto.randomUUID(), name, email, salt, passwordHash: passwordHash.toString("hex") };
    data.users.push(user);
    const publicUser = await createSession(user, data, response);
    response.status(201).json({ user: publicUser });
  } catch (error) {
    if (error instanceof ValidationError) {
      response.status(400).json({ error: error.message });
      return;
    }
    next(error);
  } finally {
    ownerRegistrationInProgress = false;
  }
});

app.post("/api/auth/login", async (request, response, next) => {
  try {
    const email = validateEmail(request.body.email).toLowerCase();
    if (typeof request.body.password !== "string" || request.body.password.length > 128) {
      throw new ValidationError("Enter your email and password.");
    }
    const data = await readStore();
    const user = data.users.find((item) => item.email === email);
    if (!user) {
      response.status(401).json({ error: "Email or password is incorrect." });
      return;
    }
    const passwordHash = await scrypt(request.body.password, user.salt, 64);
    const storedHash = Buffer.from(user.passwordHash, "hex");
    if (storedHash.length !== passwordHash.length || !crypto.timingSafeEqual(storedHash, passwordHash)) {
      response.status(401).json({ error: "Email or password is incorrect." });
      return;
    }
    const publicUser = await createSession(user, data, response);
    response.json({ user: publicUser });
  } catch (error) {
    if (error instanceof ValidationError) {
      response.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.get("/api/auth/session", async (request, response, next) => {
  try {
    const token = getCookie(request, "crm_session");
    const data = await readStore();
    const expiresAt = token ? data.sessions[sessionKey(token)] : undefined;
    const user = data.users[0];
    if (!user || !expiresAt || expiresAt <= Date.now()) {
      response.status(401).json({ error: "Please sign in to continue." });
      return;
    }
    response.json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/logout", async (request, response, next) => {
  try {
    const token = getCookie(request, "crm_session");
    const data = await readStore();
    if (token) delete data.sessions[sessionKey(token)];
    await writeStore(data);
    clearSessionCookie(response);
    response.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.use("/api", requireSession);

app.get("/api/customers", async (_request, response, next) => {
  try {
    const data = await readStore();
    response.json(data.customers);
  } catch (error) {
    next(error);
  }
});

app.post("/api/customers", async (request, response, next) => {
  try {
    const customer = {
      id: `cus-${crypto.randomUUID()}`,
      ...validateCustomer(request.body),
      status: "Active",
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const data = await readStore();
    data.customers.unshift(customer);
    await writeStore(data);
    response.status(201).json(customer);
  } catch (error) {
    if (error instanceof ValidationError) {
      response.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.put("/api/customers/:id", async (request, response, next) => {
  try {
    const data = await readStore();
    const customer = data.customers.find((item) => item.id === request.params.id);
    if (!customer) {
      response.status(404).json({ error: "Customer not found." });
      return;
    }
    Object.assign(customer, validateCustomer(request.body, customer));
    await writeStore(data);
    response.json(customer);
  } catch (error) {
    if (error instanceof ValidationError) {
      response.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.delete("/api/customers/:id", async (request, response, next) => {
  try {
    const data = await readStore();
    const remaining = data.customers.filter((customer) => customer.id !== request.params.id);
    if (remaining.length === data.customers.length) {
      response.status(404).json({ error: "Customer not found." });
      return;
    }
    data.customers = remaining;
    await writeStore(data);
    response.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.get("/api/invoices", async (_request, response, next) => {
  try {
    const data = await readStore();
    response.json(data.invoices);
  } catch (error) {
    next(error);
  }
});

app.post("/api/invoices", async (request, response, next) => {
  try {
    const { customerId } = request.body;
    if (typeof customerId !== "string") {
      throw new ValidationError("Choose a customer for this invoice.");
    }
    const data = await readStore();
    const customer = data.customers.find((item) => item.id === customerId);
    if (!customer) {
      response.status(400).json({ error: "The selected customer could not be found." });
      return;
    }
    const fields = buildInvoice(request.body, customer, {}, data.settings);
    const invoice = {
      id: `INV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      ...fields,
      status: "Pending",
      issuedAt: new Date().toISOString().slice(0, 10),
      autoEmailEligible: true,
      emailStatus: "pending",
      remindersSent: [],
      reminderAttempts: {},
    };
    data.invoices.unshift(invoice);
    await writeStore(data);
    const emailResult = await sendAutomatedInvoiceEmail(invoice, data.settings);
    const updatedData = await readStore();
    const savedInvoice = updatedData.invoices.find((item) => item.id === invoice.id);
    if (!savedInvoice) {
      throw new Error(`Created invoice ${invoice.id} could not be reloaded after sending its email.`);
    }
    savedInvoice.emailStatus = emailResult.status;
    if (emailResult.status === "sent") savedInvoice.invoiceEmailedAt = new Date().toISOString();
    await writeStore(updatedData);
    response.status(201).json(savedInvoice);
  } catch (error) {
    if (error instanceof ValidationError) {
      response.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.put("/api/invoices/:id", async (request, response, next) => {
  try {
    const data = await readStore();
    const invoice = data.invoices.find((item) => item.id === request.params.id);
    if (!invoice) {
      response.status(404).json({ error: "Invoice not found." });
      return;
    }
    if (typeof request.body.customerId !== "string") {
      throw new ValidationError("Choose a customer for this invoice.");
    }
    const customer = data.customers.find((item) => item.id === request.body.customerId);
    if (!customer) {
      response.status(400).json({ error: "The selected customer could not be found." });
      return;
    }
    const fields = buildInvoice(request.body, customer, invoice, data.settings);
    const status = request.body.status || invoice.status;
    if (!["Pending", "Paid", "Overdue"].includes(status)) {
      throw new ValidationError("Choose a valid invoice status.");
    }
    if (invoice.dueDate !== fields.dueDate) {
      invoice.remindersSent = [];
      invoice.reminderAttempts = {};
    }
    Object.assign(invoice, fields);
    invoice.status = status;
    await writeStore(data);
    response.json(invoice);
  } catch (error) {
    if (error instanceof ValidationError) {
      response.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.delete("/api/invoices/:id", async (request, response, next) => {
  try {
    const data = await readStore();
    const remaining = data.invoices.filter((invoice) => invoice.id !== request.params.id);
    if (remaining.length === data.invoices.length) {
      response.status(404).json({ error: "Invoice not found." });
      return;
    }
    data.invoices = remaining;
    await writeStore(data);
    response.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.patch("/api/invoices/:id/status", async (request, response, next) => {
  try {
    const allowedStatuses = ["Pending", "Paid", "Overdue"];
    if (!allowedStatuses.includes(request.body.status)) {
      response.status(400).json({ error: "Choose a valid invoice status." });
      return;
    }
    const data = await readStore();
    const invoice = data.invoices.find((item) => item.id === request.params.id);
    if (!invoice) {
      response.status(404).json({ error: "Invoice not found." });
      return;
    }
    invoice.status = request.body.status;
    await writeStore(data);
    response.json(invoice);
  } catch (error) {
    next(error);
  }
});

app.get("/api/settings", async (_request, response, next) => {
  try {
    const data = await readStore();
    response.json(data.settings);
  } catch (error) {
    next(error);
  }
});

app.get("/api/email/automation", (_request, response) => {
  response.json({
    configured: emailIsConfigured(),
    invoiceEmails: emailIsConfigured(),
    reminders: "one day before due and once at seven days overdue",
  });
});

app.put("/api/settings", async (request, response, next) => {
  try {
    const brandName = validateText(request.body.brandName, "Brand name", 60);
    const primaryColor = validateText(request.body.primaryColor, "Primary color", 7);
    if (!/^#[0-9a-f]{6}$/i.test(primaryColor)) {
      response.status(400).json({ error: "Brand color must be a six-digit hex color." });
      return;
    }
    const currency = validateText(request.body.currency, "Currency", 3).toUpperCase();
    if (!supportedCurrencies.has(currency)) {
      throw new ValidationError("Choose a supported currency.");
    }
    const logoUrl = typeof request.body.logoUrl === "string" ? request.body.logoUrl.trim().slice(0, 500) : "";
    if (logoUrl && !/^https?:\/\//i.test(logoUrl)) {
      throw new ValidationError("Logo URL must start with http:// or https://.");
    }
    const data = await readStore();
    data.settings = {
      brandName,
      primaryColor,
      logoUrl,
      businessAddress: typeof request.body.businessAddress === "string" ? request.body.businessAddress.trim().slice(0, 160) : "",
      businessCountry: typeof request.body.businessCountry === "string" ? request.body.businessCountry.trim().slice(0, 80) : "",
      currency,
      invoiceFooter: typeof request.body.invoiceFooter === "string"
        ? request.body.invoiceFooter.trim().slice(0, 300)
        : "",
    };
    await writeStore(data);
    response.json(data.settings);
  } catch (error) {
    if (error instanceof ValidationError) {
      response.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error("CRM API error:", error);
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600 ? error.status : 500;
  response.status(status).json({
    error: status === 500 ? "The CRM could not complete that request. Check the API logs." : "The request body could not be processed.",
  });
});

app.listen(port, () => {
  console.log(`CRM API listening on http://localhost:${port}`);
  void checkInvoiceReminders();
});

setInterval(() => {
  void checkInvoiceReminders();
}, 60 * 60 * 1000).unref();
