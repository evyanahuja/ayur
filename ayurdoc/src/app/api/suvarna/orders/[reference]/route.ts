import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getPublicOrder, signOrderEditToken, SuvarnaError, updatePendingOrder } from "@/lib/suvarna/store";
import { validateOrder } from "@/lib/suvarna/validation";
import { sendOrderConfirmation } from "@/lib/suvarna/mailer";
import { isOrderReference } from "@/content/suvarna";

export const dynamic = "force-dynamic";

/** Public order status for the order page (no address, phone or UTR exposed). */
export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: false }, { status: 503 });
  const { reference } = await params;
  if (!isOrderReference(reference)) return NextResponse.json({ ok: false, error: "Invalid reference." }, { status: 400 });
  const order = await getPublicOrder(reference);
  if (!order) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  return NextResponse.json({ ok: true, order });
}

/** Updates an unpaid (PENDING_PAYMENT) order when the customer navigates back
 *  from Payment to edit their details, variant, quantity or coupon. */
export async function PATCH(request: Request, { params }: { params: Promise<{ reference: string }> }) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "Ordering is temporarily unavailable." }, { status: 503 });
  }
  const { reference } = await params;
  if (!isOrderReference(reference)) return NextResponse.json({ ok: false, error: "Invalid reference." }, { status: 400 });

  const body = await request.json().catch(() => ({}));
  const parsed = validateOrder(body);
  if (!parsed.ok) return NextResponse.json({ ok: false, errors: parsed.errors }, { status: 400 });

  const editToken = body && typeof body === "object" ? (body as { editToken?: unknown }).editToken : undefined;
  try {
    const { order, couponApplied, couponError } = await updatePendingOrder(reference, editToken, parsed.value);
    if (order.totalMinor === 0) {
      await Promise.allSettled([sendOrderConfirmation(order)]);
    }
    return NextResponse.json({
      ok: true,
      reference: order.reference,
      variant: order.variant,
      status: order.status,
      paymentStatus: order.paymentStatus,
      productName: order.productName,
      quantity: order.quantity,
      subtotalMinor: order.subtotalMinor,
      discountMinor: order.discountMinor,
      couponCode: order.couponCode,
      couponApplied,
      couponError,
      totalMinor: order.totalMinor,
      currency: order.currency,
      createdAt: order.createdAt.toISOString(),
      editToken: signOrderEditToken(order.reference, order.createdAt),
    });
  } catch (error) {
    if (error instanceof SuvarnaError) {
      const status = error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : 400;
      return NextResponse.json({ ok: false, error: error.message, code: error.code }, { status });
    }
    console.error("Suvarnaprashan order update failed:", error);
    return NextResponse.json({ ok: false, error: "Could not update your order. Please try again." }, { status: 500 });
  }
}
