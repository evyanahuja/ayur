"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BadgePercent,
  CheckCircle2,
  CreditCard,
  Crown,
  Loader2,
  Lock,
  MessageCircle,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Upload,
  UserCheck,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { SITE } from "@/content/site";
import { formatMinor } from "@/content/vopd";
import { useLanguage } from "@/i18n/LanguageContext";
import { suvarnaDict } from "@/i18n/suvarna";
import { INDIAN_STATES } from "@/content/indianStates";
import { DealCelebration, ReferFriendsCard } from "@/components/SuvarnaSavings";
import { CompareCard, GoldBurst, type Burst } from "@/components/SuvarnaLuxury";
import type { ProductVariantId, SuvarnaProduct } from "@/content/suvarna";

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
  variant: ProductVariantId;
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

/** What the customer has picked so far. The summary box beside the form shows it. */
export type SuvarnaSelection = {
  variant: ProductVariantId;
  quantity: number;
  city: string;
  state: string;
  couponCode: string | null;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
};

// Same limits as the server check in src/lib/suvarna/validation.ts.
const MIN_QUANTITY = 1;
const MAX_QUANTITY = 10;

const inputCls = (invalid?: boolean) =>
  cn(
    "w-full rounded-xl border bg-white px-3.5 py-2.5 text-[14px] text-forest-950 outline-none transition placeholder:text-forest-900/35 focus:border-saffron-500 focus:ring-2 focus:ring-saffron-500/25",
    invalid ? "border-red-400" : "border-forest-900/15"
  );
const labelCls = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-forest-800";

