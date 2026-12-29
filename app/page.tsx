"use client";

import {
  ArrowDown,
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  CircleHelp,
  Download,
  FileText,
  LayoutDashboard,
  LogOut,
  LockKeyhole,
  MapPin,
  Pencil,
  Plus,
  Search,
  Settings,
  Sparkles,
  UsersRound,
  WalletCards,
  X,
  Trash2,
} from "lucide-react";
import { jsPDF } from "jspdf";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Customer = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  country: string;
  vatEnabled: boolean;
  vatRate: number;
  status: "Active" | "Lead";
  createdAt: string;
};

type Invoice = {
  id: string;
  customerId: string;
  customer: string;
  email: string;
  amount: number;
  vatEnabled: boolean;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  currency: string;
  status: "Paid" | "Pending" | "Overdue";
  dueDate: string;
  issuedAt: string;
  description: string;
  address: string;
  country: string;
  businessAddress: string;
  businessCountry: string;
  emailStatus?: "pending" | "sent" | "failed" | "not_configured" | "not_sent";
};

type Branding = {
  brandName: string;
  primaryColor: string;
  logoUrl: string;
  businessAddress: string;
  businessCountry: string;
  invoiceFooter: string;
  currency: string;
};

type SessionUser = { id: string; name: string; email: string };
type PageId = "Overview" | "Customers" | "Invoices" | "Settings";
type ModalType = "customer" | "invoice" | null;

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const currencies = [
  { code: "USD", name: "US Dollar", symbol: "$" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "GBP", name: "British Pound", symbol: "£" },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$" },
  { code: "AUD", name: "Australian Dollar", symbol: "A$" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥" },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR" },
  { code: "AED", name: "UAE Dirham", symbol: "AED" },
  { code: "BHD", name: "Bahraini Dinar", symbol: "BHD" },
];

const countryOptions = [
  "Afghanistan",
  "Albania",
  "Algeria",
  "Andorra",
  "Angola",
  "Antigua and Barbuda",
  "Argentina",
  "Armenia",
  "Australia",
  "Austria",
  "Azerbaijan",
  "Bahamas",
  "Bahrain",
  "Bangladesh",
  "Barbados",
  "Belarus",
  "Belgium",
  "Belize",
  "Benin",
  "Bhutan",
  "Bolivia",
  "Bosnia and Herzegovina",
  "Botswana",
  "Brazil",
  "Brunei",
  "Bulgaria",
  "Burkina Faso",
  "Burundi",
  "Cabo Verde",
  "Cambodia",
  "Cameroon",
  "Canada",
  "Central African Republic",
  "Chad",
  "Chile",
  "China",
  "Colombia",
  "Comoros",
  "Congo",
  "Costa Rica",
  "Cote d'Ivoire",
  "Croatia",
  "Cuba",
  "Cyprus",
  "Czechia",
  "Democratic Republic of the Congo",
  "Denmark",
  "Djibouti",
  "Dominica",
  "Dominican Republic",
  "Ecuador",
  "Egypt",
  "El Salvador",
  "Equatorial Guinea",
  "Eritrea",
  "Estonia",
  "Eswatini",
  "Ethiopia",
  "Fiji",
  "Finland",
  "France",
  "Gabon",
  "Gambia",
  "Georgia",
  "Germany",
  "Ghana",
  "Greece",
  "Grenada",
  "Guatemala",
  "Guinea",
  "Guinea-Bissau",
  "Guyana",
  "Haiti",
  "Honduras",
  "Hungary",
  "Iceland",
  "India",
  "Indonesia",
  "Iran",
  "Iraq",
  "Ireland",
  "Israel",
  "Italy",
  "Jamaica",
  "Japan",
  "Jordan",
  "Kazakhstan",
  "Kenya",
  "Kiribati",
  "Kuwait",
  "Kyrgyzstan",
  "Laos",
  "Latvia",
  "Lebanon",
  "Lesotho",
  "Liberia",
  "Libya",
  "Liechtenstein",
  "Lithuania",
  "Luxembourg",
  "Madagascar",
  "Malawi",
  "Malaysia",
  "Maldives",
  "Mali",
  "Malta",
  "Marshall Islands",
  "Mauritania",
  "Mauritius",
  "Mexico",
  "Micronesia",
  "Moldova",
  "Monaco",
  "Mongolia",
  "Montenegro",
  "Morocco",
  "Mozambique",
  "Myanmar",
  "Namibia",
  "Nauru",
  "Nepal",
  "Netherlands",
  "New Zealand",
  "Nicaragua",
  "Niger",
  "Nigeria",
  "North Korea",
  "North Macedonia",
  "Norway",
  "Oman",
  "Pakistan",
  "Palau",
  "Palestine",
  "Panama",
  "Papua New Guinea",
  "Paraguay",
  "Peru",
  "Philippines",
  "Poland",
  "Portugal",
  "Qatar",
  "Romania",
  "Russia",
  "Rwanda",
  "Saint Kitts and Nevis",
  "Saint Lucia",
  "Saint Vincent and the Grenadines",
  "Samoa",
  "San Marino",
  "Sao Tome and Principe",
  "Saudi Arabia",
  "Senegal",
  "Serbia",
  "Seychelles",
  "Sierra Leone",
  "Singapore",
  "Slovakia",
  "Slovenia",
  "Solomon Islands",
  "Somalia",
  "South Africa",
  "South Korea",
  "South Sudan",
  "Spain",
  "Sri Lanka",
  "Sudan",
  "Suriname",
  "Sweden",
  "Switzerland",
  "Syria",
  "Tajikistan",
  "Tanzania",
  "Thailand",
  "Timor-Leste",
  "Togo",
  "Tonga",
  "Trinidad and Tobago",
  "Tunisia",
  "Turkey",
  "Turkmenistan",
  "Tuvalu",
  "Uganda",
  "Ukraine",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
  "Uruguay",
  "Uzbekistan",
  "Vanuatu",
  "Vatican City",
  "Venezuela",
  "Vietnam",
  "Yemen",
  "Zambia",
  "Zimbabwe",
];

