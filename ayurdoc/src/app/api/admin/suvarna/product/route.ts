import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { requireAdmin } from "@/lib/vopd/admin";
import { updateProduct } from "@/lib/suvarna/store";
import { validateProduct } from "@/lib/suvarna/validation";

export const dynamic = "force-dynamic";

/** Update the Suvarnaprashan product: name, description, pack and — most
 *  importantly — the selling price customers pay on the order page. */
export async function PUT(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Unauthorised." }, { status: 401 });
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });

  const body = await request.json().catch(() => ({}));
  const parsed = validateProduct(body);
  if (!parsed.ok) {
    const first = Object.values(parsed.errors)[0] || "Please check the product details.";
    return NextResponse.json({ ok: false, error: first, errors: parsed.errors }, { status: 400 });
  }

  try {
    const product = await updateProduct(parsed.value, admin);
    return NextResponse.json({ ok: true, product });
  } catch (error) {
    console.error("Suvarnaprashan product update failed:", error);
    return NextResponse.json({ ok: false, error: "Could not save the product settings." }, { status: 500 });
  }
}
