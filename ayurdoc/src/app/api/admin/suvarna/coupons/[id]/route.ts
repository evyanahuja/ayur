import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { requireAdmin } from "@/lib/vopd/admin";
import { deleteCoupon, setCouponActive } from "@/lib/suvarna/store";

export const dynamic = "force-dynamic";

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Unauthorised." }, { status: 401 });
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return NextResponse.json({ ok: false, error: "Invalid coupon." }, { status: 400 });

  const body = await request.json().catch(() => ({}));
  if (typeof body?.active !== "boolean") {
    return NextResponse.json({ ok: false, error: "Send { active: true/false }." }, { status: 400 });
  }
  await setCouponActive(id, body.active);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false, error: "Unauthorised." }, { status: 401 });
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return NextResponse.json({ ok: false, error: "Invalid coupon." }, { status: 400 });

  await deleteCoupon(id);
  return NextResponse.json({ ok: true });
}
