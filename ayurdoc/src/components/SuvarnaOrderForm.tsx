"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  BadgePercent,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
  Truck,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { SITE } from "@/content/site";
import { formatMinor } from "@/content/vopd";

type Product = {
  name: string;
  tagline: string | null;
  description: string;
  packLabel: string;
  priceMinor: number;
  strikeMinor: number | null;
  active: boolean;
};

type UpiConfig = {
  configured: boolean;
  beneficiaryName: string;
  upiId: string;
  qrImagePath: string;
  demo: boolean;
  instructions: string[];
};

type AppliedCoupon = { code: string; label: string; discountMinor: number };

type CreatedOrder = {
  reference: string;
  status: string;
  paymentStatus: string;
  productName: string;
  quantity: number;
  subtotalMinor: number;
  discountMinor: number;
  couponCode: string | null;
  couponError: string | null;
  totalMinor: number;
  currency: string;
};

const STEPS = ["Your details", "Review & coupon", "Payment", "Done"];

const inputCls = (invalid?: boolean) =>
  cn(
    "w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14px] text-forest-950 outline-none transition placeholder:text-forest-900/35 focus:border-saffron-500 focus:ring-2 focus:ring-saffron-500/25",
    invalid ? "border-red-400" : "border-forest-900/15"
  );
const labelCls = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-forest-800";

