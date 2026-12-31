/* Server-side validation for Suvarnaprashan orders, coupons and the product
   price. The browser is never trusted for money: totals are recomputed from
   the stored product price and coupon row on every request. */

import type { ProductVariantId } from "@/content/suvarna";
import { formatAge, parseDob } from "@/lib/age";

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> };

const PHONE = /^[+\d][\d\s\-()]{6,18}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PINCODE = /^\d{6}$/;

function trim(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export type OrderInput = {
  customerName: string;
  phone: string;
  email: string;
  childName?: string;
  childDob?: string;
  childAge?: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  notes?: string;
  quantity: number;
  variant: ProductVariantId;
  couponCode?: string;
  website?: string; // honeypot
};

export function validateOrder(raw: unknown): ValidationResult<OrderInput> {
  const body = (raw ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const customerName = trim(body.customerName, 120);
  if (customerName.length < 2) errors.customerName = "Please enter your full name.";

  const phone = trim(body.phone, 20);
  if (!PHONE.test(phone)) errors.phone = "Please enter a valid mobile number.";

  const email = trim(body.email, 160);
  if (!EMAIL.test(email)) errors.email = "Please enter a valid email — your order confirmation is sent there.";

  const addressLine1 = trim(body.addressLine1, 200);
  if (addressLine1.length < 6) errors.addressLine1 = "Please enter your house / street address.";

  const city = trim(body.city, 80);
  if (!city) errors.city = "Please enter your city.";

  const state = trim(body.state, 80);
  if (!state) errors.state = "Please enter your state.";

  const pincode = trim(body.pincode, 10);
  if (!PINCODE.test(pincode)) errors.pincode = "Please enter a valid 6-digit PIN code.";

  const quantityRaw = typeof body.quantity === "number" ? body.quantity : Number(body.quantity);
  const quantity = Number.isInteger(quantityRaw) ? quantityRaw : NaN;
  if (!quantity || quantity < 1 || quantity > 10) errors.quantity = "Quantity must be between 1 and 10.";

  const variant: ProductVariantId = body.variant === "customized" ? "customized" : "regular";
  const childDobRaw = trim(body.childDob, 10);
  const childDob = childDobRaw || undefined;
  if (childDob && !parseDob(childDob)) errors.childDob = "Please select a valid date of birth that is not in the future.";
  // Never trust a browser-supplied age when a DOB is present.
  const childAge = childDob ? formatAge(childDob) || undefined : trim(body.childAge, 40) || undefined;

  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    value: {
      customerName,
      phone,
      email,
      childName: trim(body.childName, 120) || undefined,
      childDob,
      childAge,
      addressLine1,
      addressLine2: trim(body.addressLine2, 200) || undefined,
      landmark: trim(body.landmark, 200) || undefined,
      city,
      state,
      pincode,
      notes: trim(body.notes, 1000) || undefined,
      quantity,
      variant,
      couponCode: trim(body.couponCode, 40).toUpperCase() || undefined,
      website: trim(body.website, 200) || undefined,
    },
  };
}

export type VariantInput = {
  name: string;
  tagline?: string;
  description: string;
  packLabel: string;
  priceRupees: number;
  strikeRupees: number | null;
  active: boolean;
};

export type ProductInput = {
  regular: VariantInput;
  customized: VariantInput;
};

function validateVariant(raw: unknown, prefix: string, errors: Record<string, string>): VariantInput | null {
  const body = (raw ?? {}) as Record<string, unknown>;
  const name = trim(body.name, 160);
  if (name.length < 4) errors[`${prefix}Name`] = "Enter a product name (at least 4 characters).";

  const description = trim(body.description, 2000);
  if (description.length < 20) errors[`${prefix}Description`] = "Enter a short product description.";

  const packLabel = trim(body.packLabel, 120);
  if (!packLabel) errors[`${prefix}PackLabel`] = "Enter the pack size, e.g. “10 ml bottle • 1 monthly course”.";

  const priceRupees = Number(body.priceRupees);
  if (!Number.isFinite(priceRupees) || priceRupees < 1 || priceRupees > 100000) {
    errors[`${prefix}Price`] = "Enter a selling price between ₹1 and ₹1,00,000.";
  }

  let strikeRupees: number | null = null;
  if (body.strikeRupees !== null && body.strikeRupees !== undefined && body.strikeRupees !== "") {
    strikeRupees = Number(body.strikeRupees);
    if (!Number.isFinite(strikeRupees) || strikeRupees < 0 || strikeRupees > 200000) {
      errors[`${prefix}Strike`] = "MRP must be between ₹0 and ₹2,00,000 (or leave it blank).";
    }
  }

  if (Object.keys(errors).some((key) => key.startsWith(prefix))) return null;
  return {
    name,
    tagline: trim(body.tagline, 200) || undefined,
    description,
    packLabel,
    priceRupees,
    strikeRupees,
    active: body.active !== false,
  };
}

export function validateProduct(raw: unknown): ValidationResult<ProductInput> {
  const body = (raw ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  // The admin posts { regular: {...}, customized: {...} }; the flat single-variant
  // shape from the first release is accepted as the regular variant for safety.
  const regularRaw = (body.regular ?? body) as unknown;
  const customizedRaw = (body.customized ?? null) as unknown;

  const regular = validateVariant(regularRaw, "regular", errors);
  const customized = customizedRaw ? validateVariant(customizedRaw, "custom", errors) : null;
  if (!customized) errors.customPrice = "Set a selling price for the customized variant.";

  if (Object.keys(errors).length || !regular || !customized) {
    return { ok: false, errors };
  }
  return { ok: true, value: { regular, customized } };
}

export type CouponInput = {
  code: string;
  kind: "fixed" | "percent";
  valueRupees: number | null;
  percent: number | null;
  maxUses: number | null;
  expiresAt: string | null;
  active: boolean;
};

export function validateCoupon(raw: unknown): ValidationResult<CouponInput> {
  const body = (raw ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const code = trim(body.code, 40).toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(code)) {
    errors.code = "Coupon code must be 3–40 letters, numbers, - or _ (e.g. FIRST100).";
  }

  const kind = body.kind === "percent" ? "percent" : body.kind === "fixed" ? "fixed" : null;
  if (!kind) errors.kind = "Choose a discount type.";

  let valueRupees: number | null = null;
  let percent: number | null = null;
  if (kind === "fixed") {
    valueRupees = Number(body.valueRupees);
    if (!Number.isFinite(valueRupees) || valueRupees < 1 || valueRupees > 100000) {
      errors.valueRupees = "Enter a flat discount between ₹1 and ₹1,00,000.";
    }
  }
  if (kind === "percent") {
    percent = Number(body.percent);
    if (!Number.isInteger(percent) || percent < 1 || percent > 90) {
      errors.percent = "Enter a percentage between 1 and 90.";
    }
  }

  let maxUses: number | null = null;
  if (body.maxUses !== null && body.maxUses !== undefined && body.maxUses !== "") {
    maxUses = Number(body.maxUses);
    if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100000) {
      errors.maxUses = "Max uses must be a whole number (or leave blank for unlimited).";
    }
  }

  let expiresAt: string | null = null;
  if (typeof body.expiresAt === "string" && body.expiresAt.trim()) {
    const when = new Date(body.expiresAt);
    if (Number.isNaN(when.getTime())) errors.expiresAt = "Enter a valid expiry date.";
    else expiresAt = when.toISOString();
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { code, kind: kind as "fixed" | "percent", valueRupees, percent, maxUses, expiresAt, active: body.active !== false },
  };
}

export function validateOrderPayment(raw: { payerName: unknown; upiReference: unknown }): ValidationResult<{ payerName: string; upiReference: string | null }> {
  const errors: Record<string, string> = {};
  const payerName = trim(raw.payerName, 120);
  if (payerName.length < 2) errors.payerName = "Enter the name of the person who paid.";
  const upiReference = trim(raw.upiReference, 80);
  if (upiReference && upiReference.length < 4) errors.upiReference = "If entering a UTR, enter at least 4 characters.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { payerName, upiReference: upiReference || null } };
}