function CountrySelect({ name, value }: { name: string; value: string }) {
  const hasSavedCustomValue = value !== "" && !countryOptions.includes(value);

  return (
    <select name={name} defaultValue={value}>
      <option value="">Select a country</option>
      {hasSavedCustomValue && <option value={value}>{value}</option>}
      {countryOptions.map((country) => <option key={country} value={country}>{country}</option>)}
    </select>
  );
}

const navigation: { name: PageId; icon: typeof LayoutDashboard }[] = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Customers", icon: UsersRound },
  { name: "Invoices", icon: FileText },
];

const initialBranding: Branding = {
  brandName: "Digital Hub Sol",
  primaryColor: "#5146e5",
  logoUrl: "",
  businessAddress: "",
  businessCountry: "",
  invoiceFooter: "Thank you for your business.",
  currency: "USD",
};

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (response.status === 401 && !url.endsWith("/auth/session") && typeof window !== "undefined") {
      window.dispatchEvent(new Event("crm:session-expired"));
    }
    throw new ApiError(body.error || `Request failed (${response.status}).`, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

function formatMoney(value: number, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

function roundMoney(value: number, currency: string) {
  const fractionDigits = new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const scale = 10 ** fractionDigits;
  return Math.round((value + Number.EPSILON) * scale) / scale;
}

function formatDate(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}><span />{status}</span>;
}

export default function Home() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    const expireSession = () => setUser(null);
    window.addEventListener("crm:session-expired", expireSession);
    return () => window.removeEventListener("crm:session-expired", expireSession);
  }, []);

  useEffect(() => {
    api<{ user: SessionUser }>("/api/auth/session")
      .then(({ user: sessionUser }) => setUser(sessionUser))
      .catch((error) => {
        if (!(error instanceof ApiError && error.status === 401)) {
          setSessionError(error instanceof Error ? error.message : "The CRM API could not be reached.");
        }
      })
      .finally(() => setCheckingSession(false));
  }, []);

  if (checkingSession) {
    return <div className="auth-loading"><div className="loading-spinner" />Checking your workspace…</div>;
  }
  if (!user) {
    return <AuthScreen initialError={sessionError} onAuthenticated={setUser} />;
  }
  return <Workspace user={user} onSignOut={() => setUser(null)} />;
}

