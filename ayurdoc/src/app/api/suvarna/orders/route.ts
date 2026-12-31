import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { createOrder, signOrderEditToken, SuvarnaError } from "@/lib/suvarna/store";
import { validateOrder } from "@/lib/suvarna/validation";
import { sendAdminNewOrder, sendOrderAcknowledgement, sendOrderConfirmation } from "@/lib/suvarna/mailer";

export const dynamic = "force-dynamic";

const RATE_WINDOW_MS = 10 * 60_000;
const RATE_LIMIT = 8;
const attempts = new Map<string, { count: number; windowStart: number }>();

function clientKey(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for") || "";
  return forwarded.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

function rateLimited(key: string) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.windowStart > RATE_WINDOW_MS) {
    attempts.set(key, { count: 1, windowStart: now });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "Ordering is temporarily unavailable. Please call the clinic." }, { status: 503 });
  }
  if (rateLimited(clientKey(request))) {
    return NextResponse.json({ ok: false, error: "Too many order attempts. Please wait a few minutes or call the clinic." }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  if (body && typeof body === "object" && (body as { website?: string }).website) {
    // Honeypot: pretend success, create nothing.
    return NextResponse.json({ ok: true, reference: null }, { status: 201 });
  }

  const parsed = validateOrder(body);
  if (!parsed.ok) return NextResponse.json({ ok: false, errors: parsed.errors }, { status: 400 });
  if (parsed.value.website) return NextResponse.json({ ok: true, reference: null }, { status: 201 });

  try {
    const { order, couponApplied, couponError } = await createOrder(parsed.value);
    // Emails are best-effort; the order is already persisted.
    if (order.totalMinor === 0) {
      await Promise.allSettled([sendOrderConfirmation(order), sendAdminNewOrder(order)]);
    } else {
      await Promise.allSettled([sendOrderAcknowledgement(order), sendAdminNewOrder(order)]);
    }
    return NextResponse.json(
      {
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
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof SuvarnaError) {
      return NextResponse.json({ ok: false, error: error.message, code: error.code }, { status: 400 });
    }
    console.error("Suvarnaprashan order failed:", error);
    return NextResponse.json({ ok: false, error: "Could not place your order. Please try again." }, { status: 500 });
  }
}
