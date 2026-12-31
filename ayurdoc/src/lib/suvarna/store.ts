/* Suvarnaprashan order persistence. All money is recomputed on the server from
   the stored product price and coupon row — the browser never sets a total.
   Mirrors the VOPD booking flow: order → UPI payment submitted → the clinic
   verifies it in its bank/UPI account → order CONFIRMED + confirmation email. */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, isDatabaseConfigured } from "@/db";
import {
  suvarnaCoupons,
  suvarnaOrders,
  suvarnaPaymentScreenshots,
  suvarnaProductSettings,
  type SuvarnaCouponRow,
  type SuvarnaOrder,
} from "@/db/schema";
import {
  DEFAULT_PRODUCT,
  computeDiscount,
  couponLabel,
  getVariant,
  type CouponPreview,
  type SuvarnaProduct,
} from "@/content/suvarna";
import type { CouponInput, OrderInput, ProductInput } from "./validation";

export class SuvarnaError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

let schemaPromise: Promise<void> | null = null;

export async function ensureSuvarnaSchema(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS suvarna_product_settings (
          id integer PRIMARY KEY,
          name varchar(160) NOT NULL,
          tagline varchar(200),
          description text NOT NULL,
          pack_label varchar(120) NOT NULL,
          price_minor integer NOT NULL,
          strike_minor integer,
          active boolean NOT NULL DEFAULT true,
          custom_name varchar(160),
          custom_tagline varchar(200),
          custom_description text,
          custom_pack_label varchar(120),
          custom_price_minor integer,
          custom_strike_minor integer,
          custom_active boolean NOT NULL DEFAULT true,
          updated_by varchar(120) NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      // Idempotent upgrades for databases created before the customized variant existed.
      await db.execute(sql`ALTER TABLE suvarna_product_settings ADD COLUMN IF NOT EXISTS custom_name varchar(160)`);
      await db.execute(sql`ALTER TABLE suvarna_product_settings ADD COLUMN IF NOT EXISTS custom_tagline varchar(200)`);
      await db.execute(sql`ALTER TABLE suvarna_product_settings ADD COLUMN IF NOT EXISTS custom_description text`);
      await db.execute(sql`ALTER TABLE suvarna_product_settings ADD COLUMN IF NOT EXISTS custom_pack_label varchar(120)`);
      await db.execute(sql`ALTER TABLE suvarna_product_settings ADD COLUMN IF NOT EXISTS custom_price_minor integer`);
      await db.execute(sql`ALTER TABLE suvarna_product_settings ADD COLUMN IF NOT EXISTS custom_strike_minor integer`);
      await db.execute(sql`ALTER TABLE suvarna_product_settings ADD COLUMN IF NOT EXISTS custom_active boolean NOT NULL DEFAULT true`);
      await db.execute(sql`ALTER TABLE suvarna_orders ADD COLUMN IF NOT EXISTS variant varchar(20) NOT NULL DEFAULT 'regular'`);
      await db.execute(sql`ALTER TABLE suvarna_orders ADD COLUMN IF NOT EXISTS child_dob date`);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS suvarna_coupons (
          id serial PRIMARY KEY,
          code varchar(40) NOT NULL UNIQUE,
          kind varchar(10) NOT NULL DEFAULT 'fixed',
          value_minor integer,
          percent integer,
          active boolean NOT NULL DEFAULT true,
          max_uses integer,
          used_count integer NOT NULL DEFAULT 0,
          expires_at timestamptz,
          created_by varchar(120) NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS suvarna_orders (
          id serial PRIMARY KEY,
          reference varchar(24) NOT NULL UNIQUE,
          variant varchar(20) NOT NULL DEFAULT 'regular',
          product_name varchar(160) NOT NULL,
          pack_label varchar(120) NOT NULL,
          quantity integer NOT NULL DEFAULT 1,
          unit_price_minor integer NOT NULL,
          subtotal_minor integer NOT NULL,
          coupon_code varchar(40),
          discount_minor integer NOT NULL DEFAULT 0,
          total_minor integer NOT NULL,
          currency varchar(3) NOT NULL DEFAULT 'INR',
          customer_name varchar(120) NOT NULL,
          phone varchar(20) NOT NULL,
          email varchar(160) NOT NULL,
          child_name varchar(120),
          child_dob date,
          child_age varchar(40),
          address_line1 varchar(200) NOT NULL,
          address_line2 varchar(200),
          landmark varchar(200),
          city varchar(80) NOT NULL,
          state varchar(80) NOT NULL,
          pincode varchar(10) NOT NULL,
          notes text,
          status varchar(40) NOT NULL DEFAULT 'PENDING_PAYMENT',
          payment_status varchar(24) NOT NULL DEFAULT 'PENDING',
          payer_name varchar(120),
          upi_reference varchar(80),
          payment_submitted_at timestamptz,
          verified_at timestamptz,
          verified_by varchar(120),
          rejection_reason text,
          tracking_note text,
          confirmation_email_sent_at timestamptz,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      await db.execute(sql`CREATE INDEX IF NOT EXISTS suvarna_orders_status_idx ON suvarna_orders (status)`);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS suvarna_payment_screenshots (
          reference varchar(24) PRIMARY KEY,
          mime_type varchar(80) NOT NULL,
          size_bytes integer NOT NULL,
          data bytea NOT NULL,
          uploaded_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      await seedDefaults();
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

/** First-run defaults: both product variants plus the three example coupons
 *  (₹100 off, ₹200 off, 10% off). Everything stays editable/deletable in admin. */
async function seedDefaults(): Promise<void> {
  const [existing] = await db.select({ id: suvarnaProductSettings.id }).from(suvarnaProductSettings).limit(1);
  if (!existing) {
    const r = DEFAULT_PRODUCT.regular;
    const c = DEFAULT_PRODUCT.customized;
    await db.insert(suvarnaProductSettings).values({
      id: 1,
      name: r.name!,
      tagline: r.tagline,
      description: r.description!,
      packLabel: r.packLabel!,
      priceMinor: r.priceMinor,
      strikeMinor: r.strikeMinor,
      active: r.active,
      customName: c.name,
      customTagline: c.tagline,
      customDescription: c.description,
      customPackLabel: c.packLabel,
      customPriceMinor: c.priceMinor,
      customStrikeMinor: c.strikeMinor,
      customActive: c.active,
      updatedBy: "system",
    });
  }
  const coupons = await db.select({ id: suvarnaCoupons.id }).from(suvarnaCoupons).limit(1);
  if (!coupons.length) {
    await db.insert(suvarnaCoupons).values([
      { code: "FIRST100", kind: "fixed", valueMinor: 10000, percent: null, active: true, createdBy: "system" },
      { code: "SAVE200", kind: "fixed", valueMinor: 20000, percent: null, active: true, createdBy: "system" },
      { code: "WELCOME10", kind: "percent", valueMinor: null, percent: 10, active: true, createdBy: "system" },
    ]);
  }
}

function toProduct(row: typeof suvarnaProductSettings.$inferSelect): SuvarnaProduct {
  return {
    regular: {
      id: "regular",
      name: row.name,
      tagline: row.tagline,
      description: row.description,
      packLabel: row.packLabel,
      priceMinor: row.priceMinor,
      strikeMinor: row.strikeMinor,
      active: row.active,
    },
    customized: {
      id: "customized",
      // Older rows may predate the customized columns; fall back to defaults.
      name: row.customName ?? DEFAULT_PRODUCT.customized.name,
      tagline: row.customTagline ?? DEFAULT_PRODUCT.customized.tagline,
      description: row.customDescription ?? DEFAULT_PRODUCT.customized.description,
      packLabel: row.customPackLabel ?? DEFAULT_PRODUCT.customized.packLabel,
      priceMinor: row.customPriceMinor ?? DEFAULT_PRODUCT.customized.priceMinor,
      strikeMinor: row.customStrikeMinor,
      active: row.customActive ?? true,
    },
  };
}

export async function getProduct(): Promise<SuvarnaProduct> {
  await ensureSuvarnaSchema();
  const [row] = await db.select().from(suvarnaProductSettings).where(eq(suvarnaProductSettings.id, 1)).limit(1);
  return row ? toProduct(row) : DEFAULT_PRODUCT;
}

export async function updateProduct(input: ProductInput, admin: string): Promise<SuvarnaProduct> {
  await ensureSuvarnaSchema();
  const r = input.regular;
  const c = input.customized;
  const values = {
    name: r.name,
    tagline: r.tagline ?? null,
    description: r.description,
    packLabel: r.packLabel,
    priceMinor: Math.round(r.priceRupees * 100),
    strikeMinor: r.strikeRupees != null ? Math.round(r.strikeRupees * 100) : null,
    active: r.active,
    customName: c.name,
    customTagline: c.tagline ?? null,
    customDescription: c.description,
    customPackLabel: c.packLabel,
    customPriceMinor: Math.round(c.priceRupees * 100),
    customStrikeMinor: c.strikeRupees != null ? Math.round(c.strikeRupees * 100) : null,
    customActive: c.active,
    updatedBy: admin,
    updatedAt: new Date(),
  };
  const [row] = await db
    .insert(suvarnaProductSettings)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: suvarnaProductSettings.id, set: values })
    .returning();
  return toProduct(row);
}

/* ------------------------------- Coupons ------------------------------- */

export async function listCoupons(): Promise<SuvarnaCouponRow[]> {
  await ensureSuvarnaSchema();
  return db.select().from(suvarnaCoupons).orderBy(desc(suvarnaCoupons.createdAt));
}

export async function createCoupon(input: CouponInput, admin: string): Promise<SuvarnaCouponRow> {
  await ensureSuvarnaSchema();
  const [existing] = await db.select().from(suvarnaCoupons).where(eq(suvarnaCoupons.code, input.code)).limit(1);
  if (existing) throw new SuvarnaError(`A coupon with code ${input.code} already exists.`, "COUPON_EXISTS");
  const [row] = await db
    .insert(suvarnaCoupons)
    .values({
      code: input.code,
      kind: input.kind,
      valueMinor: input.kind === "fixed" && input.valueRupees != null ? Math.round(input.valueRupees * 100) : null,
      percent: input.kind === "percent" ? input.percent : null,
      maxUses: input.maxUses,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      active: input.active,
      createdBy: admin,
    })
    .returning();
  return row;
}

export async function setCouponActive(id: number, active: boolean): Promise<void> {
  await ensureSuvarnaSchema();
  await db.update(suvarnaCoupons).set({ active, updatedAt: new Date() }).where(eq(suvarnaCoupons.id, id));
}

export async function deleteCoupon(id: number): Promise<void> {
  await ensureSuvarnaSchema();
  await db.delete(suvarnaCoupons).where(eq(suvarnaCoupons.id, id));
}

function couponProblem(coupon: SuvarnaCouponRow): string | null {
  if (!coupon.active) return "This coupon is no longer active.";
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) return "This coupon has expired.";
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) return "This coupon has reached its usage limit.";
  return null;
}

/** Validate a code for a given subtotal and return the discount preview. */
export async function previewCoupon(code: string, subtotalMinor: number): Promise<CouponPreview> {
  await ensureSuvarnaSchema();
  const normalized = code.trim().toUpperCase();
  const [coupon] = await db.select().from(suvarnaCoupons).where(eq(suvarnaCoupons.code, normalized)).limit(1);
  if (!coupon) throw new SuvarnaError("Coupon code not recognised.", "COUPON_INVALID");
  const problem = couponProblem(coupon);
  if (problem) throw new SuvarnaError(problem, "COUPON_INVALID");
  const discountMinor = computeDiscount(coupon, subtotalMinor);
  if (discountMinor <= 0) throw new SuvarnaError("This coupon does not reduce this order total.", "COUPON_INVALID");
  return { code: coupon.code, kind: coupon.kind === "percent" ? "percent" : "fixed", label: couponLabel(coupon), discountMinor };
}

/* ------------------------------- Orders -------------------------------- */

function makeOrderReference(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  let out = "";
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return `SUV-${out}`;
}

export type CreatedOrder = {
  order: SuvarnaOrder;
  couponApplied: CouponPreview | null;
  couponError: string | null;
};

function editTokenSecret(): string | null {
  const raw = process.env.VOPD_ADMIN_SESSION_SECRET?.trim() || process.env.DATABASE_URL?.trim();
  return raw ? raw : null;
}

export function signOrderEditToken(reference: string, createdAt: Date): string | null {
  const key = editTokenSecret();
  if (!key) return null;
  return createHmac("sha256", key)
    .update(`suvarna-edit:${reference}:${createdAt.toISOString()}`)
    .digest("base64url");
}

export function verifyOrderEditToken(reference: string, createdAt: Date, token: unknown): boolean {
  if (typeof token !== "string" || !token) return false;
  const expected = signOrderEditToken(reference, createdAt);
  if (!expected) return false;
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createOrder(input: OrderInput): Promise<CreatedOrder> {
  await ensureSuvarnaSchema();
  const product = await getProduct();
  const variant = getVariant(product, input.variant);
  if (!variant.active) {
    throw new SuvarnaError(
      input.variant === "customized"
        ? "Customized Suvarnaprashan ordering is currently paused. Please choose Regular or contact the clinic."
        : "Suvarnaprashan orders are currently paused. Please contact the clinic.",
      "PRODUCT_INACTIVE"
    );
  }

  const unitPriceMinor = variant.priceMinor;
  const subtotalMinor = unitPriceMinor * input.quantity;

  // Coupon validation + redemption happen inside the same transaction as the
  // order insert so a limited-use coupon can never be overspent.
  return db.transaction(async (tx) => {
    let couponApplied: CouponPreview | null = null;
    let couponError: string | null = null;
    let discountMinor = 0;

    if (input.couponCode) {
      const [coupon] = await tx.select().from(suvarnaCoupons).where(eq(suvarnaCoupons.code, input.couponCode)).limit(1);
      if (!coupon) {
        couponError = "Coupon code not recognised — order placed without a discount.";
      } else {
        const problem = couponProblem(coupon);
        if (problem) {
          couponError = `${problem} Order placed without a discount.`;
        } else {
          discountMinor = computeDiscount(coupon, subtotalMinor);
          if (discountMinor > 0) {
            couponApplied = {
              code: coupon.code,
              kind: coupon.kind === "percent" ? "percent" : "fixed",
              label: couponLabel(coupon),
              discountMinor,
            };
            await tx
              .update(suvarnaCoupons)
              .set({ usedCount: sql`${suvarnaCoupons.usedCount} + 1`, updatedAt: new Date() })
              .where(eq(suvarnaCoupons.id, coupon.id));
          } else {
            couponError = "This coupon does not reduce this order total.";
          }
        }
      }
    }

    const totalMinor = Math.max(0, subtotalMinor - discountMinor);
    const freeOrder = totalMinor === 0;

    const orderValues: typeof suvarnaOrders.$inferInsert = {
      reference: makeOrderReference(),
      variant: variant.id,
      productName: variant.name ?? product.regular.name,
      packLabel: variant.packLabel ?? product.regular.packLabel,
      quantity: input.quantity,
      unitPriceMinor,
      subtotalMinor,
      couponCode: couponApplied?.code ?? null,
      discountMinor,
      totalMinor,
      customerName: input.customerName,
      phone: input.phone,
      email: input.email,
      childName: input.childName ?? null,
      childDob: input.childDob ?? null,
      childAge: input.childAge ?? null,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2 ?? null,
      landmark: input.landmark ?? null,
      city: input.city,
      state: input.state,
      pincode: input.pincode,
      notes: input.notes ?? null,
      status: freeOrder ? "CONFIRMED" : "PENDING_PAYMENT",
      paymentStatus: freeOrder ? "NOT_REQUIRED" : "PENDING",
      verifiedAt: freeOrder ? new Date() : null,
      verifiedBy: freeOrder ? "coupon" : null,
    };

    const [order] = await tx.insert(suvarnaOrders).values(orderValues).returning();

    return { order, couponApplied, couponError };
  });
}

/** Allows a customer who has gone back from the Payment step to update their
 *  still-unpaid order (details, variant, quantity or coupon) without creating a
 *  duplicate order row. Requires the HMAC editToken issued when the order was created. */
export async function updatePendingOrder(
  reference: string,
  editToken: unknown,
  input: OrderInput
): Promise<CreatedOrder> {
  await ensureSuvarnaSchema();
  const product = await getProduct();
  const variant = getVariant(product, input.variant);
  if (!variant.active) {
    throw new SuvarnaError(
      input.variant === "customized"
        ? "Customized Suvarnaprashan ordering is currently paused. Please choose Regular or contact the clinic."
        : "Suvarnaprashan orders are currently paused. Please contact the clinic.",
      "PRODUCT_INACTIVE"
    );
  }

  const unitPriceMinor = variant.priceMinor;
  const subtotalMinor = unitPriceMinor * input.quantity;

  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(suvarnaOrders).where(eq(suvarnaOrders.reference, reference)).limit(1);
    if (!existing) throw new SuvarnaError("Order not found.", "NOT_FOUND");
    if (!verifyOrderEditToken(existing.reference, existing.createdAt, editToken)) {
      throw new SuvarnaError("You do not have permission to edit this order.", "FORBIDDEN");
    }
    if (existing.status !== "PENDING_PAYMENT" || existing.paymentStatus !== "PENDING") {
      throw new SuvarnaError("This order has already been submitted for verification or closed.", "ORDER_CLOSED");
    }

    if (existing.couponCode) {
      await tx
        .update(suvarnaCoupons)
        .set({ usedCount: sql`GREATEST(0, ${suvarnaCoupons.usedCount} - 1)`, updatedAt: new Date() })
        .where(eq(suvarnaCoupons.code, existing.couponCode));
    }

    let couponApplied: CouponPreview | null = null;
    let couponError: string | null = null;
    let discountMinor = 0;

    if (input.couponCode) {
      const [coupon] = await tx.select().from(suvarnaCoupons).where(eq(suvarnaCoupons.code, input.couponCode)).limit(1);
      if (!coupon) {
        couponError = "Coupon code not recognised — order placed without a discount.";
      } else {
        const problem = couponProblem(coupon);
        if (problem) {
          couponError = `${problem} Order placed without a discount.`;
        } else {
          discountMinor = computeDiscount(coupon, subtotalMinor);
          if (discountMinor > 0) {
            couponApplied = {
              code: coupon.code,
              kind: coupon.kind === "percent" ? "percent" : "fixed",
              label: couponLabel(coupon),
              discountMinor,
            };
            await tx
              .update(suvarnaCoupons)
              .set({ usedCount: sql`${suvarnaCoupons.usedCount} + 1`, updatedAt: new Date() })
              .where(eq(suvarnaCoupons.id, coupon.id));
          } else {
            couponError = "This coupon does not reduce this order total.";
          }
        }
      }
    }

    const now = new Date();
    const totalMinor = Math.max(0, subtotalMinor - discountMinor);
    const freeOrder = totalMinor === 0;

    const [updated] = await tx
      .update(suvarnaOrders)
      .set({
        variant: variant.id,
        productName: variant.name ?? product.regular.name,
        packLabel: variant.packLabel ?? product.regular.packLabel,
        quantity: input.quantity,
        unitPriceMinor,
        subtotalMinor,
        couponCode: couponApplied?.code ?? null,
        discountMinor,
        totalMinor,
        customerName: input.customerName,
        phone: input.phone,
        email: input.email,
        childName: input.childName ?? null,
        childDob: input.childDob ?? null,
        childAge: input.childAge ?? null,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2 ?? null,
        landmark: input.landmark ?? null,
        city: input.city,
        state: input.state,
        pincode: input.pincode,
        notes: input.notes ?? null,
        status: freeOrder ? "CONFIRMED" : "PENDING_PAYMENT",
        paymentStatus: freeOrder ? "NOT_REQUIRED" : "PENDING",
        verifiedAt: freeOrder ? now : null,
        verifiedBy: freeOrder ? "coupon" : null,
        updatedAt: now,
      })
      .where(
        and(
          eq(suvarnaOrders.reference, reference),
          eq(suvarnaOrders.status, "PENDING_PAYMENT"),
          eq(suvarnaOrders.paymentStatus, "PENDING")
        )
      )
      .returning();

    if (!updated) {
      throw new SuvarnaError("This order has already been submitted for verification or closed.", "ORDER_CLOSED");
    }

    return { order: updated, couponApplied, couponError };
  });
}