export function SuvarnaOrderForm({ initialReference }: { initialReference?: string }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [upi, setUpi] = useState<UpiConfig | null>(null);
  const [orderingAvailable, setOrderingAvailable] = useState(true);
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    customerName: "",
    phone: "",
    email: "",
    childName: "",
    childAge: "",
    addressLine1: "",
    addressLine2: "",
    landmark: "",
    city: "",
    state: "",
    pincode: "",
    notes: "",
    quantity: 1,
    website: "", // honeypot
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);

  const [created, setCreated] = useState<CreatedOrder | null>(null);
  const [creating, setCreating] = useState(false);

  const [payment, setPayment] = useState({ payerName: "", upiReference: "" });
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [payErrors, setPayErrors] = useState<Record<string, string>>({});
  const [payBusy, setPayBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const set = (key: keyof typeof form, value: string | number) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const subtotal = useMemo(() => (product ? product.priceMinor * form.quantity : 0), [product, form.quantity]);
  const previewDiscount = coupon ? Math.min(coupon.discountMinor, subtotal) : 0;
  const previewTotal = Math.max(0, subtotal - previewDiscount);

  const applyCoupon = useCallback(
    async (code: string, quantity: number) => {
      const trimmed = code.trim().toUpperCase();
      if (!trimmed) return;
      setCouponBusy(true);
      setCouponMsg("");
      try {
        const response = await fetch("/api/suvarna/coupon", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: trimmed, quantity }),
        });
        const data = await response.json();
        if (!response.ok || !data.ok) {
          setCoupon(null);
          setCouponMsg(data.error || "That coupon could not be applied.");
          return;
        }
        setCoupon({ code: data.coupon.code, label: data.coupon.label, discountMinor: data.coupon.discountMinor });
        setCouponMsg(`Coupon ${data.coupon.code} applied — you save ${formatMinor(data.coupon.discountMinor, "INR")}.`);
      } catch {
        setCouponMsg("Could not check that coupon. Please try again.");
      } finally {
        setCouponBusy(false);
      }
    },
    []
  );

  // Re-price the coupon when quantity changes so the preview never goes stale.
  // Guarded by the last priced "code:quantity" key so applying a coupon (which
  // updates state) never retriggers itself.
  const pricedKeyRef = useRef("");
  useEffect(() => {
    if (!coupon) return;
    const key = `${coupon.code}:${form.quantity}`;
    if (pricedKeyRef.current === key) return;
    const timer = setTimeout(() => {
      pricedKeyRef.current = key;
      void applyCoupon(coupon.code, form.quantity);
    }, 0);
    return () => clearTimeout(timer);
  }, [coupon, form.quantity, applyCoupon]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/suvarna/config", { cache: "no-store" });
        const data = await response.json();
        if (cancelled) return;
        setProduct(data.product ?? null);
        setUpi(data.upi ?? null);
        setOrderingAvailable(Boolean(data.orderingAvailable));

        if (initialReference) {
          const statusRes = await fetch(`/api/suvarna/orders/${initialReference}`, { cache: "no-store" });
          const statusData = await statusRes.json().catch(() => null);
          if (!cancelled && statusData?.ok) {
            const o = statusData.order;
            setCreated({
              reference: o.reference,
              status: o.status,
              paymentStatus: o.paymentStatus,
              productName: o.productName,
              quantity: o.quantity,
              subtotalMinor: o.subtotalMinor,
              discountMinor: o.discountMinor,
              couponCode: o.couponCode,
              couponError: null,
              totalMinor: o.totalMinor,
              currency: o.currency,
            });
            if (o.status === "PENDING_PAYMENT") setStep(2);
            else {
              setSubmitted(o.paymentStatus === "SUBMITTED" || o.paymentStatus === "VERIFIED");
              setStep(3);
            }
          }
        }
      } catch {
        if (!cancelled) setOrderingAvailable(false);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialReference]);

  function validateDetails(): boolean {
    const e: Record<string, string> = {};
    if (form.customerName.trim().length < 2) e.customerName = "Please enter your full name.";
    if (!/^[+\d][\d\s\-()]{6,18}$/.test(form.phone.trim())) e.phone = "Please enter a valid mobile number.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = "Please enter a valid email — the confirmation is sent there.";
    if (form.addressLine1.trim().length < 6) e.addressLine1 = "Please enter your house / street address.";
    if (!form.city.trim()) e.city = "Please enter your city.";
    if (!form.state.trim()) e.state = "Please enter your state.";
    if (!/^\d{6}$/.test(form.pincode.trim())) e.pincode = "Please enter a valid 6-digit PIN code.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function placeOrder() {
    setFormError("");
    setCreating(true);
    try {
      const response = await fetch("/api/suvarna/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, couponCode: coupon?.code || undefined }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        if (data.errors) {
          setErrors(data.errors);
          setStep(0);
          setFormError("Please fix the highlighted fields.");
        } else {
          setFormError(data.error || "Could not place your order. Please try again.");
        }
        return;
      }
      setCreated(data as CreatedOrder);
      if (data.totalMinor === 0 || data.status === "CONFIRMED") {
        setSubmitted(true);
        setStep(3);
      } else {
        setStep(2);
      }
    } catch {
      setFormError("Network error. Please check your connection and try again.");
    } finally {
      setCreating(false);
    }
  }

  async function submitPayment() {
    if (!created) return;
    const e: Record<string, string> = {};
    if (payment.payerName.trim().length < 2) e.payerName = "Enter the name of the person who paid.";
    if (payment.upiReference.trim().length < 6) e.upiReference = "Enter the UPI transaction reference (UTR).";
    setPayErrors(e);
    if (Object.keys(e).length) return;

    setPayBusy(true);
    setFormError("");
    try {
      const fd = new FormData();
      fd.set("payerName", payment.payerName);
      fd.set("upiReference", payment.upiReference);
      if (screenshot) fd.set("screenshot", screenshot);
      const response = await fetch(`/api/suvarna/orders/${created.reference}/payment`, { method: "POST", body: fd });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        if (data.errors) setPayErrors(data.errors);
        else setFormError(data.error || "Could not save the payment details.");
        return;
      }
      setSubmitted(true);
      setStep(3);
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setPayBusy(false);
    }
  }

  const waShare = `https://wa.me/?text=${encodeURIComponent(
    `Namaste! You can order Suvarnaprashan drops from Dr. Priyanka Likhar's clinic here: ${typeof window !== "undefined" ? window.location.origin : ""}/suvarnaprashan`
  )}`;
  const waClinic = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(
    created ? `Namaste, I have a question about my Suvarnaprashan order ${created.reference}.` : "Namaste, I have a question about ordering Suvarnaprashan."
  )}`;

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-forest-700">
        <Loader2 className="h-5 w-5 animate-spin text-saffron-600" /> Loading order details…
      </div>
    );
  }

  if (!orderingAvailable || !product) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
        Online ordering is currently unavailable. Please WhatsApp the clinic at{" "}
        <a className="font-semibold underline" href={waClinic} target="_blank" rel="noopener noreferrer">
          {SITE.phoneDisplay}
        </a>{" "}
        to order Suvarnaprashan.
      </div>
    );
  }

  return (
    <div>
      {/* Stepper */}
      <ol className="mb-6 grid grid-cols-4 gap-1.5" aria-label="Order progress">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={step === i ? "step" : undefined}
            className={cn(
              "rounded-xl px-2 py-2 text-center text-[11px] font-semibold sm:text-[12px]",
              i < step || (step === 3 && submitted)
                ? "bg-forest-950 text-saffron-300"
                : i === step
                  ? "bg-saffron-500/20 text-forest-950 ring-1 ring-saffron-500/50"
                  : "bg-cream-100 text-forest-700/60"
            )}
          >
            {label}
          </li>
        ))}
      </ol>

      {formError && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-800">
          {formError}
        </p>
      )}

      {/* STEP 1 — details + address */}
      {step === 0 && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="sv-name">Your full name *</label>
              <input id="sv-name" className={inputCls(Boolean(errors.customerName))} value={form.customerName} onChange={(e) => set("customerName", e.target.value)} autoComplete="name" placeholder="e.g. Priya Sharma" />
              {errors.customerName && <p className="mt-1 text-xs text-red-600">{errors.customerName}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-phone">Mobile number (WhatsApp) *</label>
              <input id="sv-phone" className={inputCls(Boolean(errors.phone))} value={form.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" inputMode="tel" placeholder="10-digit mobile number" />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="sv-email">Email address *</label>
            <input id="sv-email" type="email" className={inputCls(Boolean(errors.email))} value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" placeholder="Your order confirmation is sent here" />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="sv-child">Child&apos;s name (for dose note)</label>
              <input id="sv-child" className={inputCls()} value={form.childName} onChange={(e) => set("childName", e.target.value)} placeholder="Optional" />
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-age">Child&apos;s age</label>
              <input id="sv-age" className={inputCls()} value={form.childAge} onChange={(e) => set("childAge", e.target.value)} placeholder="e.g. 4 years" />
            </div>
          </div>

          <fieldset className="space-y-4 rounded-2xl border border-forest-900/10 bg-cream-100/50 p-4">
            <legend className="flex items-center gap-1.5 px-1 text-[12px] font-bold uppercase tracking-[0.12em] text-forest-900">
              <Truck className="h-4 w-4 text-saffron-700" /> Delivery address
            </legend>
            <div>
              <label className={labelCls} htmlFor="sv-addr1">House no. / street / area *</label>
              <input id="sv-addr1" className={inputCls(Boolean(errors.addressLine1))} value={form.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} autoComplete="street-address" placeholder="e.g. 42, MG Road, Near…" />
              {errors.addressLine1 && <p className="mt-1 text-xs text-red-600">{errors.addressLine1}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="sv-addr2">Apartment / locality</label>
                <input id="sv-addr2" className={inputCls()} value={form.addressLine2} onChange={(e) => set("addressLine2", e.target.value)} />
              </div>
              <div>
                <label className={labelCls} htmlFor="sv-landmark">Landmark</label>
                <input id="sv-landmark" className={inputCls()} value={form.landmark} onChange={(e) => set("landmark", e.target.value)} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className={labelCls} htmlFor="sv-city">City *</label>
                <input id="sv-city" className={inputCls(Boolean(errors.city))} value={form.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" />
                {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city}</p>}
              </div>
              <div>
                <label className={labelCls} htmlFor="sv-state">State *</label>
                <input id="sv-state" className={inputCls(Boolean(errors.state))} value={form.state} onChange={(e) => set("state", e.target.value)} autoComplete="address-level1" />
                {errors.state && <p className="mt-1 text-xs text-red-600">{errors.state}</p>}
              </div>
              <div>
                <label className={labelCls} htmlFor="sv-pin">PIN code *</label>
                <input id="sv-pin" className={inputCls(Boolean(errors.pincode))} value={form.pincode} onChange={(e) => set("pincode", e.target.value)} autoComplete="postal-code" inputMode="numeric" maxLength={6} placeholder="452001" />
                {errors.pincode && <p className="mt-1 text-xs text-red-600">{errors.pincode}</p>}
              </div>
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="sv-qty">Quantity (bottles)</label>
              <select id="sv-qty" className={inputCls()} value={form.quantity} onChange={(e) => set("quantity", Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>{n} bottle{n > 1 ? "s" : ""}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-notes">Anything we should know?</label>
              <input id="sv-notes" className={inputCls()} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Optional note for the clinic" />
            </div>
          </div>
          <input type="text" name="website" value={form.website} onChange={(e) => set("website", e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />

          <button
            type="button"
            onClick={() => {
              if (validateDetails()) setStep(1);
            }}
            className="w-full rounded-full bg-forest-950 px-6 py-3.5 text-sm font-semibold text-cream-50 transition hover:bg-forest-900"
          >
            Continue to review →
          </button>
        </div>
      )}

      {/* STEP 2 — review + coupon */}
      {step === 1 && (
        <div className="space-y-4">
          <dl className="divide-y divide-forest-900/10 rounded-2xl border border-forest-900/10 bg-white p-4 text-[13.5px]">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Product</dt>
              <dd className="text-right font-medium text-forest-950">{product.name}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Pack</dt>
              <dd className="text-right text-forest-950">{product.packLabel}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Deliver to</dt>
              <dd className="text-right text-forest-950">
                {form.customerName} · {form.phone}
                <span className="block text-[12px] text-forest-700">
                  {[form.addressLine1, form.addressLine2, form.city, `${form.state} — ${form.pincode}`].filter(Boolean).join(", ")}
                </span>
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Price</dt>
              <dd className="text-right text-forest-950">
                {formatMinor(product.priceMinor, "INR")} × {form.quantity}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Subtotal</dt>
              <dd className="text-right font-medium text-forest-950">{formatMinor(subtotal, "INR")}</dd>
            </div>
            {coupon && (
              <div className="flex justify-between gap-4 py-2 text-emerald-800">
                <dt>Coupon {coupon.code} ({coupon.label})</dt>
                <dd className="text-right font-semibold">− {formatMinor(previewDiscount, "INR")}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 py-2">
              <dt className="font-semibold text-forest-950">Total to pay</dt>
              <dd className="text-right text-[16px] font-bold text-forest-950">{formatMinor(previewTotal, "INR")}</dd>
            </div>
          </dl>

          <div className="rounded-2xl border border-forest-900/10 bg-cream-100/60 p-4">
            <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-forest-800" htmlFor="sv-coupon">
              <BadgePercent className="h-4 w-4 text-saffron-700" /> Have a coupon code?
            </label>
            <div className="flex gap-2">
              <input
                id="sv-coupon"
                className={cn(inputCls(), "uppercase")}
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="e.g. FIRST100"
              />
              <button
                type="button"
                disabled={couponBusy || !couponCode.trim()}
                onClick={() => void applyCoupon(couponCode, form.quantity)}
                className="shrink-0 rounded-xl bg-forest-950 px-4 py-2.5 text-[13px] font-semibold text-cream-50 transition hover:bg-forest-900 disabled:opacity-50"
              >
                {couponBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
              </button>
              {coupon && (
                <button
                  type="button"
                  onClick={() => {
                    setCoupon(null);
                    setCouponCode("");
                    setCouponMsg("");
                  }}
                  className="shrink-0 rounded-xl border border-forest-900/15 px-3 py-2.5 text-[13px] font-medium text-forest-800"
                >
                  Remove
                </button>
              )}
            </div>
            {couponMsg && <p className={cn("mt-2 text-[12.5px]", coupon ? "text-emerald-800" : "text-red-700")}>{couponMsg}</p>}
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(0)} className="rounded-full border border-forest-900/20 px-5 py-3 text-sm font-semibold text-forest-900">
              ← Back
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => void placeOrder()}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-forest-950 px-6 py-3.5 text-sm font-semibold text-cream-50 transition hover:bg-forest-900 disabled:opacity-60"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />}
              {creating ? "Placing order…" : previewTotal === 0 ? "Place order (no payment needed)" : `Place order — pay ${formatMinor(previewTotal, "INR")}`}
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-[12px] text-forest-700/75">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            No payment is taken on this page. You pay by UPI on the next step and your order is confirmed after the clinic verifies it.
          </p>
        </div>
      )}

      {/* STEP 3 — payment */}
      {step === 2 && created && (
        <div className="space-y-4">
          <dl className="divide-y divide-forest-900/10 rounded-2xl border border-forest-900/10 bg-white p-4 text-[13.5px]">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Order reference</dt>
              <dd className="font-mono font-semibold text-forest-950">{created.reference}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Product</dt>
              <dd className="text-right text-forest-950">{created.productName} × {created.quantity}</dd>
            </div>
            {created.discountMinor > 0 && (
              <div className="flex justify-between gap-4 py-2 text-emerald-800">
                <dt>Coupon savings{created.couponCode ? ` (${created.couponCode})` : ""}</dt>
                <dd className="text-right font-semibold">− {formatMinor(created.discountMinor, "INR")}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 py-2">
              <dt className="font-semibold text-forest-950">Amount to pay</dt>
              <dd className="text-right text-[16px] font-bold text-forest-950">{formatMinor(created.totalMinor, "INR")}</dd>
            </div>
          </dl>

          {created.couponError && (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">{created.couponError}</p>
          )}

          <div className="rounded-2xl border border-saffron-500/30 bg-cream-100 p-4">
            <p className="flex items-center gap-2 font-semibold text-forest-950">
              <CreditCard className="h-4 w-4 text-saffron-700" /> Pay by UPI
            </p>
            {upi?.configured ? (
              <div className="mt-3 grid gap-4 sm:grid-cols-[168px_1fr]">
                <div className="rounded-xl border border-forest-900/10 bg-white p-2">
                  <Image
                    src={upi.qrImagePath || `/api/suvarna/orders/${created.reference}/upi-qr`}
                    alt={`UPI QR code — pay ${formatMinor(created.totalMinor, "INR")} to ${upi.beneficiaryName} with reference ${created.reference}`}
                    width={168}
                    height={168}
                    className="h-auto w-full rounded-lg object-contain"
                    unoptimized
                    onError={upi.qrImagePath ? (event) => { (event.currentTarget as HTMLImageElement).style.display = "none"; } : undefined}
                  />
                </div>
                <div className="text-[13px] leading-relaxed text-forest-900/85">
                  <p><span className="font-semibold">Beneficiary:</span> {upi.beneficiaryName}</p>
                  <p className="mt-1"><span className="font-semibold">UPI ID:</span> {upi.upiId}</p>
                  <p className="mt-1">
                    <span className="font-semibold">Amount:</span> {formatMinor(created.totalMinor, "INR")}
                  </p>
                  <p className="mt-1"><span className="font-semibold">Mention:</span> {created.reference}</p>
                  {(upi.instructions?.length ? upi.instructions : []).map((line) => (
                    <p key={line} className="mt-2 text-[12px] text-forest-700/80">{line}</p>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[13px] text-amber-900">
                Share your order reference <strong>{created.reference}</strong> on WhatsApp (
                <a className="font-semibold underline" href={waClinic} target="_blank" rel="noopener noreferrer">chat now</a>
                ) or call <a className="font-semibold underline" href={`tel:${SITE.phoneHref}`}>{SITE.phoneDisplay}</a> to receive the verified UPI QR and pay.
              </p>
            )}
            {upi?.configured && upi.demo && (
              <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-900">
                Demo UPI configuration is active — do not send real money to this QR.
              </p>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-forest-900/10 bg-white p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="sv-payer">Name of the person who paid *</label>
                <input id="sv-payer" className={inputCls(Boolean(payErrors.payerName))} value={payment.payerName} onChange={(e) => setPayment((p) => ({ ...p, payerName: e.target.value }))} />
                {payErrors.payerName && <p className="mt-1 text-xs text-red-600">{payErrors.payerName}</p>}
              </div>
              <div>
                <label className={labelCls} htmlFor="sv-utr">UPI transaction reference (UTR) *</label>
                <input id="sv-utr" className={inputCls(Boolean(payErrors.upiReference))} value={payment.upiReference} onChange={(e) => setPayment((p) => ({ ...p, upiReference: e.target.value }))} placeholder="12-digit UTR / Ref No." />
                {payErrors.upiReference && <p className="mt-1 text-xs text-red-600">{payErrors.upiReference}</p>}
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-shot">Payment screenshot (optional)</label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-saffron-500/50 bg-cream-100/60 px-4 py-3 text-[13px] text-forest-800 hover:bg-cream-100">
                <Upload className="h-4 w-4 shrink-0" />
                <span className="truncate">{screenshot ? screenshot.name : "Choose a PNG / JPG screenshot (max 2 MB)"}</span>
                <input
                  id="sv-shot"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => setScreenshot(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            <button
              type="button"
              disabled={payBusy}
              onClick={() => void submitPayment()}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-forest-950 px-6 py-3.5 text-sm font-semibold text-cream-50 transition hover:bg-forest-900 disabled:opacity-60"
            >
              {payBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              {payBusy ? "Submitting…" : "I have paid — submit payment details"}
            </button>
            <p className="text-center text-[12px] text-forest-700/75">
              Your order is confirmed only after the clinic verifies this payment in its account.
            </p>
          </div>
        </div>
      )}

      {/* STEP 4 — done */}
      {step === 3 && created && (
        <div className="space-y-4 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </span>
          {created.status === "CONFIRMED" || created.totalMinor === 0 ? (
            <>
              <h3 className="font-display text-2xl text-forest-950">Order confirmed 🎉</h3>
              <p className="mx-auto max-w-md text-[14px] leading-relaxed text-forest-800/75">
                {created.totalMinor === 0
                  ? "Your coupon covered the full amount — no payment was needed. A confirmation email has been sent to you."
                  : "Your payment has been verified and your order is confirmed. A confirmation email has been sent to you."}{" "}
                The clinic will dispatch your order shortly and share tracking details.
              </p>
            </>
          ) : (
            <>
              <h3 className="font-display text-2xl text-forest-950">Payment details received</h3>
              <p className="mx-auto max-w-md text-[14px] leading-relaxed text-forest-800/75">
                Thank you! We have received your payment details for order <strong className="font-mono">{created.reference}</strong>.
                The clinic will verify the payment in its bank/UPI account and email your <strong>order confirmation</strong> as soon as it is verified — usually within a few working hours.
              </p>
            </>
          )}
          <dl className="mx-auto max-w-md divide-y divide-forest-900/10 rounded-2xl border border-forest-900/10 bg-white p-4 text-left text-[13.5px]">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Order reference</dt>
              <dd className="font-mono font-semibold text-forest-950">{created.reference}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Product</dt>
              <dd className="text-right text-forest-950">{created.productName} × {created.quantity}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Order total</dt>
              <dd className="text-right font-semibold text-forest-950">{formatMinor(created.totalMinor, "INR")}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">Status</dt>
              <dd className="text-right font-semibold text-amber-800">
                {created.status === "CONFIRMED" || created.totalMinor === 0 ? "Confirmed" : "Payment verification pending"}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <a href={waClinic} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2.5 text-[13px] font-semibold text-white">
              <MessageCircle className="h-4 w-4" /> Ask on WhatsApp
            </a>
            <a href={waShare} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/20 px-4 py-2.5 text-[13px] font-semibold text-forest-900">
              Share this order page
            </a>
          </div>
          <p className="text-[12px] text-forest-700/70">
            Save your reference <strong>{created.reference}</strong> — you can reopen this page anytime with it to check your order status.
          </p>
        </div>
      )}
    </div>
  );
}
