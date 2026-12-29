import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { requireAdmin } from "@/lib/vopd/admin";
import { isOrderReference } from "@/content/suvarna";
import {
  getOrder,
  markConfirmationEmailSent,
  rejectOrderPayment,
  setOrderStatus,
  SuvarnaError,
  verifyOrderPayment,
} from "@/lib/suvarna/store";
import { sendOrderConfirmation } from "@/lib/suvarna/mailer";

export const dynamic = "force-dynamic";

const ACTIONS = ["verify", "reject", "dispatch", "deliver", "cancel", "resend-confirmation"] as const;
type Action = (typeof ACTIONS)[number];

/** Order lifecycle actions. "verify" is the moment the payment is treated as
 *  done: the order becomes CONFIRMED and the customer gets the confirmation
 *  email. Email failures never roll back the order — the result is reported. */
export async function POST(request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Unauthorised." }, { status: 401 });
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
  const { reference } = await params;
  if (!isOrderReference(reference)) return NextResponse.json({ ok: false, error: "Invalid order reference." }, { status: 400 });

  const body = await request.json().catch(() => ({}));
  const action = body?.action as Action;
  if (!ACTIONS.includes(action)) {
    return NextResponse.json({ ok: false, error: `Unknown action. Use one of: ${ACTIONS.join(", ")}.` }, { status: 400 });
  }

  try {
    if (action === "verify") {
      const order = await verifyOrderPayment(reference, admin);
      const mail = await sendOrderConfirmation(order).catch((error) => ({
        sent: false as const,
        reason: error instanceof Error ? error.message : "Unexpected email error.",
      }));
      if (mail.sent) await markConfirmationEmailSent(reference);
      return NextResponse.json({
        ok: true,
        order,
        email: mail.sent
          ? { sent: true, message: `Order confirmed and confirmation email sent to ${order.email}.` }
          : { sent: false, message: `Order confirmed, but the confirmation email could not be sent (${"reason" in mail ? mail.reason : "unknown"}). Use “Resend confirmation”.` },
      });
    }

    if (action === "resend-confirmation") {
      const order = await getOrder(reference);
      if (!order) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
      if (order.status !== "CONFIRMED" && order.status !== "DISPATCHED" && order.status !== "DELIVERED") {
        return NextResponse.json({ ok: false, error: "Confirm the payment first — the confirmation email is sent after verification." }, { status: 400 });
      }
      const mail = await sendOrderConfirmation(order).catch((error) => ({
        sent: false as const,
        reason: error instanceof Error ? error.message : "Unexpected email error.",
      }));
      if (mail.sent) await markConfirmationEmailSent(reference);
      return NextResponse.json({
        ok: true,
        order,
        email: mail.sent
          ? { sent: true, message: `Confirmation email re-sent to ${order.email}.` }
          : { sent: false, message: `Could not send the email (${"reason" in mail ? mail.reason : "unknown"}).` },
      });
    }

    if (action === "reject") {
      const reason = typeof body?.reason === "string" ? body.reason : "";
      const order = await rejectOrderPayment(reference, admin, reason);
      return NextResponse.json({ ok: true, order, message: "Order marked rejected. Contact the customer before refunding anything you received." });
    }

    const trackingNote = typeof body?.trackingNote === "string" ? body.trackingNote : undefined;
    const status = action === "dispatch" ? "DISPATCHED" : action === "deliver" ? "DELIVERED" : "CANCELLED";
    const order = await setOrderStatus(reference, status, admin, trackingNote);
    return NextResponse.json({ ok: true, order, message: `Order marked ${status.toLowerCase()}.` });
  } catch (error) {
    if (error instanceof SuvarnaError) {
      return NextResponse.json({ ok: false, error: error.message, code: error.code }, { status: 400 });
    }
    console.error("Suvarnaprashan order action failed:", error);
    return NextResponse.json({ ok: false, error: "Could not complete that action." }, { status: 500 });
  }
}
