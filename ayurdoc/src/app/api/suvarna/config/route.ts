import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { publicVopdConfig } from "@/lib/vopd/config";
import { getProduct } from "@/lib/suvarna/store";

export const dynamic = "force-dynamic";

/** Public product (both variants) + UPI configuration for the shareable order
 *  page. Prices come from the admin-managed product row; coupon codes are never
 *  listed here. UPI settings are shared with appointment booking (VOPD_UPI_*). */
export async function GET() {
  const dbReady = isDatabaseConfigured();
  let product = null;
  if (dbReady) {
    try {
      product = await getProduct();
    } catch (error) {
      console.error("Suvarnaprashan config failed:", error);
    }
  }
  const { upi } = publicVopdConfig();
  const orderingAvailable = Boolean(
    dbReady && product && (product.regular.active || product.customized.active)
  );
  return NextResponse.json({
    ok: true,
    orderingAvailable,
    product,
    upi: {
      configured: upi.configured,
      beneficiaryName: upi.beneficiaryName,
      upiId: upi.upiId,
      qrImagePath: upi.qrImagePath,
      demo: upi.demo,
      instructions: [
        "Scan the QR code with Google Pay, PhonePe, Paytm or any UPI app.",
        "Pay the exact order total shown in your summary.",
        "Enter the UPI transaction reference (UTR) after paying.",
        "Your order is confirmed after the clinic verifies payment.",
      ],
    },
  });
}
