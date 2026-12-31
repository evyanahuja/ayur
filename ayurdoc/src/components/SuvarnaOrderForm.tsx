"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BadgePercent,
  Check,
  Copy,
  CreditCard,
  Crown,
  Loader2,
  Lock,
  Minus,
  PackageCheck,
  Plus,
  Share2,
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
import { formatAge, parseDob, todayIso } from "@/lib/age";
import { OrderCardShare } from "@/components/SuvarnaOrderCard";
import { DealCelebration, ReferFriendsCard } from "@/components/SuvarnaSavings";
import { CompareCard, GoldBurst, GoldPartyCelebration, TypeDetailsModal, type Burst } from "@/components/SuvarnaLuxury";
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
  createdAt?: string;
  editToken?: string | null;
};

/** What the customer has picked so far. The order header & summary mirror it. */
export type SuvarnaSelection = {
  step: number;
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
const DRAFT_KEY = "suvarna-order-draft-v1";

const EMPTY_DETAILS = {
  customerName: "",
  phone: "",
  email: "",
  childName: "",
  childDob: "",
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
};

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
  const [form, setForm] = useState(EMPTY_DETAILS);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);

  const [created, setCreated] = useState<CreatedOrder | null>(null);
  const [editToken, setEditToken] = useState<string | null>(null);
  const [lastSubmittedPayload, setLastSubmittedPayload] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [payment, setPayment] = useState({ payerName: "", upiReference: "" });
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [payErrors, setPayErrors] = useState<Record<string, string>>({});
  const [payBusy, setPayBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Hover / tap modal state for each Type card
  const [hoverInfo, setHoverInfo] = useState<ProductVariantId | null>(null);
  const [pinnedInfo, setPinnedInfo] = useState<ProductVariantId | null>(null);
  const hoverCloseTimer = useRef<number | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const hydratedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (hoverCloseTimer.current) window.clearTimeout(hoverCloseTimer.current);
    };
  }, []);

  const openInfoHover = (id: ProductVariantId) => {
    if (hoverCloseTimer.current) {
      window.clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
    setHoverInfo(id);
  };

  const closeInfoHover = (id: ProductVariantId) => {
    if (hoverCloseTimer.current) window.clearTimeout(hoverCloseTimer.current);
    hoverCloseTimer.current = window.setTimeout(() => {
      setHoverInfo((curr) => (curr === id ? null : curr));
    }, 160);
  };

  const scrollToFormTop = useCallback(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const formEl = document.getElementById("order-form");
        if (!formEl) return;
        const headerEl = document.querySelector("header");
        const headerBottom = headerEl ? Math.ceil(headerEl.getBoundingClientRect().height) : 84;
        const target = Math.max(0, window.scrollY + formEl.getBoundingClientRect().top - headerBottom - 16);
        window.scrollTo({ top: target, behavior: reduced ? "auto" : "smooth" });
      });
    });
  }, []);

  const goToStep = useCallback(
    (nextStep: number) => {
      setFormError("");
      setHoverInfo(null);
      setPinnedInfo(null);
      setStep(nextStep);
      scrollToFormTop();
    },
    [scrollToFormTop, setFormError, setHoverInfo, setPinnedInfo, setStep]
  );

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
  const totalSavings = productSaved + previewDiscount;
  // Savings for the order already created (Payment / Done steps).
  const createdMrpTotal = created && activeVariant
    ? (activeVariant.strikeMinor ?? activeVariant.priceMinor) * created.quantity
    : 0;
  const createdProductSaved = created ? Math.max(0, createdMrpTotal - created.subtotalMinor) : 0;
  const createdTotalSavings = created ? createdProductSaved + created.discountMinor : 0;
  const firstName = form.customerName.trim().split(/\s+/)[0] || "";
  const calculatedAge = form.childDob
    ? formatAge(form.childDob, {
        years: t.form.ageYear,
        months: t.form.ageMonth,
        days: t.form.ageDay,
        yearsPlural: t.form.ageYears,
        monthsPlural: t.form.ageMonths,
        daysPlural: t.form.ageDays,
      })
    : "";
  // What moving from Regular to Customized costs; 0 hides the upgrade prompts.
  const extraPerBottle = product?.customized.active ? Math.max(0, product.customized.priceMinor - product.regular.priceMinor) : 0;

  // Keep the outer order experience in step with the form.
  const selection = useMemo<SuvarnaSelection>(() => {
    const place = { city: form.city.trim(), state: form.state };
    if (created && step >= 2) {
      return {
        ...place,
        step,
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
      step,
      variant,
      quantity: form.quantity,
      couponCode: coupon?.code ?? null,
      subtotalMinor: subtotal,
      discountMinor: previewDiscount,
      totalMinor: previewTotal,
    };
  }, [created, step, variant, form.quantity, form.city, form.state, coupon, subtotal, previewDiscount, previewTotal]);

  // Layout effect, so the form and header summary change in the same frame.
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
    [t, setCouponBusy, setCouponMsg, setCoupon]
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
              createdAt: o.createdAt,
            });
            setVariant(o.variant === "customized" ? "customized" : "regular");
            if (o.status === "PENDING_PAYMENT") setStep(4);
            else {
              setSubmitted(o.paymentStatus === "SUBMITTED" || o.paymentStatus === "VERIFIED");
              setStep(5);
            }
          }
        } else {
          // Restore in-progress form draft from sessionStorage (same tab only)
          try {
            const raw = window.sessionStorage.getItem(DRAFT_KEY);
            if (raw) {
              const saved = JSON.parse(raw) as {
                variant?: ProductVariantId;
                form?: typeof EMPTY_DETAILS;
                couponCode?: string;
                coupon?: AppliedCoupon | null;
                couponMsg?: string;
                step?: number;
                created?: CreatedOrder | null;
                editToken?: string | null;
                lastSubmittedPayload?: string | null;
                payment?: { payerName: string; upiReference: string };
              };
              if (saved.variant === "regular" || saved.variant === "customized") setVariant(saved.variant);
              if (saved.form) setForm({ ...EMPTY_DETAILS, ...saved.form, website: "" });
              if (typeof saved.couponCode === "string") setCouponCode(saved.couponCode);
              if (saved.coupon) setCoupon(saved.coupon);
              if (typeof saved.couponMsg === "string") setCouponMsg(saved.couponMsg);
              if (saved.payment) setPayment({ payerName: saved.payment.payerName || "", upiReference: saved.payment.upiReference || "" });
              if (saved.editToken) setEditToken(saved.editToken);
              if (saved.lastSubmittedPayload) setLastSubmittedPayload(saved.lastSubmittedPayload);
              if (saved.created?.reference) {
                const statusRes = await fetch(`/api/suvarna/orders/${saved.created.reference}`, { cache: "no-store" });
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
                    createdAt: o.createdAt,
                  });
                  if (o.status === "PENDING_PAYMENT") {
                    setStep(saved.step === 2 ? 4 : saved.step === 1 ? 3 : 2);
                  } else {
                    setSubmitted(o.paymentStatus === "SUBMITTED" || o.paymentStatus === "VERIFIED");
                    setStep(5);
                    window.sessionStorage.removeItem(DRAFT_KEY);
                  }
                } else {
                  setStep(typeof saved.step === "number" ? Math.min(2, saved.step) : 0);
                }
              } else if (typeof saved.step === "number" && saved.step >= 0 && saved.step <= 2) {
                setStep(saved.step);
              }
            }
          } catch {
            /* storage unavailable or invalid JSON */
          }
        }
      } catch {
        if (!cancelled) setOrderingAvailable(false);
      } finally {
        if (!cancelled) {
          hydratedRef.current = true;
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialReference]);

  // Persist draft in sessionStorage so going back or reloading never loses details.
  useEffect(() => {
    if (!hydratedRef.current || initialReference || typeof window === "undefined") return;
    try {
      if (submitted || step >= 5) {
        window.sessionStorage.removeItem(DRAFT_KEY);
        return;
      }
      window.sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          variant,
          form: { ...form, website: "" },
          couponCode,
          coupon,
          couponMsg,
          step,
          created,
          editToken,
          lastSubmittedPayload,
          payment,
        })
      );
    } catch {
      /* ignore quota / privacy mode */
    }
  }, [initialReference, submitted, step, variant, form, couponCode, coupon, couponMsg, created, editToken, lastSubmittedPayload, payment]);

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
    if (Object.keys(e).length > 0) {
      window.requestAnimationFrame(() => {
        const firstInvalid = document.querySelector<HTMLElement>('#order-form [aria-invalid="true"]');
        if (firstInvalid) {
          firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
          firstInvalid.focus({ preventScroll: true });
        }
      });
      return false;
    }
    return true;
  }

  function validateContact(): boolean {
    const e: Record<string, string> = {};
    if (form.customerName.trim().length < 2) e.customerName = t.form.errName;
    if (!/^[+\d][\d\s\-()]{6,18}$/.test(form.phone.trim())) e.phone = t.form.errPhone;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = t.form.errEmail;
    if (form.childDob && !parseDob(form.childDob)) e.childDob = t.form.errDob;
    setErrors(e);
    if (Object.keys(e).length > 0) {
      window.requestAnimationFrame(() => {
        const firstInvalid = document.querySelector<HTMLElement>('#order-form [aria-invalid="true"]');
        firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
        firstInvalid?.focus({ preventScroll: true });
      });
      return false;
    }
    return true;
  }

  function orderPayloadSnapshot() {
    return JSON.stringify({
      customerName: form.customerName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      childName: form.childName.trim(),
      childDob: form.childDob,
      childAge: form.childAge.trim(),
      addressLine1: form.addressLine1.trim(),
      addressLine2: form.addressLine2.trim(),
      landmark: form.landmark.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      notes: form.notes.trim(),
      quantity: form.quantity,
      variant,
      couponCode: coupon?.code || "",
    });
  }

  async function placeOrder() {
    const snapshot = orderPayloadSnapshot();
    // If the user went back from Payment to review/edit, changed nothing, and returned:
    if (created && created.status === "PENDING_PAYMENT" && editToken && snapshot === lastSubmittedPayload) {
      goToStep(created.totalMinor === 0 ? 5 : 4);
      return;
    }

    setFormError("");
    setCreating(true);
    try {
      const updatingExisting = Boolean(created && created.status === "PENDING_PAYMENT" && editToken);
      const url = updatingExisting ? `/api/suvarna/orders/${created!.reference}` : "/api/suvarna/orders";
      const response = await fetch(url, {
        method: updatingExisting ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          variant,
          couponCode: coupon?.code || undefined,
          ...(updatingExisting ? { editToken } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        if (data.errors) {
          setErrors(data.errors);
          const bad = Object.keys(data.errors);
          goToStep(bad.some((k) => ["addressLine1", "addressLine2", "landmark", "city", "state", "pincode"].includes(k)) ? 2 : 1);
          setFormError(t.form.fixFields);
        } else {
          setFormError(data.error || t.form.networkError);
        }
        return;
      }
      setCreated({
        ...(data as CreatedOrder),
        createdAt: (data as CreatedOrder).createdAt ?? new Date().toISOString(),
      });
      if (data.editToken !== undefined) setEditToken(data.editToken ?? null);
      setLastSubmittedPayload(snapshot);
      if (data.totalMinor === 0 || data.status === "CONFIRMED") {
        setSubmitted(true);
        goToStep(5);
      } else {
        goToStep(4);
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
    const payer = (payment.payerName.trim() || form.customerName.trim());
    if (payer.length < 2) e.payerName = t.form.errPayer;
    const utrTrim = payment.upiReference.trim();
    // UTR is optional; only validate minimum length if entered
    if (utrTrim.length > 0 && utrTrim.length < 4) e.upiReference = t.form.errUtr;
    setPayErrors(e);
    if (Object.keys(e).length) return;

    setPayBusy(true);
    setFormError("");
    try {
      const fd = new FormData();
      fd.set("payerName", payer);
      fd.set("upiReference", utrTrim);
      if (screenshot) fd.set("screenshot", screenshot);
      const response = await fetch(`/api/suvarna/orders/${created.reference}/payment`, { method: "POST", body: fd });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        if (data.errors) setPayErrors(data.errors);
        else setFormError(data.error || t.form.networkError);
        return;
      }
      setSubmitted(true);
      goToStep(5);
    } catch {
      setFormError(t.form.networkError);
    } finally {
      setPayBusy(false);
    }
  }

  const waClinic = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(
    created ? `Namaste, I have a question about my Suvarnaprashan order ${created.reference}.` : "Namaste, I have a question about ordering Suvarnaprashan."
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
  // Can return to Steps 0/1 whenever the user actually filled details in this browser
  // and the order hasn't been finalized yet.
  const canEditPrevious = !submitted && step < 5 && (!created || Boolean(editToken));
  const infoOpenId = pinnedInfo ?? hoverInfo;

  return (
    // data-patient-enquiry makes the global FloatingActions slide away while this
    // form is on screen — the same avoidance logic used by appointment booking.
    <div data-patient-enquiry>
      <GoldBurst burst={burst} />
      <ol className="mb-6 grid grid-cols-5 gap-1 sm:gap-1.5" aria-label="Order progress">
        {stepLabels.map((label, i) => {
          const completed = i < step || (step === 5 && submitted);
          const active = i === step;
          const clickable = i < step && canEditPrevious;
          const pillCls = cn(
            "flex h-full w-full items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-[10px] font-semibold transition sm:px-2 sm:text-[12px]",
            completed
              ? "bg-forest-950 text-saffron-300"
              : active
                ? "bg-saffron-500/20 text-forest-950 ring-1 ring-saffron-500/50"
                : "bg-cream-100 text-forest-700/60"
          );
          return (
            <li key={label} aria-current={active ? "step" : undefined}>
              {clickable ? (
                <button
                  type="button"
                  onClick={() => goToStep(i)}
                  className={cn(pillCls, "cursor-pointer hover:bg-forest-900")}
                >
                  <Check className="hidden h-3 w-3 shrink-0 sm:inline" strokeWidth={3} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ) : (
                <span className={pillCls}>
                  {completed && <Check className="hidden h-3 w-3 shrink-0 sm:inline" strokeWidth={3} aria-hidden="true" />}
                  <span>{label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {formError && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-800">
          {formError}
        </p>
      )}

      {/* STEP 0 — type + benefits only */}
      {step === 0 && (
        <div className="space-y-5">
          {/* Variant choice */}
          <fieldset>
            <legend className={labelCls}>{t.variants.heading}</legend>
            <div className="grid gap-4 md:grid-cols-2">
              {(["customized", "regular"] as ProductVariantId[]).map((id) => {
                const v = product[id];
                const selected = variant === id;
                const isCustom = id === "customized";
                const saved = v.strikeMinor && v.strikeMinor > v.priceMinor ? v.strikeMinor - v.priceMinor : 0;
                const cardSaved = saved * form.quantity;
                const modalOpen = infoOpenId === id;
                return (
                  <div
                    key={id}
                    data-on={selected}
                    className={cn(
                      "relative flex flex-col rounded-2xl transition-all duration-300",
                      isCustom
                        ? selected
                          ? "sv-lux-card ring-4 ring-saffron-400 shadow-xl"
                          : "border-2 border-saffron-400/50 bg-[#161208]/90 text-cream-100 hover:border-saffron-400 shadow-sm"
                        : selected
                          ? "border-2 border-forest-950 bg-forest-950/[0.04] ring-4 ring-forest-950/20 shadow-lg"
                          : "border-2 border-forest-900/15 bg-white text-forest-950 hover:border-forest-900/35",
                      modalOpen && "z-40"
                    )}
                  >
                    {isCustom && <span className="sv-sheen-layer" aria-hidden="true" />}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={(e) => {
                        const box = e.currentTarget.getBoundingClientRect();
                        // Keyboard activation has no pointer position, so start from the card's centre.
                        chooseVariant(id, e.clientX ? { x: e.clientX, y: e.clientY } : { x: box.left + box.width / 2, y: box.top + box.height / 2 });
                      }}
                      className="relative flex flex-1 flex-col p-5 text-left"
                    >
                      {isCustom && (
                        <span className="sv-gold-fill mb-2.5 inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em]">
                          <Crown className="h-3 w-3" aria-hidden="true" />
                          {t.luxe.ribbon}
                        </span>
                      )}
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-bold">
                          <span className={cn(isCustom ? "sv-foil font-display text-[20px] leading-snug" : "text-[16px] text-forest-950")}>
                            {isCustom ? t.variants.customized : t.variants.regular}
                          </span>
                          {selected && (
                            <span
                              className={cn(
                                "ml-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide shadow-xs",
                                isCustom ? "bg-saffron-400 text-forest-950" : "bg-forest-950 text-cream-50"
                              )}
                            >
                              <Check className="h-3 w-3" strokeWidth={3.5} />
                              {t.form.selectedBadge}
                            </span>
                          )}
                        </span>
                        <span
                          className={cn(
                            "grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors",
                            selected
                              ? isCustom
                                ? "border-saffron-400 bg-saffron-400 text-forest-950"
                                : "border-forest-950 bg-forest-950 text-cream-50"
                              : isCustom
                                ? "border-saffron-300/40 bg-transparent text-transparent"
                                : "border-forest-900/25 bg-transparent text-transparent"
                          )}
                        >
                          {selected && <Check className="h-3 w-3" strokeWidth={3.5} />}
                        </span>
                      </span>
                      <span className={cn("mt-0.5 block text-[10.5px] font-semibold uppercase tracking-[0.1em]", isCustom ? "text-saffron-300" : "text-saffron-700")}>
                        {isCustom ? t.variants.customBadge : t.variants.regularBadge}
                      </span>
                      <span className={cn("mt-2 hidden text-[13px] leading-relaxed sm:block", isCustom ? "text-cream-100/85" : "text-forest-800/75")}>
                        {isCustom ? t.variants.customDesc : t.variants.regularDesc}
                      </span>
                      <span className="mt-auto flex w-full flex-wrap items-center gap-2 pt-3">
                        <span className={cn("font-bold", isCustom ? "font-display text-[26px] text-[#fbe6a8]" : "text-[19px] text-forest-950")}>{formatMinor(v.priceMinor, "INR")}</span>
                        {saved > 0 && (
                          <span className={cn("text-[13px] line-through", isCustom ? "text-cream-100/50" : "text-forest-900/45")}>{formatMinor(v.strikeMinor!, "INR")}</span>
                        )}
                        {cardSaved > 0 && (
                          <span className={cn("ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold shadow-sm", isCustom ? "bg-saffron-300 text-forest-950" : "bg-emerald-700 text-white")}>
                            <TrendingDown className="h-3 w-3" aria-hidden="true" />
                            {(form.quantity > 1 ? t.variants.saveTotal : t.variants.save).replace("{amount}", formatMinor(cardSaved, "INR"))}
                          </span>
                        )}
                      </span>
                    </button>

                    {/* Sibling footer inside the Type card with the hover/tap details modal */}
                    <div className={cn("relative flex items-center justify-between gap-3 border-t px-5 py-3", isCustom ? "border-saffron-300/15" : "border-forest-900/10")}>
                      <span className={cn("min-w-0 flex-1 text-[11.5px] leading-snug", isCustom ? "text-cream-100/70" : "text-forest-700/75")}>{v.packLabel}</span>
                      <TypeDetailsModal
                        variant={v}
                        quantity={form.quantity}
                        open={modalOpen}
                        onOpenHover={() => openInfoHover(id)}
                        onCloseHover={() => closeInfoHover(id)}
                        onTogglePin={() => setPinnedInfo((curr) => (curr === id ? null : id))}
                        onClose={() => {
                          setHoverInfo((curr) => (curr === id ? null : curr));
                          setPinnedInfo((curr) => (curr === id ? null : curr));
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            {variant === "customized" && <p className="mt-2.5 rounded-xl bg-saffron-500/10 px-3.5 py-2 text-[12.5px] leading-relaxed text-forest-800">{t.variants.customNote}</p>}
          </fieldset>

{extraPerBottle > 0 && (
            <CompareCard variant={variant} extraPerBottleMinor={extraPerBottle} onUpgrade={(origin) => chooseVariant("customized", origin)} />
          )}

          <button
            type="button"
            onClick={() => goToStep(1)}
            className={cn("w-full rounded-full px-6 py-3.5 text-sm font-semibold transition", primaryBtn)}
          >
            {t.form.continueDetails}
          </button>

          <div className="pt-1">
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
          </div>
        </div>
      )}

      {/* STEP 1 — contact + child details */}
      {step === 1 && (
        <div className="space-y-5">
          <div>
            <h3 className="font-display text-[22px] leading-snug text-forest-950">{stepLabels[1]}</h3>
            <p className="mt-1 text-[13px] text-forest-800/70">{t.form.sub}</p>
          </div>
<div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className={labelCls} htmlFor="sv-name">{t.form.fullName}</label>
              <input id="sv-name" aria-invalid={Boolean(errors.customerName) || undefined} className={inputCls(Boolean(errors.customerName))} value={form.customerName} onChange={(e) => set("customerName", e.target.value)} autoComplete="name" placeholder={t.form.fullNamePh} />
              {errors.customerName && <p className="mt-1 text-xs text-red-600">{errors.customerName}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-phone">{t.form.phone}</label>
              <input id="sv-phone" aria-invalid={Boolean(errors.phone) || undefined} className={inputCls(Boolean(errors.phone))} value={form.phone} onChange={(e) => set("phone", e.target.value)} autoComplete="tel" inputMode="tel" placeholder={t.form.phonePh} />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-email">{t.form.email}</label>
              <input id="sv-email" type="email" aria-invalid={Boolean(errors.email) || undefined} className={inputCls(Boolean(errors.email))} value={form.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" placeholder={t.form.emailPh} />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>
          </div>

<div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="sv-child">{t.form.childName}</label>
              <input id="sv-child" className={inputCls()} value={form.childName} onChange={(e) => set("childName", e.target.value)} placeholder={t.form.childNamePh} />
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-dob">{t.form.childDob}</label>
              <input
                id="sv-dob"
                type="date"
                className={inputCls(Boolean(errors.childDob))}
                value={form.childDob}
                max={todayIso()}
                onChange={(e) => {
                  const dob = e.target.value;
                  setForm((f) => ({ ...f, childDob: dob, childAge: dob ? formatAge(dob) : "" }));
                  setErrors((current) => ({ ...current, childDob: "" }));
                }}
                aria-invalid={Boolean(errors.childDob) || undefined}
              />
              {calculatedAge && (
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-800" aria-live="polite">
                  {t.form.calculatedAge}: <strong>{calculatedAge}</strong>
                </p>
              )}
              {errors.childDob && <p className="mt-1 text-xs text-red-600">{errors.childDob}</p>}
            </div>
          </div>

<input type="text" name="website" value={form.website} onChange={(e) => set("website", e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => goToStep(0)} className="rounded-full border border-forest-900/20 px-5 py-3 text-sm font-semibold text-forest-900 transition hover:bg-cream-100">
              {t.form.back}
            </button>
            <button
              type="button"
              onClick={() => { if (validateContact()) goToStep(2); }}
              className={cn("flex-1 rounded-full px-6 py-3.5 text-sm font-semibold transition", primaryBtn)}
            >
              {t.form.continueDelivery}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 — delivery address + quantity */}
      {step === 2 && (
        <div className="space-y-5">
          <div>
            <h3 className="font-display text-[22px] leading-snug text-forest-950">{stepLabels[2]}</h3>
            <p className="mt-1 text-[13px] text-forest-800/70">{t.form.addressTitle}</p>
          </div>
<fieldset className="space-y-4 rounded-2xl border border-forest-900/10 bg-cream-100/50 p-4 sm:p-5">
            <legend className="flex items-center gap-1.5 px-1 text-[12px] font-bold uppercase tracking-[0.12em] text-forest-900">
              <PackageCheck className="h-4 w-4 text-saffron-700" /> {t.form.addressTitle}
            </legend>
            <div>
              <label className={labelCls} htmlFor="sv-addr1">{t.form.addr1}</label>
              <input id="sv-addr1" aria-invalid={Boolean(errors.addressLine1) || undefined} className={inputCls(Boolean(errors.addressLine1))} value={form.addressLine1} onChange={(e) => set("addressLine1", e.target.value)} autoComplete="street-address" placeholder={t.form.addr1Ph} />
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
                <input id="sv-city" aria-invalid={Boolean(errors.city) || undefined} className={inputCls(Boolean(errors.city))} value={form.city} onChange={(e) => set("city", e.target.value)} autoComplete="address-level2" />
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
                  aria-invalid={Boolean(errors.state) || undefined}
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
                <input id="sv-pin" aria-invalid={Boolean(errors.pincode) || undefined} className={inputCls(Boolean(errors.pincode))} value={form.pincode} onChange={(e) => set("pincode", e.target.value)} autoComplete="postal-code" inputMode="numeric" maxLength={6} placeholder="452001" />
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
            </div>
            <div>
              <label className={labelCls} htmlFor="sv-notes">{t.form.notes}</label>
              <input id="sv-notes" className={inputCls()} value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder={t.form.notesPh} />
            </div>
          </div>

<input type="text" name="website" value={form.website} onChange={(e) => set("website", e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden />

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-saffron-500/35 bg-cream-50 px-4 py-3">
            <span className="text-[12.5px] font-semibold text-forest-900">
              {isLux ? t.variants.customized : t.variants.regular} · {form.quantity} {form.quantity > 1 ? t.form.bottles : t.form.bottle}
            </span>
            <span className="flex flex-wrap items-center gap-2">
              {totalSavings > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                  <TrendingDown className="h-3 w-3" aria-hidden="true" />
                  {t.deal.youSaveLabel} {formatMinor(totalSavings, "INR")}
                </span>
              )}
              <span className="font-display text-[22px] font-bold text-forest-950">{formatMinor(previewTotal, "INR")}</span>
            </span>
          </div>

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => goToStep(1)} className="rounded-full border border-forest-900/20 px-5 py-3 text-sm font-semibold text-forest-900 transition hover:bg-cream-100">
              {t.form.back}
            </button>
            <button
              type="button"
              onClick={() => { if (validateDetails()) goToStep(3); }}
              className={cn("flex-1 rounded-full px-6 py-3.5 text-sm font-semibold transition", primaryBtn)}
            >
              {t.form.continue}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3 — review + coupon */}
      {step === 3 && (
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
            {(form.childName || form.childAge || form.childDob) && (
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-forest-700">Child</dt>
                <dd className="text-right text-forest-950">
                  {form.childName || "—"}{form.childAge ? ` · ${calculatedAge || form.childAge}` : ""}
                </dd>
              </div>
            )}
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
            {productSaved > 0 && (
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
            {totalSavings > 0 && (
              <div className="my-1 flex justify-between gap-4 rounded-xl bg-emerald-700 px-3 py-2 font-bold text-white">
                <dt className="flex items-center gap-1.5">
                  <TrendingDown className="h-4 w-4 text-saffron-300" aria-hidden="true" />
                  {t.deal.totalSavedLabel}
                </dt>
                <dd className="text-right">{formatMinor(totalSavings, "INR")}</dd>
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
            <button type="button" onClick={() => goToStep(2)} className="rounded-full border border-forest-900/20 px-5 py-3 text-sm font-semibold text-forest-900 transition hover:bg-cream-100">
              {t.form.back}
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => void placeOrder()}
              className={cn("flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition disabled:opacity-60", primaryBtn)}
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="h-4 w-4" />}
              {creating
                ? t.form.submitting
                : previewTotal === 0
                  ? t.form.placeOrderFree
                  : (created && editToken ? t.form.continuePayment : t.form.placeOrder).replace("{amount}", formatMinor(previewTotal, "INR"))}
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-[12px] text-forest-700/75">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            {t.form.noChargeNote}
          </p>
        </div>
      )}

      {/* STEP 4 — payment */}
      {step === 4 && created && (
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
            {createdMrpTotal > created.subtotalMinor && (
              <div className="flex justify-between gap-4 py-2 text-forest-700/75">
                <dt>{t.deal.mrpTotal}</dt>
                <dd className="text-right line-through">{formatMinor(createdMrpTotal, "INR")}</dd>
              </div>
            )}
            {createdProductSaved > 0 && (
              <div className="flex justify-between gap-4 py-2 font-semibold text-emerald-800">
                <dt className="flex items-center gap-1.5">
                  <TrendingDown className="h-4 w-4" aria-hidden="true" />
                  {t.deal.priceSavings}
                </dt>
                <dd className="text-right">− {formatMinor(createdProductSaved, "INR")}</dd>
              </div>
            )}
            {created.discountMinor > 0 && (
              <div className="flex justify-between gap-4 py-2 text-emerald-800">
                <dt>{t.form.couponSavings}{created.couponCode ? ` (${created.couponCode})` : ""}</dt>
                <dd className="text-right font-semibold">− {formatMinor(created.discountMinor, "INR")}</dd>
              </div>
            )}
            {createdTotalSavings > 0 && (
              <div className="my-1 flex justify-between gap-4 rounded-xl bg-emerald-700 px-3 py-2 font-bold text-white">
                <dt className="flex items-center gap-1.5">
                  <TrendingDown className="h-4 w-4 text-saffron-300" aria-hidden="true" />
                  {t.deal.totalSavedLabel}
                </dt>
                <dd className="text-right">{formatMinor(createdTotalSavings, "INR")}</dd>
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
                  {createdTotalSavings > 0 && (
                    <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-[11.5px] font-bold text-white">
                      <TrendingDown className="h-3 w-3 text-saffron-300" aria-hidden="true" />
                      {t.deal.youSaveLabel} {formatMinor(createdTotalSavings, "INR")}
                    </p>
                  )}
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
                <input
                  id="sv-payer"
                  className={inputCls(Boolean(payErrors.payerName))}
                  value={payment.payerName || form.customerName}
                  onChange={(e) => setPayment((p) => ({ ...p, payerName: e.target.value }))}
                  placeholder={t.form.fullNamePh}
                />
                {payErrors.payerName && <p className="mt-1 text-xs text-red-600">{payErrors.payerName}</p>}
              </div>
              <div>
                <label className={labelCls} htmlFor="sv-utr">{t.form.utrOptional}</label>
                <input
                  id="sv-utr"
                  className={inputCls(Boolean(payErrors.upiReference))}
                  value={payment.upiReference}
                  onChange={(e) => setPayment((p) => ({ ...p, upiReference: e.target.value }))}
                  placeholder={t.form.utrPh}
                />
                <p className="mt-1 text-[11px] text-forest-700/70">{t.form.utrHint}</p>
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
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              {canEditPrevious && (
                <button
                  type="button"
                  disabled={payBusy}
                  onClick={() => goToStep(3)}
                  className="rounded-full border border-forest-900/20 px-5 py-3.5 text-sm font-semibold text-forest-900 transition hover:bg-cream-100 disabled:opacity-50"
                >
                  {t.form.backToReview}
                </button>
              )}
              <button
                type="button"
                disabled={payBusy}
                onClick={() => void submitPayment()}
                className={cn("flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition disabled:opacity-60", primaryBtn)}
              >
                {payBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                {payBusy ? t.form.submitting : t.form.submitPayment}
              </button>
            </div>
            <p className="text-center text-[12px] text-forest-700/75">{t.form.verifyNote}</p>
          </div>
        </div>
      )}

      {/* STEP 5 — done */}
      {step === 5 && created && (
        <div className="space-y-6 text-center">
          {/* Gold Drop Celebration (Swarna Bindu) with health reassurance and delivery timeline */}
          <GoldPartyCelebration firstName={firstName} />

          {createdTotalSavings > 0 && (
            <div className="mx-auto max-w-lg rounded-2xl border border-emerald-700/20 bg-emerald-700 px-5 py-4 text-left text-white shadow-lg shadow-emerald-900/15">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[13px] font-bold">
                  <TrendingDown className="h-5 w-5 text-saffron-300" aria-hidden="true" />
                  {t.deal.totalSavedLabel}
                </span>
                <strong className="font-display text-[26px] leading-none">{formatMinor(createdTotalSavings, "INR")}</strong>
              </div>
              {(createdProductSaved > 0 || created.discountMinor > 0) && (
                <p className="mt-2 text-[12px] leading-relaxed text-emerald-50">
                  {createdProductSaved > 0 && `${t.deal.priceSavings}: ${formatMinor(createdProductSaved, "INR")}`}
                  {createdProductSaved > 0 && created.discountMinor > 0 ? " · " : ""}
                  {created.discountMinor > 0 && `${t.form.couponSavings}: ${formatMinor(created.discountMinor, "INR")}`}
                </p>
              )}
            </div>
          )}

          {created.status === "CONFIRMED" || created.totalMinor === 0 ? (
            <p className="mx-auto max-w-md text-[14px] leading-relaxed text-forest-800/85">
              {created.totalMinor === 0 ? t.form.confirmedBodyFree : t.form.confirmedBodyPaid}
            </p>
          ) : (
            <p className="mx-auto max-w-md text-[14px] leading-relaxed text-forest-800/85">
              {t.form.receivedBody.replace("{ref}", created.reference)}
            </p>
          )}

          {/* Order Summary Card */}
          <dl className="mx-auto max-w-lg divide-y divide-forest-900/10 rounded-2xl border border-forest-900/10 bg-white p-5 text-left text-[13.5px] shadow-xs">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-forest-700">{t.form.orderRef}</dt>
              <dd className="font-mono font-bold text-forest-950">{created.reference}</dd>
            </div>
            {created.createdAt && !Number.isNaN(new Date(created.createdAt).getTime()) && (
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-forest-700">{t.form.orderDate}</dt>
                <dd className="text-right font-medium text-forest-950">
                  {new Date(created.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-forest-700">{t.form.productLabel}</dt>
              <dd className="text-right font-medium text-forest-950">{created.productName} × {created.quantity}</dd>
            </div>
            {form.childName && (
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-forest-700">Child</dt>
                <dd className="text-right text-forest-950">{form.childName}{form.childAge ? ` · ${form.childAge}` : ""}</dd>
              </div>
            )}
            {createdMrpTotal > created.subtotalMinor && (
              <div className="flex justify-between gap-4 py-2.5 text-forest-700/75">
                <dt>{t.deal.mrpTotal}</dt>
                <dd className="text-right line-through">{formatMinor(createdMrpTotal, "INR")}</dd>
              </div>
            )}
            {createdTotalSavings > 0 && (
              <div className="my-1 flex justify-between gap-4 rounded-xl bg-emerald-700 px-3 py-2 font-bold text-white">
                <dt className="flex items-center gap-1.5">
                  <TrendingDown className="h-4 w-4 text-saffron-300" aria-hidden="true" />
                  {t.deal.totalSavedLabel}
                </dt>
                <dd className="text-right">{formatMinor(createdTotalSavings, "INR")}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-forest-700">{t.form.amountPaid}</dt>
              <dd className="text-right text-[16px] font-bold text-forest-950">{formatMinor(created.totalMinor, "INR")}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-forest-700">{t.form.deliverTo}</dt>
              <dd className="text-right text-forest-900/80 text-[12.5px]">
                {form.customerName} · {form.city}, {form.state} {form.pincode}
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-forest-700">{t.form.statusLabel}</dt>
              <dd className="text-right font-semibold text-amber-800">
                {created.status === "CONFIRMED" || created.totalMinor === 0 ? t.form.statusConfirmed : t.form.statusPending}
              </dd>
            </div>
          </dl>

          {/* Order summary image: preview, send to the doctor, download */}
          <OrderCardShare
            data={{
              reference: created.reference,
              productName: created.productName,
              variantName: created.variant === "customized" ? "Customized for my child" : "Regular",
              quantity: created.quantity,
              totalFormatted: formatMinor(created.totalMinor, "INR"),
              mrpTotalFormatted: createdMrpTotal > created.subtotalMinor ? formatMinor(createdMrpTotal, "INR") : "",
              productSavingsFormatted: createdProductSaved > 0 ? formatMinor(createdProductSaved, "INR") : "",
              couponSavingsFormatted: created.discountMinor > 0 ? formatMinor(created.discountMinor, "INR") : "",
              totalSavingsFormatted: createdTotalSavings > 0 ? formatMinor(createdTotalSavings, "INR") : "",
              orderDateFormatted: created.createdAt && !Number.isNaN(new Date(created.createdAt).getTime())
                ? new Date(created.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                : "",
              customerName: form.customerName,
              childName: form.childName,
              childAge: form.childAge,
              address: [form.addressLine1, form.addressLine2, form.city, form.state, form.pincode].filter(Boolean).join(", "),
              statusText: created.status === "CONFIRMED" || created.totalMinor === 0 ? "Confirmed" : "Payment verification pending",
            }}
            message={t.form.informDoctorMsg
              .replace("{ref}", created.reference)
              .replace("{product}", created.productName)
              .replace("{qty}", String(created.quantity))
              .replace("{name}", form.childName || form.customerName || created.reference)}
          />

          {/* Share Unique Order Link */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Namaste! Here are the details for my Suvarnaprashan order (${created.reference}) from Dr. Priyanka Likhar's clinic: ${typeof window !== "undefined" ? window.location.origin : SITE.siteUrl}/suvarnaprashan?ref=${created.reference}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/20 bg-white px-4 py-2 text-[12.5px] font-semibold text-forest-900 transition hover:bg-cream-100"
            >
              <Share2 className="h-3.5 w-3.5" />
              {t.form.sharePage}
            </a>
            <button
              type="button"
              onClick={() => {
                const uniqueLink = `${typeof window !== "undefined" ? window.location.origin : SITE.siteUrl}/suvarnaprashan?ref=${created.reference}`;
                void navigator.clipboard?.writeText(uniqueLink);
                setShareCopied(true);
                setTimeout(() => setShareCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/20 bg-white px-4 py-2 text-[12.5px] font-semibold text-forest-900 transition hover:bg-cream-100"
            >
              {shareCopied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              {shareCopied ? "Link copied!" : "Copy unique link"}
            </button>
          </div>

          <ReferFriendsCard compact />
          <p className="text-[12px] text-forest-700/70">{t.form.saveRef.replace("{ref}", created.reference)}</p>
        </div>
      )}
    </div>
  );
}