export async function getOrder(reference: string): Promise<SuvarnaOrder | undefined> {
  await ensureSuvarnaSchema();
  const [row] = await db.select().from(suvarnaOrders).where(eq(suvarnaOrders.reference, reference)).limit(1);
  return row;
}

/** Public, privacy-safe view of an order (no address, phone or UTR). */
export async function getPublicOrder(reference: string) {
  const order = await getOrder(reference);
  if (!order) return undefined;
  return {
    reference: order.reference,
    variant: order.variant,
    productName: order.productName,
    packLabel: order.packLabel,
    quantity: order.quantity,
    subtotalMinor: order.subtotalMinor,
    discountMinor: order.discountMinor,
    couponCode: order.couponCode,
    totalMinor: order.totalMinor,
    currency: order.currency,
    status: order.status,
    paymentStatus: order.paymentStatus,
    createdAt: order.createdAt.toISOString(),
  };
}

export type OrderScreenshotInput = { mimeType: string; sizeBytes: number; data: Buffer };

export async function submitOrderPayment(
  reference: string,
  payment: { payerName: string; upiReference: string | null },
  screenshot?: OrderScreenshotInput
): Promise<SuvarnaOrder> {
  await ensureSuvarnaSchema();
  return db.transaction(async (tx) => {
    const now = new Date();
    const [updated] = await tx
      .update(suvarnaOrders)
      .set({
        payerName: payment.payerName,
        upiReference: payment.upiReference,
        paymentStatus: "SUBMITTED",
        paymentSubmittedAt: now,
        status: "PAYMENT_VERIFICATION_PENDING",
        updatedAt: now,
      })
      .where(
        and(
          eq(suvarnaOrders.reference, reference),
          eq(suvarnaOrders.status, "PENDING_PAYMENT"),
          eq(suvarnaOrders.paymentStatus, "PENDING")
        )
      )
      .returning();
    if (!updated) {
      const [existing] = await tx.select().from(suvarnaOrders).where(eq(suvarnaOrders.reference, reference)).limit(1);
      if (!existing) throw new SuvarnaError("Order not found.", "NOT_FOUND");
      if (existing.paymentStatus === "SUBMITTED" || existing.paymentStatus === "VERIFIED") {
        throw new SuvarnaError("Payment details have already been submitted for this order.", "PAYMENT_ALREADY_SUBMITTED");
      }
      throw new SuvarnaError("This order is no longer awaiting payment. Please contact the clinic if you already paid.", "ORDER_CLOSED");
    }
    if (screenshot) {
      await tx
        .insert(suvarnaPaymentScreenshots)
        .values({ reference, mimeType: screenshot.mimeType, sizeBytes: screenshot.sizeBytes, data: screenshot.data })
        .onConflictDoUpdate({
          target: suvarnaPaymentScreenshots.reference,
          set: { mimeType: screenshot.mimeType, sizeBytes: screenshot.sizeBytes, data: screenshot.data, uploadedAt: now },
        });
    }
    return updated;
  });
}

