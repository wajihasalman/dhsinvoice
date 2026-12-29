const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const dataDirectory = path.resolve(process.env.CRM_DATA_DIR || path.join(__dirname, "data"));
const dataFile = path.join(dataDirectory, "store.json");
let initializationPromise;

function daysFromToday(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const initialData = {
  customers: [
    {
      id: "cus-1001",
      name: "Olivia Chen",
      company: "Horizon Studio",
      email: "olivia@horizon.studio",
      phone: "+1 (415) 555-0182",
      status: "Active",
      createdAt: daysFromToday(-76),
    },
    {
      id: "cus-1002",
      name: "Marcus Williams",
      company: "Fieldwork Co.",
      email: "marcus@fieldwork.co",
      phone: "+1 (212) 555-0148",
      status: "Active",
      createdAt: daysFromToday(-49),
    },
    {
      id: "cus-1003",
      name: "Priya Patel",
      company: "Goodkind Market",
      email: "priya@goodkind.market",
      phone: "+1 (312) 555-0193",
      status: "Active",
      createdAt: daysFromToday(-32),
    },
    {
      id: "cus-1004",
      name: "Elliot James",
      company: "Sunday Supply",
      email: "elliot@sundaysupply.com",
      phone: "+1 (646) 555-0127",
      status: "Lead",
      createdAt: daysFromToday(-19),
    },
    {
      id: "cus-1005",
      name: "Sofia Rivera",
      company: "Common Ground",
      email: "sofia@commonground.org",
      phone: "+1 (503) 555-0176",
      status: "Active",
      createdAt: daysFromToday(-11),
    },
  ],
  invoices: [
    {
      id: "INV-2048",
      customerId: "cus-1001",
      customer: "Horizon Studio",
      email: "olivia@horizon.studio",
      amount: 4800,
      currency: "USD",
      status: "Paid",
      dueDate: daysFromToday(-6),
      issuedAt: daysFromToday(-20),
      description: "Brand strategy & identity",
    },
    {
      id: "INV-2047",
      customerId: "cus-1002",
      customer: "Fieldwork Co.",
      email: "marcus@fieldwork.co",
      amount: 2750,
      currency: "USD",
      status: "Pending",
      dueDate: daysFromToday(11),
      issuedAt: daysFromToday(-3),
      description: "Website design — phase 2",
    },
    {
      id: "INV-2046",
      customerId: "cus-1003",
      customer: "Goodkind Market",
      email: "priya@goodkind.market",
      amount: 1200,
      currency: "USD",
      status: "Overdue",
      dueDate: daysFromToday(-4),
      issuedAt: daysFromToday(-34),
      description: "Packaging illustrations",
    },
    {
      id: "INV-2045",
      customerId: "cus-1005",
      customer: "Common Ground",
      email: "sofia@commonground.org",
      amount: 3600,
      currency: "USD",
      status: "Paid",
      dueDate: daysFromToday(-2),
      issuedAt: daysFromToday(-30),
      description: "Campaign creative direction",
    },
  ],
  settings: {
    brandName: "Digital Hub Sol",
    primaryColor: "#5146e5",
    logoUrl: "",
    businessAddress: "",
    businessCountry: "",
    invoiceFooter: "Thank you for your business.",
    currency: "USD",
  },
  users: [],
  sessions: {},
  sentEmails: [],
};

async function ensureStore() {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      await fs.mkdir(dataDirectory, { recursive: true });
      try {
        await fs.access(dataFile);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        try {
          await fs.writeFile(dataFile, `${JSON.stringify(initialData, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
        } catch (writeError) {
          if (writeError.code !== "EEXIST") throw writeError;
        }
      }
    })();
  }
  try {
    await initializationPromise;
  } catch (error) {
    initializationPromise = undefined;
    throw error;
  }
}

async function readStore() {
  await ensureStore();
  const contents = await fs.readFile(dataFile, "utf8");
  const data = JSON.parse(contents);
  if (!Array.isArray(data.users)) data.users = [];
  if (!data.sessions || typeof data.sessions !== "object") data.sessions = {};
  if (!Array.isArray(data.sentEmails)) data.sentEmails = [];
  data.settings = {
    ...initialData.settings,
    ...data.settings,
    brandName: data.settings?.brandName === "Northstar"
      ? "Digital Hub Sol"
      : data.settings?.brandName || initialData.settings.brandName,
    businessAddress: data.settings?.businessAddress || "",
    businessCountry: data.settings?.businessCountry || "",
  };
  data.customers = data.customers.map((customer) => ({
    ...customer,
    address: customer.address || "",
    country: customer.country || "",
    vatEnabled: customer.vatEnabled === true,
    vatRate: Number.isFinite(Number(customer.vatRate)) ? Number(customer.vatRate) : 20,
  }));
  const customersById = new Map(data.customers.map((customer) => [customer.id, customer]));
  data.invoices = data.invoices.map((invoice) => {
    const customer = customersById.get(invoice.customerId);
    const amount = Number(invoice.amount) || 0;
    return {
      ...invoice,
      address: invoice.address || customer?.address || "",
      country: invoice.country || customer?.country || "",
      businessAddress: typeof invoice.businessAddress === "string" ? invoice.businessAddress : data.settings.businessAddress,
      businessCountry: typeof invoice.businessCountry === "string" ? invoice.businessCountry : data.settings.businessCountry,
      vatEnabled: invoice.vatEnabled === true,
      vatRate: Number.isFinite(Number(invoice.vatRate)) ? Number(invoice.vatRate) : 0,
      vatAmount: Number.isFinite(Number(invoice.vatAmount)) ? Number(invoice.vatAmount) : 0,
      totalAmount: Number.isFinite(Number(invoice.totalAmount)) ? Number(invoice.totalAmount) : amount,
      autoEmailEligible: invoice.autoEmailEligible === true,
      emailStatus: invoice.emailStatus || (invoice.autoEmailEligible === true ? "pending" : "not_sent"),
      remindersSent: Array.isArray(invoice.remindersSent) ? invoice.remindersSent : [],
      reminderAttempts: invoice.reminderAttempts && typeof invoice.reminderAttempts === "object"
        ? invoice.reminderAttempts
        : {},
    };
  });
  return data;
}

async function writeStore(data) {
  await ensureStore();
  const temporaryFile = `${dataFile}.${process.pid}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(temporaryFile, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await fs.rename(temporaryFile, dataFile);
}

module.exports = { readStore, writeStore };
