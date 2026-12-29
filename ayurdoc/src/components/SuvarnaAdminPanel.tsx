"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgePercent, CheckCircle2, Loader2, Package, Plus, Save, Trash2, XCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatClinicDateTime, formatMinor } from "@/content/vopd";
import { formatIsoDateToDDMMYYYY } from "@/content/vopd";

type Product = {
  name: string;
  tagline: string | null;
  description: string;
  packLabel: string;
  priceMinor: number;
  strikeMinor: number | null;
  active: boolean;
};

type Coupon = {
  id: number;
  code: string;
  kind: string;
  valueMinor: number | null;
  percent: number | null;
  active: boolean;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
};

type Order = {
  id: number;
  reference: string;
  productName: string;
  packLabel: string;
  quantity: number;
  subtotalMinor: number;
  couponCode: string | null;
  discountMinor: number;
  totalMinor: number;
  customerName: string;
  phone: string;
  email: string;
  childName: string | null;
  childAge: string | null;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  notes: string | null;
  status: string;
  paymentStatus: string;
  payerName: string | null;
  upiReference: string | null;
  rejectionReason: string | null;
  trackingNote: string | null;
  confirmationEmailSentAt: string | null;
  createdAt: string;
};

const STATUS_STYLES: Record<string, string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-900",
  PAYMENT_VERIFICATION_PENDING: "bg-orange-100 text-orange-900",
  CONFIRMED: "bg-emerald-100 text-emerald-900",
  DISPATCHED: "bg-sky-100 text-sky-900",
  DELIVERED: "bg-forest-100 text-forest-900",
  REJECTED: "bg-red-100 text-red-900",
  CANCELLED: "bg-slate-200 text-slate-800",
};

const inputCls = "w-full rounded-xl border border-forest-900/15 bg-white px-3 py-2 text-sm text-forest-950 outline-none focus:border-saffron-500";
const labelCls = "mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-forest-800";

