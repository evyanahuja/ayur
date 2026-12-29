import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { requireAdmin } from "@/lib/vopd/admin";
import { createCoupon, SuvarnaError } from "@/lib/suvarna/store";
import { validateCoupon } from "@/lib/suvarna/validation";

export const dynamic = "force-dynamic";

/** Create a coupon: flat ₹ off (e.g. ₹100/₹200) or a percentage (e.g. 10%). */
export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Unauthorised." }, { status: 401 });
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });

  const body = await request.json().catch(() => ({}));
  const parsed = validateCoupon(body);
  if (!parsed.ok) {
    const first = Object.values(parsed.errors)[0] || "Please check the coupon details.";
    return NextResponse.json({ ok: false, error: first, errors: parsed.errors }, { status: 400 });
  }

  try {
    const coupon = await createCoupon(parsed.value, admin);
    return NextResponse.json({ ok: true, coupon }, { status: 201 });
  } catch (error) {
    if (error instanceof SuvarnaError) {
      return NextResponse.json({ ok: false, error: error.message, code: error.code }, { status: 400 });
    }
    console.error("Suvarnaprashan coupon create failed:", error);
    return NextResponse.json({ ok: false, error: "Could not create the coupon." }, { status: 500 });
  }
}