export async function getOrderScreenshot(reference: string) {
  await ensureSuvarnaSchema();
  const [row] = await db.select().from(suvarnaPaymentScreenshots).where(eq(suvarnaPaymentScreenshots.reference, reference)).limit(1);
  return row;
}

/* ---------------------------- Admin actions ---------------------------- */

export async function listOrders(limit = 100): Promise<SuvarnaOrder[]> {
  await ensureSuvarnaSchema();
  return db.select().from(suvarnaOrders).orderBy(desc(suvarnaOrders.createdAt)).limit(limit);
}

/** Verify a submitted UPI payment → CONFIRMED. The route sends the customer's
 *  order confirmation email right after this succeeds. */
export async function verifyOrderPayment(reference: string, admin: string): Promise<SuvarnaOrder> {
  await ensureSuvarnaSchema();
  const now = new Date();
  const [updated] = await db
    .update(suvarnaOrders)
    .set({ paymentStatus: "VERIFIED", status: "CONFIRMED", verifiedAt: now, verifiedBy: admin, rejectionReason: null, updatedAt: now })
    .where(and(eq(suvarnaOrders.reference, reference), eq(suvarnaOrders.status, "PAYMENT_VERIFICATION_PENDING")))
    .returning();
  if (!updated) throw new SuvarnaError("This order is not awaiting payment verification (already verified, rejected or cancelled).", "NOT_VERIFIABLE");
  return updated;
}

