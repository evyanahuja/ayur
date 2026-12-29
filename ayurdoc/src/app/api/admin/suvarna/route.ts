import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { requireAdmin } from "@/lib/vopd/admin";
import { getProduct, listCoupons, listOrders } from "@/lib/suvarna/store";
import { isUpiConfigured } from "@/lib/vopd/config";

export const dynamic = "force-dynamic";

/** Admin overview for the Suvarnaprashan tab: product settings, coupons, orders. */
export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Unauthorised." }, { status: 401 });
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });

  const [product, coupons, orders] = await Promise.all([getProduct(), listCoupons(), listOrders(100)]);
  return NextResponse.json({
    ok: true,
    product,
    coupons,
    orders: orders.map((order) => ({
      ...order,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      paymentSubmittedAt: order.paymentSubmittedAt?.toISOString() ?? null,
      verifiedAt: order.verifiedAt?.toISOString() ?? null,
      confirmationEmailSentAt: order.confirmationEmailSentAt?.toISOString() ?? null,
    })),
    upiConfigured: isUpiConfigured(),
    emailProvider: process.env.RESEND_API_KEY?.trim()
      ? "resend"
      : process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()
        ? "smtp"
        : null,
  });
}
