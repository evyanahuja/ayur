import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getProduct, previewCoupon, SuvarnaError } from "@/lib/suvarna/store";
import { isProductVariantId, getVariant } from "@/content/suvarna";

export const dynamic = "force-dynamic";

/** Live coupon check for the order form. The discount is recomputed from the
 *  stored price of the selected variant — the client only supplies the code,
 *  quantity and variant. */
export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "Ordering is temporarily unavailable." }, { status: 503 });
  }
  const body = await request.json().catch(() => ({}));
  const code = typeof body?.code === "string" ? body.code : "";
  const quantityRaw = Number(body?.quantity);
  const quantity = Number.isInteger(quantityRaw) && quantityRaw >= 1 && quantityRaw <= 10 ? quantityRaw : 1;
  const variant = isProductVariantId(body?.variant) ? body.variant : "regular";
  if (!code.trim()) return NextResponse.json({ ok: false, error: "Enter a coupon code." }, { status: 400 });

  try {
    const product = await getProduct();
    const subtotalMinor = getVariant(product, variant).priceMinor * quantity;
    const preview = await previewCoupon(code, subtotalMinor);
    return NextResponse.json({
      ok: true,
      coupon: preview,
      variant,
      subtotalMinor,
      totalMinor: Math.max(0, subtotalMinor - preview.discountMinor),
    });
  } catch (error) {
    if (error instanceof SuvarnaError) return NextResponse.json({ ok: false, error: error.message, code: error.code }, { status: 400 });
    console.error("Coupon preview failed:", error);
    return NextResponse.json({ ok: false, error: "Could not check that coupon. Please try again." }, { status: 500 });
  }
}