export function SuvarnaAdminPanel() {
  const [product, setProduct] = useState<Product | null>(null);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [upiConfigured, setUpiConfigured] = useState(true);
  const [emailProvider, setEmailProvider] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [selectedRef, setSelectedRef] = useState<string | null>(null);

  const [priceForm, setPriceForm] = useState({ name: "", tagline: "", description: "", packLabel: "", priceRupees: "", strikeRupees: "", active: true });
  const [couponForm, setCouponForm] = useState({ code: "", kind: "fixed" as "fixed" | "percent", valueRupees: "", percent: "", maxUses: "", expiresAt: "" });
  const [trackingDraft, setTrackingDraft] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/suvarna", { cache: "no-store" });
      const data = await response.json();
      if (!data.ok) {
        setNotice(data.error || "Could not load Suvarnaprashan settings.");
        return;
      }
      setProduct(data.product);
      setCoupons(data.coupons ?? []);
      setOrders(data.orders ?? []);
      setUpiConfigured(data.upiConfigured !== false);
      setEmailProvider(data.emailProvider ?? null);
      if (data.product) {
        setPriceForm({
          name: data.product.name ?? "",
          tagline: data.product.tagline ?? "",
          description: data.product.description ?? "",
          packLabel: data.product.packLabel ?? "",
          priceRupees: data.product.priceMinor != null ? String(data.product.priceMinor / 100) : "",
          strikeRupees: data.product.strikeMinor != null ? String(data.product.strikeMinor / 100) : "",
          active: data.product.active !== false,
        });
      }
    } catch {
      setNotice("Network error while loading Suvarnaprashan settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function saveProduct() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/suvarna/product", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: priceForm.name,
          tagline: priceForm.tagline,
          description: priceForm.description,
          packLabel: priceForm.packLabel,
          priceRupees: Number(priceForm.priceRupees),
          strikeRupees: priceForm.strikeRupees === "" ? null : Number(priceForm.strikeRupees),
          active: priceForm.active,
        }),
      });
      const data = await response.json();
      if (!data.ok) throw new Error(data.error || "Could not save.");
      setProduct(data.product);
      setNotice(`Product saved. Customers now see ${data.product.name} at ${formatMinor(data.product.priceMinor, "INR")}.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save the product.");
    } finally {
      setBusy(false);
    }
  }

  async function createCoupon() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/suvarna/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponForm.code,
          kind: couponForm.kind,
          valueRupees: couponForm.kind === "fixed" ? Number(couponForm.valueRupees) : undefined,
          percent: couponForm.kind === "percent" ? Number(couponForm.percent) : undefined,
          maxUses: couponForm.maxUses === "" ? null : Number(couponForm.maxUses),
          expiresAt: couponForm.expiresAt || null,
          active: true,
        }),
      });
      const data = await response.json();
      if (!data.ok) throw new Error(data.error || "Could not create the coupon.");
      setCouponForm({ code: "", kind: "fixed", valueRupees: "", percent: "", maxUses: "", expiresAt: "" });
      setNotice(`Coupon ${data.coupon.code} created.`);
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create the coupon.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleCoupon(coupon: Coupon) {
    setBusy(true);
    try {
      await fetch(`/api/admin/suvarna/coupons/${coupon.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !coupon.active }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function removeCoupon(coupon: Coupon) {
    if (!window.confirm(`Delete coupon ${coupon.code}? Orders already placed keep their discount.`)) return;
    setBusy(true);
    try {
      await fetch(`/api/admin/suvarna/coupons/${coupon.id}`, { method: "DELETE" });
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function orderAction(reference: string, action: string, extra?: Record<string, string>) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/admin/suvarna/orders/${reference}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await response.json();
      if (!data.ok) throw new Error(data.error || "Action failed.");
      setNotice(data.email?.message || data.message || `Order ${reference} updated.`);
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  const selected = orders.find((o) => o.reference === selectedRef) ?? null;
  const pendingCount = orders.filter((o) => o.status === "PAYMENT_VERIFICATION_PENDING").length;

  return (
    <div className="mt-6 space-y-6">
      {notice && (
        <p role="status" className="rounded-xl bg-cream-100 px-4 py-3 text-sm text-forest-900">{notice}</p>
      )}
      {!upiConfigured && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          UPI is not configured (VOPD_UPI_ID / VOPD_UPI_NAME missing) — customers will be asked to WhatsApp the clinic for the payment QR.
        </p>
      )}
      {!emailProvider && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          No email provider configured (RESEND_API_KEY or SMTP) — order confirmation emails cannot be sent until one is set.
        </p>
      )}
      {loading && (
        <p className="flex items-center gap-2 text-sm text-forest-700"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
      )}

      {/* Product & price */}
      <section className="rounded-2xl border border-forest-900/10 bg-white p-5">
        <h2 className="flex items-center gap-2 font-display text-[19px] text-forest-950">
          <Package className="h-5 w-5 text-saffron-700" /> Product & price — shown on /suvarnaprashan
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Product name</label>
            <input className={inputCls} value={priceForm.name} onChange={(e) => setPriceForm((f) => ({ ...f, name: e.target.value }))} />
          </div>
          <div>
            <label className={labelCls}>Pack label</label>
            <input className={inputCls} value={priceForm.packLabel} onChange={(e) => setPriceForm((f) => ({ ...f, packLabel: e.target.value }))} placeholder="10 ml bottle • 1 monthly course" />
          </div>
          <div>
            <label className={labelCls}>Tagline</label>
            <input className={inputCls} value={priceForm.tagline} onChange={(e) => setPriceForm((f) => ({ ...f, tagline: e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Selling price (₹) *</label>
              <input className={inputCls} inputMode="decimal" value={priceForm.priceRupees} onChange={(e) => setPriceForm((f) => ({ ...f, priceRupees: e.target.value }))} placeholder="1499" />
            </div>
            <div>
              <label className={labelCls}>MRP (₹, optional)</label>
              <input className={inputCls} inputMode="decimal" value={priceForm.strikeRupees} onChange={(e) => setPriceForm((f) => ({ ...f, strikeRupees: e.target.value }))} placeholder="1999" />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Description</label>
            <textarea className={inputCls} rows={3} value={priceForm.description} onChange={(e) => setPriceForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
          <label className="flex items-center gap-2 text-sm text-forest-900">
            <input type="checkbox" checked={priceForm.active} onChange={(e) => setPriceForm((f) => ({ ...f, active: e.target.checked }))} className="h-4 w-4 accent-forest-900" />
            Ordering active (uncheck to pause orders)
          </label>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void saveProduct()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-forest-950 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" /> Save product & price
        </button>
        {product && (
          <p className="mt-3 text-[12.5px] text-forest-700">
            Live now: <strong>{product.name}</strong> at <strong>{formatMinor(product.priceMinor, "INR")}</strong>
            {product.strikeMinor ? ` (MRP ${formatMinor(product.strikeMinor, "INR")})` : ""} · {product.active ? "ordering active" : "ordering paused"}
          </p>
        )}
      </section>

      {/* Coupons */}
      <section className="rounded-2xl border border-forest-900/10 bg-white p-5">
        <h2 className="flex items-center gap-2 font-display text-[19px] text-forest-950">
          <BadgePercent className="h-5 w-5 text-saffron-700" /> Coupons
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelCls}>Code</label>
            <input className={cn(inputCls, "uppercase")} value={couponForm.code} onChange={(e) => setCouponForm((f) => ({ ...f, code: e.target.value }))} placeholder="FIRST100" />
          </div>
          <div>
            <label className={labelCls}>Type</label>
            <select className={inputCls} value={couponForm.kind} onChange={(e) => setCouponForm((f) => ({ ...f, kind: e.target.value as "fixed" | "percent" }))}>
              <option value="fixed">Flat ₹ off</option>
              <option value="percent">Percentage off</option>
            </select>
          </div>
          {couponForm.kind === "fixed" ? (
            <div>
              <label className={labelCls}>Discount (₹)</label>
              <input className={inputCls} inputMode="decimal" value={couponForm.valueRupees} onChange={(e) => setCouponForm((f) => ({ ...f, valueRupees: e.target.value }))} placeholder="100" />
            </div>
          ) : (
            <div>
              <label className={labelCls}>Discount (%)</label>
              <input className={inputCls} inputMode="numeric" value={couponForm.percent} onChange={(e) => setCouponForm((f) => ({ ...f, percent: e.target.value }))} placeholder="10" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Max uses</label>
              <input className={inputCls} inputMode="numeric" value={couponForm.maxUses} onChange={(e) => setCouponForm((f) => ({ ...f, maxUses: e.target.value }))} placeholder="∞" />
            </div>
            <div>
              <label className={labelCls}>Expires</label>
              <input className={inputCls} type="date" value={couponForm.expiresAt} onChange={(e) => setCouponForm((f) => ({ ...f, expiresAt: e.target.value }))} />
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={busy || !couponForm.code.trim()}
          onClick={() => void createCoupon()}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-forest-950 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Add coupon
        </button>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-forest-900/10 text-forest-700">
                <th className="py-2 pr-3 font-semibold">Code</th>
                <th className="py-2 pr-3 font-semibold">Discount</th>
                <th className="py-2 pr-3 font-semibold">Used</th>
                <th className="py-2 pr-3 font-semibold">Expires</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((coupon) => (
                <tr key={coupon.id} className="border-b border-forest-900/5">
                  <td className="py-2 pr-3 font-mono font-semibold">{coupon.code}</td>
                  <td className="py-2 pr-3">{coupon.kind === "percent" ? `${coupon.percent}% off` : `${formatMinor(coupon.valueMinor ?? 0, "INR")} off`}</td>
                  <td className="py-2 pr-3">{coupon.usedCount}{coupon.maxUses ? ` / ${coupon.maxUses}` : ""}</td>
                  <td className="py-2 pr-3">{coupon.expiresAt ? formatIsoDateToDDMMYYYY(coupon.expiresAt) : "—"}</td>
                  <td className="py-2 pr-3">
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", coupon.active ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-700")}>
                      {coupon.active ? "Active" : "Off"}
                    </span>
                  </td>
                  <td className="py-2">
                    <button type="button" disabled={busy} onClick={() => void toggleCoupon(coupon)} className="mr-2 text-[12px] font-semibold text-forest-900 underline">
                      {coupon.active ? "Deactivate" : "Activate"}
                    </button>
                    <button type="button" disabled={busy} onClick={() => void removeCoupon(coupon)} className="inline-flex items-center gap-1 text-[12px] font-semibold text-red-700 underline">
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
              {coupons.length === 0 && (
                <tr><td colSpan={6} className="py-3 text-forest-700">No coupons yet — add one above (e.g. FIRST100 for ₹100 off).</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Orders */}
      <section className="rounded-2xl border border-forest-900/10 bg-white p-5">
        <h2 className="font-display text-[19px] text-forest-950">
          Orders {pendingCount > 0 && <span className="ml-2 rounded-full bg-orange-100 px-2.5 py-0.5 text-[12px] font-bold text-orange-900">{pendingCount} awaiting verification</span>}
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-forest-900/10 text-forest-700">
                <th className="py-2 pr-3 font-semibold">Reference</th>
                <th className="py-2 pr-3 font-semibold">Placed</th>
                <th className="py-2 pr-3 font-semibold">Customer</th>
                <th className="py-2 pr-3 font-semibold">Qty</th>
                <th className="py-2 pr-3 font-semibold">Total</th>
                <th className="py-2 pr-3 font-semibold">Coupon</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold">View</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-forest-900/5">
                  <td className="py-2 pr-3 font-mono text-[12px] font-semibold">{order.reference}</td>
                  <td className="py-2 pr-3 whitespace-nowrap">{formatClinicDateTime(order.createdAt)}</td>
                  <td className="py-2 pr-3">{order.customerName}<span className="block text-[11px] text-forest-700">{order.phone}</span></td>
                  <td className="py-2 pr-3">{order.quantity}</td>
                  <td className="py-2 pr-3 font-semibold">{formatMinor(order.totalMinor, "INR")}</td>
                  <td className="py-2 pr-3">{order.couponCode ? `${order.couponCode} (−${formatMinor(order.discountMinor, "INR")})` : "—"}</td>
                  <td className="py-2 pr-3">
                    <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-bold", STATUS_STYLES[order.status] ?? "bg-slate-100 text-slate-800")}>{order.status.replaceAll("_", " ")}</span>
                  </td>
                  <td className="py-2">
                    <button type="button" onClick={() => setSelectedRef(selectedRef === order.reference ? null : order.reference)} className="rounded-full border border-forest-900/20 px-3 py-1 text-[11.5px] font-semibold">
                      {selectedRef === order.reference ? "Close" : "Open"}
                    </button>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr><td colSpan={8} className="py-3 text-forest-700">No orders yet. Share /suvarnaprashan with customers to receive orders here.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {selected && (
          <div className="mt-4 rounded-2xl border border-forest-900/10 bg-cream-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-[15px] font-bold text-forest-950">{selected.reference}</h3>
              <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", STATUS_STYLES[selected.status] ?? "bg-slate-100 text-slate-800")}>
                {selected.status.replaceAll("_", " ")} · {selected.paymentStatus}
              </span>
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
              {([
                ["Customer", `${selected.customerName} · ${selected.phone}`],
                ["Email", selected.email],
                ["Child", selected.childName ? `${selected.childName}${selected.childAge ? ` (${selected.childAge})` : ""}` : "—"],
                ["Address", [selected.addressLine1, selected.addressLine2, selected.landmark, `${selected.city}, ${selected.state} — ${selected.pincode}`].filter(Boolean).join(", ")],
                ["Product", `${selected.productName} (${selected.packLabel}) × ${selected.quantity}`],
                ["Subtotal", formatMinor(selected.subtotalMinor, "INR")],
                ["Coupon", selected.couponCode ? `${selected.couponCode} (−${formatMinor(selected.discountMinor, "INR")})` : "—"],
                ["Total", formatMinor(selected.totalMinor, "INR")],
                ["Payer / UTR", selected.upiReference ? `${selected.payerName || "—"} · ${selected.upiReference}` : "Not submitted"],
                ["Confirmation email", selected.confirmationEmailSentAt ? `Sent ${formatClinicDateTime(selected.confirmationEmailSentAt)}` : "Not sent"],
                ["Notes", selected.notes || "—"],
              ] as [string, string][]).map(([key, value]) => (
                <div key={key} className="flex gap-2">
                  <dt className="min-w-[130px] text-forest-700">{key}</dt>
                  <dd className="font-medium text-forest-950">{value}</dd>
                </div>
              ))}
            </dl>

            {selected.status === "PAYMENT_VERIFICATION_PENDING" && (
              <p className="mt-3">
                <a className="text-[12.5px] font-semibold text-forest-900 underline" href={`/api/admin/suvarna/orders/${selected.reference}/screenshot`} target="_blank" rel="noopener noreferrer">
                  View payment screenshot (if uploaded)
                </a>
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {selected.status === "PAYMENT_VERIFICATION_PENDING" && (
                <>
                  <button type="button" disabled={busy} onClick={() => void orderAction(selected.reference, "verify")} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50">
                    <CheckCircle2 className="h-4 w-4" /> Verify payment — confirm order & email customer
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const reason = window.prompt("Reason for rejecting this payment (shared internally):") || "";
                      void orderAction(selected.reference, "reject", { reason });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-red-700 px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
                  >
                    <XCircle className="h-4 w-4" /> Reject payment
                  </button>
                </>
              )}
              {selected.status === "CONFIRMED" && (
                <span className="flex flex-wrap items-center gap-2">
                  <input
                    className="w-64 rounded-xl border border-forest-900/15 bg-white px-3 py-2 text-[13px]"
                    placeholder="Courier / tracking note (optional)"
                    value={trackingDraft}
                    onChange={(e) => setTrackingDraft(e.target.value)}
                  />
                  <button type="button" disabled={busy} onClick={() => void orderAction(selected.reference, "dispatch", { trackingNote: trackingDraft })} className="rounded-full bg-sky-700 px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50">
                    Mark dispatched
                  </button>
                  <button type="button" disabled={busy} onClick={() => void orderAction(selected.reference, "resend-confirmation")} className="rounded-full border border-forest-900/20 px-4 py-2 text-[12.5px] font-semibold text-forest-900 disabled:opacity-50">
                    Resend confirmation email
                  </button>
                </span>
              )}
              {selected.status === "DISPATCHED" && (
                <>
                  <button type="button" disabled={busy} onClick={() => void orderAction(selected.reference, "deliver")} className="rounded-full bg-forest-950 px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50">
                    Mark delivered
                  </button>
                  <button type="button" disabled={busy} onClick={() => void orderAction(selected.reference, "resend-confirmation")} className="rounded-full border border-forest-900/20 px-4 py-2 text-[12.5px] font-semibold text-forest-900 disabled:opacity-50">
                    Resend confirmation email
                  </button>
                </>
              )}
              {["PENDING_PAYMENT", "PAYMENT_VERIFICATION_PENDING", "CONFIRMED"].includes(selected.status) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(`Cancel order ${selected.reference}?`)) void orderAction(selected.reference, "cancel");
                  }}
                  className="rounded-full border border-red-200 px-4 py-2 text-[12.5px] font-semibold text-red-700 disabled:opacity-50"
                >
                  Cancel order
                </button>
              )}
            </div>
            {selected.trackingNote && <p className="mt-3 text-[12.5px] text-forest-700">Tracking: {selected.trackingNote}</p>}
            {selected.rejectionReason && <p className="mt-2 text-[12.5px] text-red-700">Rejection: {selected.rejectionReason}</p>}
          </div>
        )}
      </section>
    </div>
  );
}
