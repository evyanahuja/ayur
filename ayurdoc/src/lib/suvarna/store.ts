/* Suvarnaprashan order persistence. All money is recomputed on the server from
   the stored product price and coupon row — the browser never sets a total.
   Mirrors the VOPD booking flow: order → UPI payment submitted → the clinic
   verifies it in its bank/UPI account → order CONFIRMED + confirmation email. */
import { randomBytes } from "node:crypto";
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
          updated_by varchar(120) NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);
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

/** First-run defaults: the product plus the three example coupons (₹100 off,
 *  ₹200 off, 10% off). Everything stays editable/deletable in the admin. */
async function seedDefaults(): Promise<void> {
  const [existing] = await db.select({ id: suvarnaProductSettings.id }).from(suvarnaProductSettings).limit(1);
  if (!existing) {
    await db.insert(suvarnaProductSettings).values({
      id: 1,
      name: DEFAULT_PRODUCT.name,
      tagline: DEFAULT_PRODUCT.tagline,
      description: DEFAULT_PRODUCT.description,
      packLabel: DEFAULT_PRODUCT.packLabel,
      priceMinor: DEFAULT_PRODUCT.priceMinor,
      strikeMinor: DEFAULT_PRODUCT.strikeMinor,
      active: true,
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
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    packLabel: row.packLabel,
    priceMinor: row.priceMinor,
    strikeMinor: row.strikeMinor,
    active: row.active,
  };
}

export async function getProduct(): Promise<SuvarnaProduct> {
  await ensureSuvarnaSchema();
  const [row] = await db.select().from(suvarnaProductSettings).where(eq(suvarnaProductSettings.id, 1)).limit(1);
  return row ? toProduct(row) : DEFAULT_PRODUCT;
}

export async function updateProduct(input: ProductInput, admin: string): Promise<SuvarnaProduct> {
  await ensureSuvarnaSchema();
  const values = {
    name: input.name,
    tagline: input.tagline ?? null,
    description: input.description,
    packLabel: input.packLabel,
    priceMinor: Math.round(input.priceRupees * 100),
    strikeMinor: input.strikeRupees != null ? Math.round(input.strikeRupees * 100) : null,
    active: input.active,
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

export async function createOrder(input: OrderInput): Promise<CreatedOrder> {
  await ensureSuvarnaSchema();
  const product = await getProduct();
  if (!product.active) throw new SuvarnaError("Suvarnaprashan orders are currently paused. Please contact the clinic.", "PRODUCT_INACTIVE");

  const unitPriceMinor = product.priceMinor;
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

    const [order] = await tx
      .insert(suvarnaOrders)
      .values({
        reference: makeOrderReference(),
        productName: product.name,
        packLabel: product.packLabel,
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
      })
      .returning();

    return { order, couponApplied, couponError };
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
  payment: { payerName: string; upiReference: string },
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
