import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { isUpiConfigured } from "./config";

/** Shared UPI QR generator for appointment bookings and Suvarnaprashan orders.
 *  Payee VPA/beneficiary come only from server environment variables and the
 *  amount + reference come from the stored row, so a customer can never alter
 *  the payee or the amount by editing the client. Served from our own origin to
 *  satisfy the site CSP (img-src 'self'). */
export async function generateUpiQrResponse(reference: string, amountMinor: number): Promise<Response> {
  if (!isDatabaseConfigured() || !isUpiConfigured()) {
    return NextResponse.json({ ok: false, error: "UPI payment is not configured." }, { status: 404 });
  }
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
    return NextResponse.json({ ok: false, error: "No payable amount for this reference." }, { status: 404 });
  }

  const vpa = process.env.VOPD_UPI_ID?.trim() || "";
  const beneficiary = process.env.VOPD_UPI_NAME?.trim() || "";
  const amount = (amountMinor / 100).toFixed(2);
  const intent =
    `upi://pay?pa=${encodeURIComponent(vpa)}` +
    `&pn=${encodeURIComponent(beneficiary)}` +
    `&am=${amount}&cu=INR` +
    `&tn=${encodeURIComponent(reference)}`;

  const svg = await QRCode.toString(intent, {
    type: "svg",
    margin: 1,
    width: 232,
    errorCorrectionLevel: "M",
    color: { dark: "#0b2419", light: "#ffffff" },
  });

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
