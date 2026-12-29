import { NextResponse } from "next/server";
import { getOrder } from "@/lib/suvarna/store";
import { generateUpiQrResponse } from "@/lib/vopd/upi-qr";
import { isOrderReference } from "@/content/suvarna";

export const dynamic = "force-dynamic";

/** Generates the customer's UPI payment QR as an SVG using the exact same
 *  generator as appointment bookings. Payee and amount are server-authoritative. */
export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  if (!isOrderReference(reference)) {
    return NextResponse.json({ ok: false, error: "Invalid order reference." }, { status: 400 });
  }
  const order = await getOrder(reference);
  if (!order || order.currency !== "INR" || order.totalMinor <= 0 || order.paymentStatus !== "PENDING") {
    return NextResponse.json({ ok: false, error: "UPI QR is available only for payable INR orders." }, { status: 404 });
  }
  return generateUpiQrResponse(reference, order.totalMinor);
}