export async function rejectOrderPayment(reference: string, admin: string, reason: string): Promise<SuvarnaOrder> {
  await ensureSuvarnaSchema();
  const [updated] = await db
    .update(suvarnaOrders)
    .set({ status: "REJECTED", rejectionReason: reason || "Payment could not be verified in the clinic account.", verifiedBy: admin, updatedAt: new Date() })
    .where(and(eq(suvarnaOrders.reference, reference), eq(suvarnaOrders.status, "PAYMENT_VERIFICATION_PENDING")))
    .returning();
  if (!updated) throw new SuvarnaError("Only orders awaiting verification can be rejected.", "NOT_REJECTABLE");
  return updated;
}

export async function setOrderStatus(
  reference: string,
  status: "DISPATCHED" | "DELIVERED" | "CANCELLED",
  admin: string,
  trackingNote?: string
): Promise<SuvarnaOrder> {
  await ensureSuvarnaSchema();
  const allowedFrom =
    status === "DISPATCHED"
      ? ["CONFIRMED"]
      : status === "DELIVERED"
        ? ["DISPATCHED", "CONFIRMED"]
        : ["PENDING_PAYMENT", "PAYMENT_VERIFICATION_PENDING", "CONFIRMED"];
  const [existing] = await db.select().from(suvarnaOrders).where(eq(suvarnaOrders.reference, reference)).limit(1);
  if (!existing) throw new SuvarnaError("Order not found.", "NOT_FOUND");
  if (!allowedFrom.includes(existing.status)) {
    throw new SuvarnaError(`Order in status ${existing.status} cannot move to ${status}.`, "BAD_TRANSITION");
  }
  const [updated] = await db
    .update(suvarnaOrders)
    .set({ status, trackingNote: trackingNote?.trim() ? trackingNote.trim().slice(0, 500) : existing.trackingNote, updatedAt: new Date() })
    .where(eq(suvarnaOrders.reference, reference))
    .returning();
  void admin;
  return updated;
}

export async function markConfirmationEmailSent(reference: string): Promise<void> {
  await db
    .update(suvarnaOrders)
    .set({ confirmationEmailSentAt: new Date(), updatedAt: new Date() })
    .where(eq(suvarnaOrders.reference, reference));
}
