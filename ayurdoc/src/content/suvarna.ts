/* Suvarnaprashan order page domain: product variants, coupon maths and order
   references. Pure module — safe on server routes and client components.
   Money is always integer paise (INR); display uses formatMinor from vopd. */

export const SUVARNA_ORDER_PATH = "/suvarnaprashan";

export type CouponKind = "fixed" | "percent";
export type ProductVariantId = "regular" | "customized";

export type ProductVariant = {
  id: ProductVariantId;
  /** Admin-edited variant name; the customer UI may show its own i18n label instead. */
  name: string;
  tagline: string | null;
  description: string;
  packLabel: string;
  priceMinor: number;
  strikeMinor: number | null;
  active: boolean;
};

export type SuvarnaProduct = {
  regular: ProductVariant;
  customized: ProductVariant;
};

export const VARIANT_IDS: ProductVariantId[] = ["regular", "customized"];

export function isProductVariantId(value: unknown): value is ProductVariantId {
  return value === "regular" || value === "customized";
}

export const DEFAULT_PRODUCT: SuvarnaProduct = {
  regular: {
    id: "regular",
    name: "Regular Suvarnaprashan Drops — Monthly Course",
    tagline: "Classical Swarna (gold) herb drops for immunity, intellect & growth",
    description:
      "Quality-verified, labelled Suvarnaprashan drops prepared under classical guidance. One bottle covers one monthly course for one child. Share your child's name and age while ordering so the clinic can note the standard dose schedule with your order.",
    packLabel: "10 ml bottle • approx. 30 doses • 1 monthly course",
    priceMinor: 149900, // ₹1,499
    strikeMinor: 199900, // ₹1,999
    active: true,
  },
  customized: {
    id: "customized",
    name: "Customized Suvarnaprashan — made specifically for your child",
    tagline: "Dr. Priyanka personally formulates it for your child's age, Prakriti and health needs",
    description:
      "A personalised Suvarnaprashan preparation created by Dr. Priyanka specifically for your child after reviewing age, digestion (Agni), Prakriti, immunity and any ongoing concerns. The custom herbal combination, dose and schedule are noted with the order; a brief clinic/online assessment may be recommended before preparation.",
    packLabel: "Personalised 10 ml bottle • custom herbal combination • 1 monthly course",
    priceMinor: 219900, // ₹2,199
    strikeMinor: 279900, // ₹2,799
    active: true,
  },
};

export function getVariant(product: SuvarnaProduct, variant: ProductVariantId | string | null | undefined): ProductVariant {
  return variant === "customized" ? product.customized : product.regular;
}

export type CouponPreview = {
  code: string;
  kind: CouponKind;
  label: string; // e.g. "₹100 off" or "10% off"
  discountMinor: number;
};

/** Discount for a coupon against a subtotal. Fixed discounts never exceed the
 *  subtotal; percent discounts are floored to whole paise. */
export function computeDiscount(
  coupon: { kind: string; valueMinor: number | null; percent: number | null },
  subtotalMinor: number
): number {
  if (subtotalMinor <= 0) return 0;
  if (coupon.kind === "percent") {
    const pct = Math.min(90, Math.max(0, coupon.percent ?? 0));
    return Math.floor((subtotalMinor * pct) / 100);
  }
  return Math.min(subtotalMinor, Math.max(0, coupon.valueMinor ?? 0));
}

export function couponLabel(coupon: { kind: string; valueMinor: number | null; percent: number | null }): string {
  if (coupon.kind === "percent") return `${coupon.percent ?? 0}% off`;
  const rupees = (coupon.valueMinor ?? 0) / 100;
  return `₹${Number.isInteger(rupees) ? rupees.toLocaleString("en-IN") : rupees.toFixed(2)} off`;
}

/** Order reference shown to the customer, e.g. "SUV-7K2Q9X4M". */
export function isOrderReference(value: string): boolean {
  return /^SUV-[A-Z0-9]{6,12}$/.test(value);
}

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAYMENT_VERIFICATION_PENDING",
  "CONFIRMED",
  "DISPATCHED",
  "DELIVERED",
  "REJECTED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
