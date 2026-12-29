import { NextResponse } from "next/server";
import { getBooking } from "@/lib/vopd/store";
import { generateUpiQrResponse } from "@/lib/vopd/upi-qr";
import { isBookingReference } from "@/content/vopd";

export const dynamic = "force-dynamic";

/** Generates the patient's UPI payment QR as an SVG (same shared generator as
 *  Suvarnaprashan order QR). Payee and amount are server-authoritative. */
export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  if (!isBookingReference(reference)) {
    return NextResponse.json({ ok: false, error: "Invalid booking reference." }, { status: 400 });
  }
  const booking = await getBooking(reference);
  if (!booking || booking.amountMinor == null || booking.currency !== "INR" || booking.paymentMethod !== "UPI") {
    return NextResponse.json({ ok: false, error: "UPI QR is available only for INR bookings." }, { status: 404 });
  }
  return generateUpiQrResponse(reference, booking.amountMinor);
}