function Workspace({ user, onSignOut }: { user: SessionUser; onSignOut: () => void }) {
  const [page, setPage] = useState<PageId>("Overview");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [branding, setBranding] = useState<Branding>(initialBranding);
  const [emailAutomationConfigured, setEmailAutomationConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<ModalType>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setApiError("");
    try {
      const [nextCustomers, nextInvoices, nextBranding, emailAutomation] = await Promise.all([
        api<Customer[]>("/api/customers"),
        api<Invoice[]>("/api/invoices"),
        api<Branding>("/api/settings"),
        api<{ configured: boolean }>("/api/email/automation"),
      ]);
      setCustomers(nextCustomers);
      setInvoices(nextInvoices);
      setBranding(nextBranding);
      setEmailAutomationConfigured(emailAutomation.configured);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onSignOut();
        return;
      }
      setApiError(error instanceof Error ? error.message : "The CRM API could not be reached.");
    } finally {
      setLoading(false);
    }
  }, [onSignOut]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const currency = branding.currency || "USD";
  const activeCustomers = customers.filter((customer) => customer.status === "Active").length;
  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return customers.filter((customer) =>
      !term || [customer.name, customer.company, customer.email].some((value) => value.toLowerCase().includes(term)),
    );
  }, [customers, search]);
  const filteredInvoices = useMemo(() => {
    const term = search.trim().toLowerCase();
    return invoices.filter((invoice) =>
      !term || [invoice.id, invoice.customer, invoice.description].some((value) => value.toLowerCase().includes(term)),
    );
  }, [invoices, search]);

  const selectedCurrencyInvoices = invoices.filter((invoice) => invoice.currency === currency);
  const totalPaid = selectedCurrencyInvoices
    .filter((invoice) => invoice.status === "Paid")
    .reduce((sum, invoice) => sum + invoice.totalAmount, 0);
  const outstanding = selectedCurrencyInvoices
    .filter((invoice) => invoice.status !== "Paid")
    .reduce((sum, invoice) => sum + invoice.totalAmount, 0);
  const paidCount = selectedCurrencyInvoices.filter((invoice) => invoice.status === "Paid").length;
  const paidPercent = selectedCurrencyInvoices.length ? Math.round((paidCount / selectedCurrencyInvoices.length) * 100) : 0;

  function openCustomerForm(customer: Customer | null = null) {
    setEditingCustomer(customer);
    setEditingInvoice(null);
    setModal("customer");
  }

  function openInvoiceForm(invoice: Invoice | null = null) {
    setEditingInvoice(invoice);
    setEditingCustomer(null);
    setModal("invoice");
  }

  function closeModal() {
    setModal(null);
    setEditingCustomer(null);
    setEditingInvoice(null);
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const editing = editingCustomer;
    try {
      const customer = await api<Customer>(editing ? `/api/customers/${encodeURIComponent(editing.id)}` : "/api/customers", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      setCustomers((current) => editing
        ? current.map((item) => item.id === customer.id ? customer : item)
        : [customer, ...current]);
      closeModal();
      setNotice(editing ? "Customer changes saved." : "Customer added to your workspace.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save customer.");
    } finally {
      setBusy(false);
    }
  }

  async function saveInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const editing = editingInvoice;
    try {
      const invoice = await api<Invoice>(editing ? `/api/invoices/${encodeURIComponent(editing.id)}` : "/api/invoices", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify({ ...Object.fromEntries(form.entries()), currency: editing?.currency ?? currency }),
      });
      setInvoices((current) => editing
        ? current.map((item) => item.id === invoice.id ? invoice : item)
        : [invoice, ...current]);
      closeModal();
      const message = editing
        ? `${invoice.id} updated successfully.`
        : invoice.emailStatus === "sent"
          ? `${invoice.id} created and emailed to ${invoice.email}.`
          : invoice.emailStatus === "not_configured"
            ? `${invoice.id} saved. Configure SMTP to send invoices automatically.`
            : invoice.emailStatus === "failed"
              ? `${invoice.id} saved, but its email could not be sent. Check the API logs.`
              : `${invoice.id} created successfully.`;
      setNotice(message);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save invoice.");
    } finally {
      setBusy(false);
    }
  }

  async function removeCustomer(customer: Customer) {
    if (!window.confirm(`Remove ${customer.name} from your customers?`)) return;
    try {
      await api<void>(`/api/customers/${encodeURIComponent(customer.id)}`, { method: "DELETE" });
      setCustomers((current) => current.filter((item) => item.id !== customer.id));
      setNotice("Customer removed. Existing invoices keep their billing details.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not remove customer.");
    }
  }

  async function removeInvoice(invoice: Invoice) {
    if (!window.confirm(`Delete invoice ${invoice.id}? This cannot be undone.`)) return;
    try {
      await api<void>(`/api/invoices/${encodeURIComponent(invoice.id)}`, { method: "DELETE" });
      setInvoices((current) => current.filter((item) => item.id !== invoice.id));
      setNotice(`${invoice.id} deleted.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not delete invoice.");
    }
  }

  async function updateInvoiceStatus(invoice: Invoice, status: Invoice["status"]) {
    try {
      const updated = await api<Invoice>(`/api/invoices/${encodeURIComponent(invoice.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setInvoices((current) => current.map((item) => item.id === invoice.id ? updated : item));
      setNotice(`${invoice.id} marked ${status.toLowerCase()}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not update invoice.");
    }
  }

  async function saveBranding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const saved = await api<Branding>("/api/settings", {
        method: "PUT",
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      setBranding(saved);
      setNotice("Your brand settings have been saved.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save your brand settings.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      await api<void>("/api/auth/logout", { method: "POST" });
      onSignOut();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  async function downloadInvoice(invoice: Invoice) {
    const doc = new jsPDF();
    const accent = branding.primaryColor || "#5146e5";
    const rgb = accent.match(/[a-f\d]{2}/gi)?.map((part) => parseInt(part, 16)) ?? [81, 70, 229];
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.rect(0, 0, 210, 55, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.text(branding.brandName || "Digital Hub Sol", 18, 22);
    const businessAddress = [invoice.businessAddress, invoice.businessCountry].filter(Boolean).join(", ");
    if (businessAddress) {
      doc.setFontSize(8);
      doc.text(doc.splitTextToSize(businessAddress, 145).slice(0, 2), 18, 30);
    }
    doc.setFontSize(11);
    doc.text("INVOICE", 192, 24, { align: "right" });
    doc.text(invoice.id, 192, 33, { align: "right" });
    doc.setTextColor(38, 42, 59);
    doc.setFontSize(12);
    doc.text("BILL TO", 18, 67);
    doc.setFontSize(11);
    doc.text(invoice.customer, 18, 76);
    const customerAddress = [invoice.address, invoice.country].filter(Boolean).join(", ");
    doc.text(invoice.email, 18, 84);
    if (customerAddress) doc.text(customerAddress, 18, 92);
    doc.text(`Issued ${formatDate(invoice.issuedAt)}`, 192, 76, { align: "right" });
    doc.text(`Due ${formatDate(invoice.dueDate)}`, 192, 84, { align: "right" });
    doc.setDrawColor(225, 227, 236);
    doc.line(18, customerAddress ? 108 : 101, 192, customerAddress ? 108 : 101);
    doc.setFontSize(10);
    doc.setTextColor(120, 124, 142);
    const rowStart = customerAddress ? 119 : 112;
    doc.text("DESCRIPTION", 18, rowStart);
    doc.text("AMOUNT", 192, rowStart, { align: "right" });
    doc.setTextColor(38, 42, 59);
    doc.setFontSize(12);
    doc.text(invoice.description, 18, rowStart + 12);
    doc.text(formatMoney(invoice.amount, invoice.currency), 192, rowStart + 12, { align: "right" });
    doc.setFontSize(10);
    doc.text("Subtotal", 142, rowStart + 34);
    doc.text(formatMoney(invoice.amount, invoice.currency), 192, rowStart + 34, { align: "right" });
    if (invoice.vatEnabled && invoice.vatAmount > 0) {
      doc.text(`VAT (${invoice.vatRate}%)`, 142, rowStart + 44);
      doc.text(formatMoney(invoice.vatAmount, invoice.currency), 192, rowStart + 44, { align: "right" });
    }
    doc.line(18, rowStart + 51, 192, rowStart + 51);
    doc.setFontSize(15);
    doc.text("Total due", 142, rowStart + 65);
    doc.text(formatMoney(invoice.totalAmount, invoice.currency), 192, rowStart + 65, { align: "right" });
    doc.setFontSize(10);
    doc.setTextColor(120, 124, 142);
    doc.text(branding.invoiceFooter || "Thank you for your business.", 18, 274);
    doc.save(`${invoice.id}.pdf`);
  }

  return (
    <div className="app-shell" style={{ "--brand": branding.primaryColor } as React.CSSProperties}>
      <aside className="sidebar">
        <button className="brand-lockup" onClick={() => setPage("Overview")} aria-label="Go to overview">
          {branding.logoUrl
            ? <img className="brand-image" src={branding.logoUrl} alt="" />
            : <span className="brand-mark"><Sparkles size={18} strokeWidth={2.2} /></span>}
          <span className="brand-name">{branding.brandName || "Digital Hub Sol"}<small>CLIENT WORKSPACE</small></span>
        </button>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map(({ name, icon: Icon }) => (
            <button key={name} className={`nav-item ${page === name ? "active" : ""}`} onClick={() => { setPage(name); setSearch(""); }}>
              <Icon size={18} strokeWidth={1.8} /><span>{name}</span>
              {name === "Invoices" && <span className="nav-count">{invoices.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon"><Sparkles size={16} /></div>
            <strong>A little more room?</strong>
            <p>Keep all your client work in one place.</p>
            <button onClick={() => setPage("Settings")}>Explore settings <ArrowUpRight size={14} /></button>
          </div>
          <button className={`nav-item ${page === "Settings" ? "active" : ""}`} onClick={() => setPage("Settings")}>
            <Settings size={18} strokeWidth={1.8} /><span>Settings</span>
          </button>
          <div className="profile-row">
            <div className="profile-avatar">{initials(user.name)}</div>
            <span className="profile-text"><strong>{user.name}</strong><small>Workspace owner</small></span>
            <button className="profile-logout" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{page}</strong></div>
          <div className="topbar-actions">
            <label className="search-field">
              <Search size={16} />
              <input aria-label="Search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search anything..." />
              <kbd>⌘ K</kbd>
            </label>
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button>
            <div className="topbar-divider" />
            <button className="help-button" onClick={() => setNotice("Need a hand? Add your support email in Settings.")}><CircleHelp size={17} /> Help</button>
          </div>
        </header>

        <div className="content">
          {apiError && <div className="error-banner"><span>{apiError} Start the API with <code>npm run dev</code>.</span><button onClick={() => { setLoading(true); void loadData(); }}>Retry</button></div>}
          {loading ? <div className="loading-state"><div className="loading-spinner" />Loading your workspace…</div> : (
            <>
              {page === "Overview" && <Dashboard
                customers={customers} invoices={invoices} currency={currency} totalPaid={totalPaid} outstanding={outstanding}
                activeCustomers={activeCustomers} paidPercent={paidPercent} formatMoney={formatMoney} onCreateInvoice={() => setModal("invoice")}
                        onViewInvoices={() => setPage("Invoices")} onViewCustomers={() => setPage("Customers")} onDownload={downloadInvoice}
              />}
              {page === "Customers" && <CustomersPage
                customers={filteredCustomers} search={search} onCreate={() => openCustomerForm()} onEdit={openCustomerForm} onRemove={removeCustomer}
              />}
              {page === "Invoices" && <InvoicesPage
                invoices={filteredInvoices} currency={currency} onCreate={() => openInvoiceForm()} onEdit={openInvoiceForm} onDelete={removeInvoice} onDownload={downloadInvoice} onUpdateStatus={updateInvoiceStatus}
              />}
              {page === "Settings" && <SettingsPage branding={branding} busy={busy} automationConfigured={emailAutomationConfigured} onSave={saveBranding} />}
            </>
          )}
        </div>
      </main>

      {modal && <Modal title={modal === "customer" ? (editingCustomer ? "Edit customer" : "Add a customer") : (editingInvoice ? `Edit ${editingInvoice.id}` : "Create an invoice")} onClose={closeModal}>
        {modal === "customer"
          ? <CustomerForm key={editingCustomer?.id || "new"} customer={editingCustomer} busy={busy} onSubmit={saveCustomer} onClose={closeModal} />
          : <InvoiceForm key={editingInvoice?.id || "new"} invoice={editingInvoice} customers={customers} currency={currency} busy={busy} onSubmit={saveInvoice} onClose={closeModal} />}
      </Modal>}
      {notice && <div className="toast" role="status"><Check size={17} />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}
    </div>
  );
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function Dashboard({
  customers, invoices, currency, totalPaid, outstanding, activeCustomers, paidPercent, formatMoney,
  onCreateInvoice, onViewInvoices, onViewCustomers, onDownload,
}: {
  customers: Customer[]; invoices: Invoice[]; currency: string; totalPaid: number; outstanding: number;
  activeCustomers: number; paidPercent: number; formatMoney: (value: number, currency?: string) => string;
  onCreateInvoice: () => void; onViewInvoices: () => void; onViewCustomers: () => void; onDownload: (invoice: Invoice) => void;
}) {
  const recent = invoices.slice(0, 4);
  const today = new Date();
  const monthLabel = today.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }).toUpperCase();
  const greeting = today.getHours() < 12 ? "Good morning" : today.getHours() < 18 ? "Good afternoon" : "Good evening";
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - 5 + index, 1);
    const monthInvoices = invoices.filter((invoice) => {
      const issued = new Date(`${invoice.issuedAt}T12:00:00`);
      return invoice.currency === currency && invoice.status === "Paid"
        && issued.getFullYear() === date.getFullYear() && issued.getMonth() === date.getMonth();
    });
    const amount = monthInvoices.reduce((sum, invoice) => sum + invoice.amount, 0);
    return { label: date.toLocaleDateString("en-US", { month: "short" }), amount };
  });
  const chartMaximum = Math.max(...months.map((month) => month.amount), 1);
  const chartScale = Math.ceil(chartMaximum / 3);
  return (
    <>
      <PageHeading eyebrow={monthLabel} title={`${greeting}, Jamie ✨`} description="Here’s what’s happening with your business today."
        action={<button className="button-primary heading-action" onClick={onCreateInvoice}><Plus size={17} /> New invoice</button>} />
      <div className="metric-grid">
        <MetricCard title="Total collected" value={formatMoney(totalPaid, currency)} change="Paid invoices" icon={<WalletCards size={18} />} tone="purple" foot="in your workspace" />
        <MetricCard title="Outstanding" value={formatMoney(outstanding, currency)} change={`${invoices.filter((invoice) => invoice.status !== "Paid").length} invoices`} icon={<ArrowDownLeft size={18} />} tone="peach" foot="awaiting payment" />
        <MetricCard title="Active customers" value={String(activeCustomers).padStart(2, "0")} change="Active" icon={<UsersRound size={18} />} tone="green" foot="across your workspace" />
        <MetricCard title="Invoices paid" value={`${paidPercent}%`} change="By status" icon={<Check size={18} />} tone="blue" foot="of invoices marked paid" />
      </div>
      <div className="dashboard-grid">
        <section className="panel revenue-panel">
          <div className="panel-heading"><div><h2>Revenue overview</h2><p>A little progress, every month.</p></div>
            <span className="select-button">{currency}</span></div>
          <div className="chart-summary"><strong>{formatMoney(totalPaid, currency)}</strong><span className="positive-change">{paidPercent}% paid</span><small>collected to date</small></div>
          <div className="chart-area">
            <div className="chart-y-labels"><span>{formatMoney(chartScale * 3, currency)}</span><span>{formatMoney(chartScale * 2, currency)}</span><span>{formatMoney(chartScale, currency)}</span><span>{formatMoney(0, currency)}</span></div>
            <div className="chart-bars" aria-label="Monthly revenue chart">
              <div className="chart-gridlines"><i /><i /><i /><i /></div>
              {months.map((month) => <div className="bar-column" key={month.label} title={`${month.label}: ${formatMoney(month.amount, currency)}`}><div className="chart-bar" style={{ height: `${Math.max(4, month.amount / (chartScale * 3) * 100)}%` }} /><span>{month.label}</span></div>)}
            </div>
          </div>
          <div className="chart-legend"><span><i className="legend-dot" /> Paid invoices</span><span>Last 6 months</span></div>
        </section>
        <section className="panel focus-panel">
          <div className="panel-heading"><div><h2>Your focus</h2><p>Small things worth a look.</p></div><span className="focus-sparkle"><Sparkles size={16} /></span></div>
          <div className="focus-card focus-card-warm"><span className="focus-card-icon"><CalendarDays size={17} /></span><div><strong>{invoices.filter((invoice) => invoice.status === "Overdue").length} invoice{invoices.filter((invoice) => invoice.status === "Overdue").length === 1 ? "" : "s"} need a nudge</strong><p>A friendly reminder can go a long way.</p></div><button onClick={onViewInvoices} aria-label="View invoices"><ArrowUpRight size={16} /></button></div>
          <div className="focus-card focus-card-cool"><span className="focus-card-icon"><UsersRound size={17} /></span><div><strong>Keep your pipeline moving</strong><p>{customers.filter((customer) => customer.status === "Lead").length} lead{customers.filter((customer) => customer.status === "Lead").length === 1 ? "" : "s"} ready for a follow-up.</p></div><button onClick={onViewCustomers} aria-label="View customers"><ArrowUpRight size={16} /></button></div>
          <div className="tip-card"><Sparkles size={15} /><span><strong>Little tip</strong> — Add your logo in settings to make every invoice feel like yours.</span></div>
        </section>
      </div>
      <section className="panel recent-panel">
        <div className="panel-heading"><div><h2>Recent invoices</h2><p>Your latest billing activity.</p></div><button className="text-button" onClick={onViewInvoices}>View all <ArrowUpRight size={15} /></button></div>
        <InvoiceTable invoices={recent} onDownload={onDownload} onUpdateStatus={() => {}} compact />
      </section>
    </>
  );
}

function MetricCard({ title, value, change, icon, tone, foot }: { title: string; value: string; change: string; icon: React.ReactNode; tone: string; foot: string }) {
  return <section className="metric-card"><div className="metric-top"><span className={`metric-icon ${tone}`}>{icon}</span><span className="metric-change">{change}</span></div><div className="metric-title">{title}</div><div className="metric-value">{value}</div><div className="metric-foot">{foot}</div></section>;
}

function InvoiceTable({ invoices, onDownload, onUpdateStatus, onEdit, onDelete, compact = false }: {
  invoices: Invoice[];
  onDownload: (invoice: Invoice) => void;
  onUpdateStatus: (invoice: Invoice, status: Invoice["status"]) => void;
  onEdit?: (invoice: Invoice) => void;
  onDelete?: (invoice: Invoice) => void;
  compact?: boolean;
}) {
  if (invoices.length === 0) return <div className="empty-table"><FileText size={22} /><strong>No invoices just yet</strong><span>Create your first invoice and it’ll show up here.</span></div>;
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>INVOICE</th><th>CUSTOMER</th><th>ISSUED</th><th>DUE DATE</th><th>TOTAL</th><th>STATUS</th><th aria-label="Actions" /></tr></thead>
    <tbody>{invoices.map((invoice) => <tr key={invoice.id}>
      <td><span className="invoice-id">{invoice.id}</span><small className="table-subtext">{invoice.description}</small></td>
      <td><span className="customer-cell">{invoice.customer}</span></td>
      <td>{formatDate(invoice.issuedAt)}</td><td>{formatDate(invoice.dueDate)}</td>
      <td className="amount-cell">{formatMoney(invoice.totalAmount, invoice.currency)}<small className="table-subtext">{invoice.vatEnabled ? `Includes ${formatMoney(invoice.vatAmount, invoice.currency)} VAT` : "No VAT"}</small></td>
      <td>{compact ? <StatusBadge status={invoice.status} /> : <select className={`inline-status status-${invoice.status.toLowerCase()}`} value={invoice.status} onChange={(event) => onUpdateStatus(invoice, event.target.value as Invoice["status"])} aria-label={`Update status for ${invoice.id}`}><option>Pending</option><option>Paid</option><option>Overdue</option></select>}</td>
      <td><div className="row-actions">{!compact && <><button className="table-action" onClick={() => onEdit?.(invoice)} title="Edit invoice" aria-label={`Edit ${invoice.id}`}><Pencil size={15} /></button><button className="table-action delete-action" onClick={() => onDelete?.(invoice)} title="Delete invoice" aria-label={`Delete ${invoice.id}`}><Trash2 size={15} /></button></>}<button className="table-action" onClick={() => onDownload(invoice)} title="Download invoice PDF" aria-label={`Download ${invoice.id} as PDF`}><Download size={15} /></button></div></td>
    </tr>)}</tbody></table></div>;
}

function CustomersPage({ customers, search, onCreate, onEdit, onRemove }: {
  customers: Customer[];
  search: string;
  onCreate: () => void;
  onEdit: (customer: Customer) => void;
  onRemove: (customer: Customer) => void;
}) {
  return <>
    <PageHeading eyebrow="YOUR PEOPLE" title="Customers" description="Good relationships make good work. Keep yours close."
      action={<button className="button-primary heading-action" onClick={onCreate}><Plus size={17} /> Add customer</button>} />
    <div className="customer-stats"><div><UsersRound size={18} /><strong>{customers.length}</strong><span>{search ? "matching customers" : "total customers"}</span></div><div><span className="customer-stat-dot active-dot" /><strong>{customers.filter((customer) => customer.status === "Active").length}</strong><span>active relationships</span></div><div><span className="customer-stat-dot lead-dot" /><strong>{customers.filter((customer) => customer.status === "Lead").length}</strong><span>in your pipeline</span></div></div>
    <section className="panel list-panel"><div className="panel-heading"><div><h2>All customers</h2><p>A lovely bunch to work with.</p></div><span className="table-count">{customers.length} people</span></div>
      {customers.length === 0 ? <div className="empty-table"><UsersRound size={22} /><strong>{search ? "No matches found" : "Your customer list is ready"}</strong><span>{search ? "Try another name, company, or email." : "Add your first customer to get started."}</span></div> :
        <div className="table-scroll"><table className="data-table"><thead><tr><th>CUSTOMER</th><th>COMPANY</th><th>EMAIL</th><th>ADDRESS</th><th>COUNTRY</th><th>VAT</th><th>STATUS</th><th>ADDED</th><th /></tr></thead><tbody>
          {customers.map((customer, index) => <tr key={customer.id}><td><div className="person-cell"><span className={`person-avatar avatar-${index % 5}`}>{initials(customer.name)}</span><span className="person-name">{customer.name}</span></div></td><td className="company-cell">{customer.company}</td><td><span className="email-link">{customer.email}</span></td><td className="address-cell">{customer.address || "—"}</td><td>{customer.country || "—"}</td><td>{customer.vatEnabled ? <span className="vat-badge">VAT {customer.vatRate}%</span> : <span className="no-vat-label">No VAT</span>}</td><td><StatusBadge status={customer.status} /></td><td>{formatDate(customer.createdAt)}</td><td><div className="row-actions"><button className="table-action" title="Edit customer" aria-label={`Edit ${customer.name}`} onClick={() => onEdit(customer)}><Pencil size={15} /></button><button className="table-action delete-action" title="Delete customer" aria-label={`Delete ${customer.name}`} onClick={() => onRemove(customer)}><Trash2 size={15} /></button></div></td></tr>)}
        </tbody></table></div>}
    </section>
  </>;
}

function InvoicesPage({ invoices, currency, onCreate, onEdit, onDelete, onDownload, onUpdateStatus }: {
  invoices: Invoice[];
  currency: string;
  onCreate: () => void;
  onEdit: (invoice: Invoice) => void;
  onDelete: (invoice: Invoice) => void;
  onDownload: (invoice: Invoice) => void;
  onUpdateStatus: (invoice: Invoice, status: Invoice["status"]) => void;
}) {
  const currencyInvoices = invoices.filter((invoice) => invoice.currency === currency);
  const collected = currencyInvoices.filter((invoice) => invoice.status === "Paid").reduce((sum, invoice) => sum + invoice.totalAmount, 0);
  const due = currencyInvoices.filter((invoice) => invoice.status !== "Paid").reduce((sum, invoice) => sum + invoice.totalAmount, 0);
  return <>
    <PageHeading eyebrow="MONEY, MADE SIMPLE" title="Invoices" description="Create and track invoices, then download a branded PDF."
      action={<button className="button-primary heading-action" onClick={onCreate}><Plus size={17} /> New invoice</button>} />
    <div className="invoice-summary-row"><div className="invoice-summary-card"><span>Collected ({currency})</span><strong>{formatMoney(collected, currency)}</strong><small><ArrowDown size={13} /> From paid invoices</small></div><div className="invoice-summary-card"><span>Awaiting ({currency})</span><strong>{formatMoney(due, currency)}</strong><small><CalendarDays size={13} /> Pending & overdue</small></div><div className="invoice-summary-card"><span>Invoices sent</span><strong>{invoices.length}</strong><small><FileText size={13} /> All currencies</small></div></div>
    <section className="panel list-panel"><div className="panel-heading"><div><h2>All invoices</h2><p>Looking after the details, so you don’t have to.</p></div><span className="table-count">{invoices.length} invoices</span></div>
      <InvoiceTable invoices={invoices} onDownload={onDownload} onUpdateStatus={onUpdateStatus} onEdit={onEdit} onDelete={onDelete} /></section>
  </>;
}

function SettingsPage({ branding, busy, automationConfigured, onSave }: {
  branding: Branding;
  busy: boolean;
  automationConfigured: boolean;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return <>
    <PageHeading eyebrow="MAKE IT YOURS" title="Settings" description="A few little details to make this space feel like home." />
    <div className="settings-layout">
      <form className="panel settings-panel" onSubmit={onSave}>
        <div className="settings-section-heading"><span className="settings-section-icon"><Sparkles size={17} /></span><div><h2>Your brand</h2><p>Your name, color, and footer customize PDFs; your logo appears in the workspace.</p></div></div>
        <div className="form-stack settings-fields">
          <label>Business name<input name="brandName" required maxLength={60} defaultValue={branding.brandName} placeholder="Your business name" /></label>
          <label>Business address <span className="optional">(optional; printed on invoices)</span><textarea name="businessAddress" maxLength={160} rows={2} defaultValue={branding.businessAddress} placeholder="Street address, city, postal code" /></label>
          <label>Business country <span className="optional">(optional)</span><CountrySelect name="businessCountry" value={branding.businessCountry} /></label>
          <label>Logo URL <span className="optional">(optional, publicly accessible image)</span><input name="logoUrl" type="url" defaultValue={branding.logoUrl} placeholder="https://example.com/logo.png" /></label>
          <label>Invoice footer<textarea name="invoiceFooter" rows={3} maxLength={300} defaultValue={branding.invoiceFooter} placeholder="A little note at the bottom of your invoices" /></label>
          <div className="form-row settings-last-row"><label>Brand color<div className="color-input-wrap"><input name="primaryColor" type="color" defaultValue={branding.primaryColor} /><span>{branding.primaryColor}</span></div></label>
            <label>Default currency<select name="currency" defaultValue={branding.currency}>{currencies.map((item) => <option key={item.code} value={item.code}>{item.code} — {item.name}</option>)}</select></label></div>
          <div className="settings-submit"><span>Changes are saved to this workspace.</span><button className="button-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
        </div>
      </form>
      <aside className="settings-aside"><div className="panel brand-preview"><span className="preview-label">LIVE PREVIEW</span><div className="preview-brand">{branding.logoUrl ? <img src={branding.logoUrl} alt="" /> : <span className="brand-mark"><Sparkles size={18} /></span>}<strong>{branding.brandName || "Your business"}</strong></div><small className="preview-business-address">{[branding.businessAddress, branding.businessCountry].filter(Boolean).join(", ") || "Business address appears on your invoices"}</small><div className="preview-rule" /><div className="preview-invoice-label">INVOICE <span>#INV-0001</span></div><div className="preview-lines"><i /><i /><i /></div><div className="preview-total"><span>Total due</span><strong>{formatMoney(1250, branding.currency)}</strong></div><div className="preview-accent" style={{ backgroundColor: branding.primaryColor }} /></div>
        <div className="settings-hint"><CircleHelp size={17} /><span><strong>Make it yours.</strong> Your brand color appears on your invoice PDFs and throughout the app.</span></div>
        <div className={`automation-card ${automationConfigured ? "automation-on" : "automation-off"}`}><div className="automation-card-heading"><span className="automation-status-dot" /><strong>Automatic invoice emails</strong></div><p>{automationConfigured ? "SMTP is configured. New invoices are emailed automatically with a PDF attached." : "Add SMTP settings to .env to email new invoices automatically."}</p><small>Reminders: 1 day before due, then once at 7 days overdue.</small></div>
      </aside>
    </div>
  </>;
}

function CustomerForm({ customer, busy, onSubmit, onClose }: {
  customer: Customer | null;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  const [vatEnabled, setVatEnabled] = useState(customer?.vatEnabled ?? false);
  const [vatRate, setVatRate] = useState(customer?.vatRate ?? 20);
  return <form onSubmit={onSubmit} className="form-stack">
    <div className="form-row">
      <label>Full name<input name="name" required maxLength={180} defaultValue={customer?.name ?? ""} placeholder="e.g. Alex Morgan" autoFocus /></label>
      <label>Company<input name="company" required maxLength={180} defaultValue={customer?.company ?? ""} placeholder="e.g. Acme Studio" /></label>
    </div>
    <label>Email address<input name="email" type="email" required maxLength={254} defaultValue={customer?.email ?? ""} placeholder="alex@company.com" /></label>
    <label>Phone <span className="optional">(optional)</span><input name="phone" maxLength={40} defaultValue={customer?.phone ?? ""} placeholder="+1 (555) 000-0000" /></label>
    <label>Address <span className="optional">(optional)</span><textarea name="address" maxLength={500} rows={2} defaultValue={customer?.address ?? ""} placeholder="Street address, city, postal code" /></label>
    <label>Country <span className="optional">(optional)</span><CountrySelect name="country" value={customer?.country ?? ""} /></label>
    <div className="vat-preference">
      <label className="checkbox-label"><input type="checkbox" name="vatEnabled" value="true" checked={vatEnabled} onChange={(event) => setVatEnabled(event.target.checked)} /><span>Apply VAT to this customer’s new invoices</span></label>
      {vatEnabled && <label className="vat-rate-field">Default VAT rate<input name="vatRate" type="number" min="0" max="100" step="0.01" required value={vatRate} onChange={(event) => setVatRate(Number(event.target.value))} /></label>}
      {vatEnabled && <p>New invoices use this rate by default. You can adjust VAT on each invoice.</p>}
    </div>
    <div className="modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button className="button-primary" disabled={busy}>{busy ? "Saving…" : customer ? "Save customer" : "Add customer"}</button></div>
  </form>;
}

function InvoiceForm({ invoice, customers, currency, busy, onSubmit, onClose }: {
  invoice: Invoice | null;
  customers: Customer[];
  currency: string;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}) {
  const initialCustomer = customers.find((customer) => customer.id === invoice?.customerId) ?? customers[0];
  const [customerId, setCustomerId] = useState(initialCustomer?.id ?? "");
  const [vatEnabled, setVatEnabled] = useState(invoice?.vatEnabled ?? initialCustomer?.vatEnabled ?? false);
  const [vatRate, setVatRate] = useState(invoice?.vatRate ?? initialCustomer?.vatRate ?? 20);
  const [amount, setAmount] = useState(invoice?.amount.toString() ?? "");
  const selectedCustomer = customers.find((customer) => customer.id === customerId);
  const subtotal = Number(amount) || 0;
  const tax = vatEnabled ? roundMoney(subtotal * vatRate / 100, invoice?.currency ?? currency) : 0;
  return <form onSubmit={onSubmit} className="form-stack">
    <label>Customer<select name="customerId" required value={customerId} onChange={(event) => {
      const nextCustomer = customers.find((customer) => customer.id === event.target.value);
      setCustomerId(event.target.value);
      if (nextCustomer) {
        setVatEnabled(nextCustomer.vatEnabled);
        setVatRate(nextCustomer.vatRate);
      }
    }}><option value="" disabled>Select a customer</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.company} — {customer.name}</option>)}</select></label>
    {selectedCustomer?.address && <div className="invoice-customer-address"><MapPin size={14} /><span>{selectedCustomer.address}{selectedCustomer.country ? `, ${selectedCustomer.country}` : ""}</span></div>}
    <label>Description<input name="description" required maxLength={180} defaultValue={invoice?.description ?? ""} placeholder="What are you billing for?" autoFocus /></label>
    <div className="form-row"><label>Subtotal ({invoice?.currency ?? currency})<input name="amount" type="number" min="0.001" max="1000000000" step={(invoice?.currency ?? currency) === "BHD" ? "0.001" : "0.01"} required value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" /></label>
      <label>Due date<input name="dueDate" type="date" defaultValue={invoice?.dueDate ?? ""} /></label></div>
    <div className="vat-preference invoice-vat">
      <label className="checkbox-label"><input type="checkbox" name="vatEnabled" value="true" checked={vatEnabled} onChange={(event) => setVatEnabled(event.target.checked)} /><span>Apply VAT</span></label>
      {vatEnabled && <label className="vat-rate-field">VAT rate (%)<input name="vatRate" type="number" min="0" max="100" step="0.01" required value={vatRate} onChange={(event) => setVatRate(Number(event.target.value))} /></label>}
      {invoice && <label className="invoice-status-field">Status<select name="status" defaultValue={invoice.status}><option>Pending</option><option>Paid</option><option>Overdue</option></select></label>}
    </div>
    <div className="invoice-total-preview"><span>Subtotal <strong>{formatMoney(subtotal, invoice?.currency ?? currency)}</strong></span>{vatEnabled && <span>VAT ({vatRate}%) <strong>{formatMoney(tax, invoice?.currency ?? currency)}</strong></span>}<span className="total-preview-grand">Total due <strong>{formatMoney(subtotal + tax, invoice?.currency ?? currency)}</strong></span></div>
    <div className="modal-actions"><button type="button" className="button-secondary" onClick={onClose}>Cancel</button><button className="button-primary" disabled={busy || customers.length === 0}>{busy ? "Saving…" : invoice ? "Save changes" : "Create invoice"}</button></div>
    {customers.length === 0 && <p className="form-footnote">Add a customer first to create an invoice.</p>}
  </form>;
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-heading"><div className="modal-heading"><h2 id="modal-heading">{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>{children}</section></div>;
}

function AuthScreen({ initialError, onAuthenticated }: { initialError: string; onAuthenticated: (user: SessionUser) => void }) {
  const [registering, setRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ user: SessionUser }>(registering ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(form.entries())),
      });
      onAuthenticated(result.user);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page">
    <section className="auth-card">
      <div className="auth-brand"><span className="brand-mark"><Sparkles size={19} /></span><span>Digital Hub Sol<small>YOUR CLIENT WORKSPACE</small></span></div>
      <div className="auth-heading"><span className="auth-icon"><LockKeyhole size={18} /></span><div className="eyebrow">{registering ? "FIRST-TIME SETUP" : "WELCOME BACK"}</div><h1>{registering ? "Create your workspace" : "Sign in to Digital Hub Sol"}</h1><p>{registering ? "Set up the owner account to get started." : "Your clients and projects are right where you left them."}</p></div>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <form className="form-stack auth-form" onSubmit={submit}>
        {registering && <label>Your name<input name="name" required maxLength={80} autoComplete="name" placeholder="Jamie Davis" /></label>}
        <label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@company.com" /></label>
        <label>Password<input name="password" type="password" required minLength={registering ? 10 : 1} maxLength={128} autoComplete={registering ? "new-password" : "current-password"} placeholder={registering ? "At least 10 characters" : "Your password"} /></label>
        {registering && <label>Workspace setup code <span className="optional">(if configured by your administrator)</span><input name="signupToken" type="password" autoComplete="off" placeholder="Enter setup code" /></label>}
        <button className="button-primary auth-submit" disabled={busy}>{busy ? "One moment…" : registering ? "Create owner account" : "Sign in"}<ArrowUpRight size={15} /></button>
      </form>
      <div className="auth-toggle">{registering ? "Already set up?" : "Setting up Digital Hub Sol for the first time?"}<button onClick={() => { setRegistering(!registering); setError(""); }}>{registering ? "Sign in" : "Create owner account"}</button></div>
      <div className="auth-footer"><LockKeyhole size={13} /> Your workspace is private to its owner.</div>
    </section>
    <div className="auth-aside"><div className="auth-aside-orb orb-one" /><div className="auth-aside-orb orb-two" /><div className="auth-aside-content"><Sparkles size={22} /><h2>Make room for<br />the good work.</h2><p>Your people, projects, and payments — all moving in the same direction.</p><div className="auth-testimonial"><div className="testimonial-avatars"><span>OC</span><span>MW</span><span>PP</span></div><div>Made for people who care<br /><strong>about their work.</strong></div></div></div></div>
  </main>;
}
