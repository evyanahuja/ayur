import { sendOrderConfirmation, sendDispatchEmail } from "@/lib/suvarna/mailer";
// ...existing imports...

const ACTIONS = [
  "verify", "reject", "dispatch", "deliver", "cancel",
  "resend-confirmation", "resend-dispatch",
] as const;

// Inside the POST handler, replace the existing "dispatch/deliver/cancel" block:
if (action === "dispatch") {
  const trackingNote = typeof body?.trackingNote === "string" ? body.trackingNote : "";
  const order = await setOrderStatus(reference, "DISPATCHED", admin, trackingNote);
  const mail = await sendDispatchEmail(order, trackingNote).catch((error) => ({
    sent: false as const,
    reason: error instanceof Error ? error.message : "Unexpected email error.",
  }));
  return NextResponse.json({
    ok: true,
    order,
    email: mail.sent
      ? { sent: true, message: `Order marked dispatched and email sent to ${order.email}.` }
      : { sent: false, message: `Order marked dispatched, but the email failed (${"reason" in mail ? mail.reason : "unknown"}). Use "Resend dispatch email".` },
    message: `Order marked dispatched.`,
  });
}

if (action === "resend-dispatch") {
  const order = await getOrder(reference);
  if (!order || (order.status !== "DISPATCHED" && order.status !== "DELIVERED")) {
    return NextResponse.json({ ok: false, error: "Dispatch email can be re-sent only for dispatched orders." }, { status: 400 });
  }
  const mail = await sendDispatchEmail(order, order.trackingNote ?? null).catch((error) => ({
    sent: false as const,
    reason: error instanceof Error ? error.message : "Unexpected email error.",
  }));
  return NextResponse.json({
    ok: mail.sent,
    message: mail.sent ? `Dispatch email re-sent to ${order.email}.` : `Email failed: ${"reason" in mail ? mail.reason : "unknown"}`,
  });
}
<[PLHD86_never_used_51bce0c785ca2f68081bfa7d91973934]>The deliver/cancel branches stay as they are.
