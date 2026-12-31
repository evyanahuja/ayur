import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/vopd/admin";
import { isDatabaseConfigured, db } from "@/db";
import { suvarnaOrders, vopdBookings } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ ok: false }, { status: 401 });
  if (!isDatabaseConfigured()) return NextResponse.json({ ok: true, apptPending: 0, orderPending: 0 });

  const [appt, orders] = await Promise.all([
    db
      .select({ c: sql<number>`count(*)::int` })
      .from(vopdBookings)
      .where(eq(vopdBookings.status, "PAYMENT_VERIFICATION_PENDING")),
    db
      .select({ c: sql<number>`count(*)::int` })
      .from(suvarnaOrders)
      .where(eq(suvarnaOrders.status, "PAYMENT_VERIFICATION_PENDING")),
  ]);

  return NextResponse.json({
    ok: true,
    apptPending: appt[0]?.c ?? 0,
    orderPending: orders[0]?.c ?? 0,
  });
}