export function SuvarnaOrderForm({
  initialReference,
  onSelectionChange,
}: {
  initialReference?: string;
  onSelectionChange?: (selection: SuvarnaSelection) => void;
}) {
  const { lang } = useLanguage();
  const t = suvarnaDict(lang);

  const [product, setProduct] = useState<SuvarnaProduct | null>(null);
  const [upi, setUpi] = useState<UpiConfig | null>(null);
  const [orderingAvailable, setOrderingAvailable] = useState(true);
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState(0);
  const [variant, setVariant] = useState<ProductVariantId>("regular");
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
    quantity: MIN_QUANTITY,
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

  const changeQuantity = (delta: number) =>
    setForm((f) => ({ ...f, quantity: Math.min(MAX_QUANTITY, Math.max(MIN_QUANTITY, f.quantity + delta)) }));

  // Gold reveal plays only when the parent actively picks Customized.
  const [burst, setBurst] = useState<Burst | null>(null);
  const chooseVariant = (id: ProductVariantId, origin?: { x: number; y: number }) => {
    if (id === variant) return;
    setVariant(id); // an applied coupon stays on and is re-priced below
    setBurst((last) => (id === "customized" && origin ? { id: (last?.id ?? 0) + 1, ...origin } : null));
  };
  const isLux = variant === "customized";
  const primaryBtn = isLux ? "sv-gold-fill shadow-lg" : "bg-forest-950 text-cream-50 hover:bg-forest-900";

  const activeVariant = product ? product[variant] : null;
  const unitPrice = activeVariant?.priceMinor ?? 0;
  const subtotal = useMemo(() => unitPrice * form.quantity, [unitPrice, form.quantity]);
  const previewDiscount = coupon ? Math.min(coupon.discountMinor, subtotal) : 0;
  const previewTotal = Math.max(0, subtotal - previewDiscount);
  const strikeUnitPrice = activeVariant?.strikeMinor ?? unitPrice;
  const mrpSubtotal = strikeUnitPrice * form.quantity;
  const productSaved = Math.max(0, mrpSubtotal - subtotal);
  // What moving from Regular to Customized costs; 0 hides the upgrade prompts.
  const extraPerBottle = product?.customized.active ? Math.max(0, product.customized.priceMinor - product.regular.priceMinor) : 0;

  // Keep the summary box in step with the form. Once an order exists (including
  // one reopened from its reference link) the saved order's own figures are used.
  const selection = useMemo<SuvarnaSelection>(() => {
    const place = { city: form.city.trim(), state: form.state };
    if (created) {
      return {
        ...place,
        variant: created.variant,
        quantity: created.quantity,
        couponCode: created.couponCode,
        subtotalMinor: created.subtotalMinor,
        discountMinor: created.discountMinor,
        totalMinor: created.totalMinor,
      };
    }
    return {
      ...place,
      variant,
      quantity: form.quantity,
      couponCode: coupon?.code ?? null,
      subtotalMinor: subtotal,
      discountMinor: previewDiscount,
      totalMinor: previewTotal,
    };
  }, [created, variant, form.quantity, form.city, form.state, coupon, subtotal, previewDiscount, previewTotal]);

  // Layout effect, so the form and the box change in the same frame.
  useLayoutEffect(() => {
    if (product) onSelectionChange?.(selection);
  }, [product, selection, onSelectionChange]);

  const couponRequestRef = useRef(0);
  const applyCoupon = useCallback(
    async (code: string, quantity: number, chosenVariant: ProductVariantId) => {
      const trimmed = code.trim().toUpperCase();
      if (!trimmed) return;
      // Only the latest check may update the price, so a slow reply for an
      // earlier quantity can never overwrite a newer one.
      const requestId = ++couponRequestRef.current;
      const isLatest = () => requestId === couponRequestRef.current;
      setCouponBusy(true);
      setCouponMsg("");
      try {
        const response = await fetch("/api/suvarna/coupon", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: trimmed, quantity, variant: chosenVariant }),
        });
        const data = await response.json();
        if (!isLatest()) return;
        if (!response.ok || !data.ok) {
          setCoupon(null);
          setCouponMsg(data.error || t.form.couponTitle);
          return;
        }
        setCoupon({ code: data.coupon.code, label: data.coupon.label, discountMinor: data.coupon.discountMinor });
        setCouponMsg(t.form.couponApplied.replace("{code}", data.coupon.code).replace("{amount}", formatMinor(data.coupon.discountMinor, "INR")));
      } catch {
        if (isLatest()) setCouponMsg(t.form.networkError);
      } finally {
        if (isLatest()) setCouponBusy(false);
      }
    },
    [t]
  );

  // Re-price the coupon when quantity or variant changes (guarded against loops).
  const pricedKeyRef = useRef("");
  useEffect(() => {
    if (!coupon) return;
    const key = `${coupon.code}:${form.quantity}:${variant}`;
    if (pricedKeyRef.current === key) return;
    const timer = setTimeout(() => {
      pricedKeyRef.current = key;
      void applyCoupon(coupon.code, form.quantity, variant);
    }, 250); // wait for a pause while + or − is being tapped
    return () => clearTimeout(timer);
  }, [coupon, form.quantity, variant, applyCoupon]);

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
              variant: o.variant ?? "regular",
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
    if (form.customerName.trim().length < 2) e.customerName = t.form.errName;
    if (!/^[+\d][\d\s\-()]{6,18}$/.test(form.phone.trim())) e.phone = t.form.errPhone;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = t.form.errEmail;
    if (form.addressLine1.trim().length < 6) e.addressLine1 = t.form.errAddr;
    if (!form.city.trim()) e.city = t.form.errCity;
    if (!form.state.trim()) e.state = t.form.errState;
    if (!/^\d{6}$/.test(form.pincode.trim())) e.pincode = t.form.errPin;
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
        body: JSON.stringify({ ...form, variant, couponCode: coupon?.code || undefined }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        if (data.errors) {
          setErrors(data.errors);
          setStep(0);
          setFormError(t.form.fixFields);
        } else {
          setFormError(data.error || t.form.networkError);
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
      setFormError(t.form.networkError);
    } finally {
      setCreating(false);
    }
  }

  async function submitPayment() {
    if (!created) return;
    const e: Record<string, string> = {};
    if (payment.payerName.trim().length < 2) e.payerName = t.form.errPayer;
    if (payment.upiReference.trim().length < 6) e.upiReference = t.form.errUtr;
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
        else setFormError(data.error || t.form.networkError);
        return;
      }
      setSubmitted(true);
      setStep(3);
    } catch {
      setFormError(t.form.networkError);
    } finally {
      setPayBusy(false);
    }
  }

  const waClinic = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(
    created ? `Namaste, I have a question about my Suvarnaprashan order ${created.reference}.` : "Namaste, I have a question about ordering Suvarnaprashan."
  )}`;
  const waShare = `https://wa.me/?text=${encodeURIComponent(
    `Namaste! Order Suvarnaprashan drops from Dr. Priyanka Likhar's clinic here: ${typeof window !== "undefined" ? window.location.origin : ""}/suvarnaprashan`
  )}`;

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-forest-700">
        <Loader2 className="h-5 w-5 animate-spin text-saffron-600" /> {t.form.loading}
      </div>
    );
  }

  if (!orderingAvailable || !product || !activeVariant) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
        {t.form.unavailable}{" "}
        <a className="font-semibold underline" href={waClinic} target="_blank" rel="noopener noreferrer">
          {SITE.phoneDisplay}
        </a>
      </div>
    );
  }

  const stepLabels = t.form.steps;

  return (
    // data-patient-enquiry makes the global FloatingActions slide away while this
    // form is on screen — the same avoidance logic used by appointment booking.
    <div data-patient-enquiry>
      <GoldBurst burst={burst} />
      <ol className="mb-6 grid grid-cols-4 gap-1.5" aria-label="Order progress">
        {stepLabels.map((label, i) => (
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

      {/* STEP 0 — variant + details + address */}
      {step === 0 && (
        <div className="space-y-4">
          {/* Variant choice */}
          <fieldset>
            <legend className={labelCls}>{t.variants.heading}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["customized", "regular"] as ProductVariantId[]).map((id) => {
                const v = product[id];
                const selected = variant === id;
                const isCustom = id === "customized";
                const saved = v.strikeMinor && v.strikeMinor > v.priceMinor ? v.strikeMinor - v.priceMinor : 0;
                return (
                  <button
                    type="button"
                    key={id}
                    role="radio"
                    aria-checked={selected}
                    data-on={selected}
                    onClick={(e) => {
                      const box = e.currentTarget.getBoundingClientRect();
                      // Keyboard activation has no pointer position, so start from the card's centre.
                      chooseVariant(id, e.clientX ? { x: e.clientX, y: e.clientY } : { x: box.left + box.width / 2, y: box.top + box.height / 2 });
                    }}
                    className={cn(
                      "flex flex-col rounded-2xl p-4 text-left transition",
                      isCustom
                        ? "sv-lux-card sv-sheen"
                        : selected
                          ? "border-2 border-forest-950 bg-forest-950/[0.03] shadow-sm"
                          : "border-2 border-forest-900/10 bg-white hover:border-saffron-500/60"
                    )}
                  >
                    {isCustom && (
                      <span className="sv-gold-fill mb-2.5 inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em]">
                        <Crown className="h-3 w-3" aria-hidden="true" />
                        {t.luxe.ribbon}
                      </span>
                    )}
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className={cn("flex items-center gap-1.5 font-bold", isCustom ? "sv-foil font-display text-[18px] leading-snug" : "text-[14px] text-forest-950")}>
                        {isCustom ? t.variants.customized : t.variants.regular}
                      </span>
                      <span
                        className={cn(
                          "grid h-5 w-5 shrink-0 place-items-center rounded-full border-2",
                          isCustom
                            ? selected ? "border-saffron-300 bg-saffron-300" : "border-saffron-300/70"
                            : selected ? "border-forest-950 bg-forest-950" : "border-forest-900/25"
                        )}
                      >
                        {selected && <CheckCircle2 className={cn("h-3.5 w-3.5", isCustom ? "text-[#1d1608]" : "text-saffron-300")} />}
                      </span>
                    </span>
                    <span className={cn("mt-0.5 block text-[10.5px] font-semibold uppercase tracking-[0.1em]", isCustom ? "text-saffron-300" : "text-saffron-700")}>
                      {isCustom ? t.variants.customBadge : t.variants.regularBadge}
                    </span>
                    <span className={cn("mt-1.5 block text-[12.5px] leading-relaxed", isCustom ? "text-cream-100/85" : "text-forest-800/75")}>
                      {isCustom ? t.variants.customDesc : t.variants.regularDesc}
                    </span>
                    <span className="mt-2 flex w-full flex-wrap items-center gap-1.5">
                      <span className={cn("font-bold", isCustom ? "font-display text-[24px] text-[#fbe6a8]" : "text-[17px] text-forest-950")}>{formatMinor(v.priceMinor, "INR")}</span>
                      {saved > 0 && (
                        <span className={cn("text-[12.5px] line-through", isCustom ? "text-cream-100/50" : "text-forest-900/45")}>{formatMinor(v.strikeMinor!, "INR")}</span>
                      )}
                      {saved > 0 && (
                        <span className={cn("ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ring-1", isCustom ? "bg-saffron-300/15 text-[#fbe6a8] ring-saffron-300/40" : "bg-emerald-100 text-emerald-800 ring-emerald-600/20")}>
                          <TrendingDown className="h-3 w-3" aria-hidden="true" />
                          {t.variants.save.replace("{amount}", formatMinor(saved, "INR"))}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            {variant === "customized" && <p className="mt-2 rounded-xl bg-saffron-500/10 px-3 py-2 text-[12px] leading-relaxed text-forest-800">{t.variants.customNote}</p>}
          </fieldset>

          {extraPerBottle > 0 && (
            <CompareCard variant={variant} extraPerBottleMinor={extraPerBottle} onUpgrade={(origin) => chooseVariant("customized", origin)} />
          )}

          {/* Highlighted consultation CTA for unsure customers */}
          <div className="flex flex-col gap-3 rounded-2xl border-2 border-saffron-400/70 bg-gradient-to-r from-saffron-500/15 to-saffron-400/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <UserCheck className="mt-0.5 h-5 w-5 shrink-0 text-saffron-700" />
              <div>
                <p className="text-[14px] font-bold text-forest-950">{t.consult.title}</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-forest-800/80">{t.consult.body}</p>
              </div>
            </div>
            <Link
              href="/contact"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-saffron-500 px-5 py-2.5 text-[13px] font-bold text-forest-950 shadow-sm transition hover:bg-saffron-400"
            >
              {t.consult.cta} →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="sv-name">{t.form.fullName}</label>
              <input id="sv-name" className={inputCls(Boolean(errors.customerName))} value={form.customerName} onChange={(e) => set("customerName", e.target.value)} autoComplete="name" placeholder={t.form.fullNamePh} />
              {errors.customerName && <p className="mt-1 text-xs text-red-600">{errors.customerName}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-phone">{t.form.phone}</label>
              <input id="sv-phone" className={inputCls(Boolean(errors.phone))} value={form.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" inputMode="tel" placeholder={t.form.phonePh} />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="sv-email">{t.form.email}</label>
            <input id="sv-email" type="email" className={inputCls(Boolean(errors.email))} value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" placeholder={t.form.emailPh} />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="sv-child">{t.form.childName}</label>
              <input id="sv-child" className={inputCls()} value={form.childName} onChange={(e) => set("childName", e.target.value)} placeholder={t.form.childNamePh} />
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-age">{t.form.childAge}</label>
              <input id="sv-age" className={inputCls()} value={form.childAge} onChange={(e) => set("childAge", e.target.value)} placeholder={t.form.childAgePh} />
            </div>
          </div>

          <fieldset className="space-y-4 rounded-2xl border border-forest-900/10 bg-cream-100/50 p-4">
            <legend className="flex items-center gap-1.5 px-1 text-[12px] font-bold uppercase tracking-[0.12em] text-forest-900">
              <PackageCheck className="h-4 w-4 text-saffron-700" /> {t.form.addressTitle}
            </legend>
            <div>
              <label className={labelCls} htmlFor="sv-addr1">{t.form.addr1}</label>
              <input id="sv-addr1" className={inputCls(Boolean(errors.addressLine1))} value={form.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} autoComplete="street-address" placeholder={t.form.addr1Ph} />
              {errors.addressLine1 && <p className="mt-1 text-xs text-red-600">{errors.addressLine1}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="sv-addr2">{t.form.addr2}</label>
                <input id="sv-addr2" className={inputCls()} value={form.addressLine2} onChange={(e) => set("addressLine2", e.target.value)} />
              </div>
              <div>
                <label className={labelCls} htmlFor="sv-landmark">{t.form.landmark}</label>
                <input id="sv-landmark" className={inputCls()} value={form.landmark} onChange={(e) => set("landmark", e.target.value)} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className={labelCls} htmlFor="sv-city">{t.form.city}</label>
                <input id="sv-city" className={inputCls(Boolean(errors.city))} value={form.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" />
                {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city}</p>}
              </div>
              <div>
                <label className={labelCls} htmlFor="sv-state">{t.form.state}</label>
                <select
                  id="sv-state"
                  className={cn(inputCls(Boolean(errors.state)), "min-h-[43px] truncate", !form.state && "text-forest-900/50!")}
                  value={form.state}
                  onChange={(e) => set("state", e.target.value)}
                  autoComplete="address-level1"
                  aria-invalid={Boolean(errors.state)}
                >
                  <option value="">{t.form.statePh}</option>
                  {INDIAN_STATES.map((state) => (
                    <option key={state} value={state} className="text-forest-950">{state}</option>
                  ))}
                </select>
                {errors.state && <p className="mt-1 text-xs text-red-600">{errors.state}</p>}
              </div>
              <div>
                <label className={labelCls} htmlFor="sv-pin">{t.form.pincode}</label>
                <input id="sv-pin" className={inputCls(Boolean(errors.pincode))} value={form.pincode} onChange={(e) => set("pincode", e.target.value)} autoComplete="postal-code" inputMode="numeric" maxLength={6} placeholder="452001" />
                {errors.pincode && <p className="mt-1 text-xs text-red-600">{errors.pincode}</p>}
              </div>
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span id="sv-qty-label" className={labelCls}>{t.form.qty}</span>
              <div role="group" aria-labelledby="sv-qty-label" className="flex h-[43px] items-center justify-between rounded-xl border border-forest-900/15 bg-white p-[3px]">
                <button
                  type="button"
                  aria-label={t.form.qtyDecrease}
                  disabled={form.quantity <= MIN_QUANTITY}
                  onClick={() => changeQuantity(-1)}
                  className="grid h-full w-11 place-items-center rounded-[9px] bg-cream-200 text-forest-950 transition hover:bg-cream-300 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-cream-200"
                >
                  <Minus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                </button>
                <output id="sv-qty" aria-live="polite" className="text-[14px] font-semibold tabular-nums text-forest-950">
                  {form.quantity} {form.quantity > 1 ? t.form.bottles : t.form.bottle}
                </output>
                <button
                  type="button"
                  aria-label={t.form.qtyIncrease}
                  disabled={form.quantity >= MAX_QUANTITY}
                  onClick={() => changeQuantity(1)}
                  className="grid h-full w-11 place-items-center rounded-[9px] bg-forest-950 text-saffron-300 transition hover:bg-forest-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-forest-950"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                </button>
              </div>
              {/* On phones the summary box sits above the form, out of view. */}
              <p className="mt-1.5 text-[12.5px] text-forest-700 lg:hidden">
                {formatMinor(unitPrice, "INR")} × {form.quantity} = <strong className="text-forest-950">{formatMinor(subtotal, "INR")}</strong>
              </p>
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-notes">{t.form.notes}</label>
              <input id="sv-notes" className={inputCls()} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder={t.form.notesPh} />
            </div>
          </div>
          <input type="text" name="website" value={form.website} onChange={(e) => set("website", e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />

          <button
            type="button"
            onClick={() => {
              if (validateDetails()) setStep(1);
            }}
            className={cn("w-full rounded-full px-6 py-3.5 text-sm font-semibold transition", primaryBtn)}
          >
            {t.form.continue}
          </button>
        </div>
      )}

      {/* STEP 1 — review + coupon */}
      {step === 1 && (
        <div className="space-y-4">
          <dl className="divide-y divide-forest-900/10 rounded-2xl border border-forest-900/10 bg-white p-4 text-[13.5px]">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.product}</dt>
              <dd className="text-right font-medium text-forest-950">{activeVariant.name}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.pack}</dt>
              <dd className="text-right text-forest-950">{activeVariant.packLabel}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.deliverTo}</dt>
              <dd className="text-right text-forest-950">
                {form.customerName} · {form.phone}
                <span className="block text-[12px] text-forest-700">
                  {[form.addressLine1, form.addressLine2, form.city, `${form.state} — ${form.pincode}`].filter(Boolean).join(", ")}
                </span>
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.price}</dt>
              <dd className="text-right text-forest-950">{formatMinor(unitPrice, "INR")} × {form.quantity}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.subtotal}</dt>
              <dd className="text-right font-medium text-forest-950">{formatMinor(subtotal, "INR")}</dd>
            </div>
            {mrpSubtotal > subtotal && (
              <div className="flex justify-between gap-4 py-2 text-forest-700/75">
                <dt>{t.deal.mrpTotal}</dt>
                <dd className="text-right line-through">{formatMinor(mrpSubtotal, "INR")}</dd>
              </div>
            )}
            {productSaved > 0 && !coupon && (
              <div className="flex justify-between gap-4 py-2 font-semibold text-emerald-800">
                <dt className="flex items-center gap-1.5">
                  <TrendingDown className="h-4 w-4" aria-hidden="true" />
                  {t.deal.priceSavings}
                </dt>
                <dd className="text-right">− {formatMinor(productSaved, "INR")}</dd>
              </div>
            )}
            {coupon && (
              <div className="flex justify-between gap-4 py-2 text-emerald-800">
                <dt>{t.form.couponTitle.replace("?", "")} {coupon.code} ({coupon.label})</dt>
                <dd className="text-right font-semibold">− {formatMinor(previewDiscount, "INR")}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 py-2">
              <dt className="font-semibold text-forest-950">{t.form.total}</dt>
              <dd className="text-right text-[16px] font-bold text-forest-950">{formatMinor(previewTotal, "INR")}</dd>
            </div>
          </dl>

          {variant === "regular" && extraPerBottle > 0 && (
            <div className="sv-lux-head flex flex-col gap-3 rounded-2xl border border-saffron-400/60 p-4 text-cream-50 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-2.5 text-[12.5px] leading-snug">
                <Crown className="mt-0.5 h-5 w-5 shrink-0 text-saffron-300" aria-hidden="true" />
                <span>
                  <strong className="block text-[14px] text-[#fbe6a8]">{t.luxe.upgradeLead}</strong>
                  {t.luxe.upgradeLine.replace("{amount}", formatMinor(extraPerBottle, "INR"))}
                </span>
              </p>
              <button
                type="button"
                onClick={(e) => {
                  const box = e.currentTarget.getBoundingClientRect();
                  chooseVariant("customized", { x: box.left + box.width / 2, y: box.top + box.height / 2 });
                }}
                className="sv-gold-fill inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-[13px] font-bold"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {t.luxe.upgradeCta}
              </button>
            </div>
          )}

          {coupon && (
            <DealCelebration code={coupon.code} couponSavedMinor={previewDiscount} productSavedMinor={productSaved} />
          )}

          <div className="rounded-2xl border border-forest-900/10 bg-cream-100/60 p-4">
            <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-forest-800" htmlFor="sv-coupon">
              <BadgePercent className="h-4 w-4 text-saffron-700" /> {t.form.couponTitle}
            </label>
            <div className="flex gap-2">
              <input id="sv-coupon" className={cn(inputCls(), "uppercase")} value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder={t.form.couponPh} />
              <button
                type="button"
                disabled={couponBusy || !couponCode.trim()}
                onClick={() => void applyCoupon(couponCode, form.quantity, variant)}
                className="shrink-0 rounded-xl bg-forest-950 px-4 py-2.5 text-[13px] font-semibold text-cream-50 transition hover:bg-forest-900 disabled:opacity-50"
              >
                {couponBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : t.form.apply}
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
                  {t.form.remove}
                </button>
              )}
            </div>
            {couponMsg && <p className={cn("mt-2 text-[12.5px]", coupon ? "text-emerald-800" : "text-red-700")}>{couponMsg}</p>}
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(0)} className="rounded-full border border-forest-900/20 px-5 py-3 text-sm font-semibold text-forest-900">
              {t.form.back}
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => void placeOrder()}
              className={cn("flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition disabled:opacity-60", primaryBtn)}
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />}
              {creating ? t.form.submitting : previewTotal === 0 ? t.form.placeOrderFree : t.form.placeOrder.replace("{amount}", formatMinor(previewTotal, "INR"))}
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-[12px] text-forest-700/75">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            {t.form.noChargeNote}
          </p>
        </div>
      )}

      {/* STEP 2 — payment */}
      {step === 2 && created && (
        <div className="space-y-4">
          <dl className="divide-y divide-forest-900/10 rounded-2xl border border-forest-900/10 bg-white p-4 text-[13.5px]">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.orderRef}</dt>
              <dd className="font-mono font-semibold text-forest-950">{created.reference}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.productLabel}</dt>
              <dd className="text-right text-forest-950">{created.productName} × {created.quantity}</dd>
            </div>
            {created.discountMinor > 0 && (
              <div className="flex justify-between gap-4 py-2 text-emerald-800">
                <dt>{t.form.couponSavings}{created.couponCode ? ` (${created.couponCode})` : ""}</dt>
                <dd className="text-right font-semibold">− {formatMinor(created.discountMinor, "INR")}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 py-2">
              <dt className="font-semibold text-forest-950">{t.form.amountToPay}</dt>
              <dd className="text-right text-[16px] font-bold text-forest-950">{formatMinor(created.totalMinor, "INR")}</dd>
            </div>
          </dl>

          {created.couponError && (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">{created.couponError}</p>
          )}

          <div className="rounded-2xl border border-saffron-500/30 bg-cream-100 p-4">
            <p className="flex items-center gap-2 font-semibold text-forest-950">
              <CreditCard className="h-4 w-4 text-saffron-700" /> {t.form.payByUpi}
            </p>
            {upi?.configured ? (
              <div className="mt-3 grid gap-4 sm:grid-cols-[168px_1fr]">
                <div className="rounded-xl border border-forest-900/10 bg-white p-2">
                  <Image
                    src={upi.qrImagePath || `/api/suvarna/orders/${created.reference}/upi-qr`}
                    alt={`UPI QR — ${formatMinor(created.totalMinor, "INR")} — ${upi.beneficiaryName} — ${created.reference}`}
                    width={168}
                    height={168}
                    className="h-auto w-full rounded-lg object-contain"
                    unoptimized
                    onError={upi.qrImagePath ? (event) => { (event.currentTarget as HTMLImageElement).style.display = "none"; } : undefined}
                  />
                </div>
                <div className="text-[13px] leading-relaxed text-forest-900/85">
                  <p><span className="font-semibold">{t.form.beneficiary}</span> {upi.beneficiaryName}</p>
                  <p className="mt-1"><span className="font-semibold">{t.form.upiId}</span> {upi.upiId}</p>
                  <p className="mt-1"><span className="font-semibold">{t.form.amount}</span> {formatMinor(created.totalMinor, "INR")}</p>
                  <p className="mt-1"><span className="font-semibold">{t.form.mention}</span> {created.reference}</p>
                  {(upi.instructions?.length ? upi.instructions : t.form.payInstructions).map((line) => (
                    <p key={line} className="mt-2 text-[12px] text-forest-700/80">{line}</p>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[13px] text-amber-900">
                {t.form.noUpiPrefix} <strong>{created.reference}</strong> {t.form.noUpiMid}
                <a className="font-semibold underline" href={waClinic} target="_blank" rel="noopener noreferrer">{t.form.chatNow}</a>
                {t.form.noUpiSuffix}{" "}
                <a className="font-semibold underline" href={`tel:${SITE.phoneHref}`}>{SITE.phoneDisplay}</a> {t.form.noUpiEnd}
              </p>
            )}
            {upi?.configured && upi.demo && (
              <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-900">{t.form.demoWarn}</p>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-forest-900/10 bg-white p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="sv-payer">{t.form.payerName}</label>
                <input id="sv-payer" className={inputCls(Boolean(payErrors.payerName))} value={payment.payerName} onChange={(e) => setPayment((p) => ({ ...p, payerName: e.target.value }))} />
                {payErrors.payerName && <p className="mt-1 text-xs text-red-600">{payErrors.payerName}</p>}
              </div>
              <div>
                <label className={labelCls} htmlFor="sv-utr">{t.form.utr}</label>
                <input id="sv-utr" className={inputCls(Boolean(payErrors.upiReference))} value={payment.upiReference} onChange={(e) => setPayment((p) => ({ ...p, upiReference: e.target.value }))} placeholder={t.form.utrPh} />
                {payErrors.upiReference && <p className="mt-1 text-xs text-red-600">{payErrors.upiReference}</p>}
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-shot">{t.form.screenshot}</label>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-saffron-500/50 bg-cream-100/60 px-4 py-3 text-[13px] text-forest-800 hover:bg-cream-100">
                <Upload className="h-4 w-4 shrink-0" />
                <span className="truncate">{screenshot ? screenshot.name : t.form.screenshotChoose}</span>
                <input id="sv-shot" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => setScreenshot(e.target.files?.[0] ?? null)} />
              </label>
            </div>
            <button
              type="button"
              disabled={payBusy}
              onClick={() => void submitPayment()}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-forest-950 px-6 py-3.5 text-sm font-semibold text-cream-50 transition hover:bg-forest-900 disabled:opacity-60"
            >
              {payBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              {payBusy ? t.form.submitting : t.form.submitPayment}
            </button>
            <p className="text-center text-[12px] text-forest-700/75">{t.form.verifyNote}</p>
          </div>
        </div>
      )}

      {/* STEP 3 — done */}
      {step === 3 && created && (
        <div className="space-y-4 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </span>
          {created.status === "CONFIRMED" || created.totalMinor === 0 ? (
            <>
              <h3 className="font-display text-2xl text-forest-950">{t.form.confirmedTitle}</h3>
              <p className="mx-auto max-w-md text-[14px] leading-relaxed text-forest-800/75">
                {created.totalMinor === 0 ? t.form.confirmedBodyFree : t.form.confirmedBodyPaid}
              </p>
            </>
          ) : (
            <>
              <h3 className="font-display text-2xl text-forest-950">{t.form.receivedTitle}</h3>
              <p className="mx-auto max-w-md text-[14px] leading-relaxed text-forest-800/75">{t.form.receivedBody.replace("{ref}", created.reference)}</p>
            </>
          )}
          <dl className="mx-auto max-w-md divide-y divide-forest-900/10 rounded-2xl border border-forest-900/10 bg-white p-4 text-left text-[13.5px]">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.orderRef}</dt>
              <dd className="font-mono font-semibold text-forest-950">{created.reference}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.productLabel}</dt>
              <dd className="text-right text-forest-950">{created.productName} × {created.quantity}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.amountToPay}</dt>
              <dd className="text-right font-semibold text-forest-950">{formatMinor(created.totalMinor, "INR")}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-forest-700">{t.form.statusLabel}</dt>
              <dd className="text-right font-semibold text-amber-800">
                {created.status === "CONFIRMED" || created.totalMinor === 0 ? t.form.statusConfirmed : t.form.statusPending}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <a href={waClinic} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2.5 text-[13px] font-semibold text-white">
              <MessageCircle className="h-4 w-4" /> {t.form.askWhatsapp}
            </a>
            <a href={waShare} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/20 px-4 py-2.5 text-[13px] font-semibold text-forest-900">
              {t.form.sharePage}
            </a>
          </div>
          <ReferFriendsCard compact />
          <p className="text-[12px] text-forest-700/70">{t.form.saveRef.replace("{ref}", created.reference)}</p>
        </div>
      )}
    </div>
  );
}
