import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getPublicOrder } from "@/lib/suvarna/store";
import { isOrderReference } from "@/content/suvarna";

export const dynamic = "force-dynamic";

/** Public order status for the order page (no address, phone or UTR exposed). */
export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: false }, { status: 503 });
  const { reference } = await params;
  if (!isOrderReference(reference)) return NextResponse.json({ ok: false, error: "Invalid reference." }, { status: 400 });
  const order = await getPublicOrder(reference);
  if (!order) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  return NextResponse.json({ ok: true, order });
}
