/** Sent when the admin marks the order DISPATCHED. Accepts a free-text note;
 *  if it looks like a URL it is rendered as a Track Package button. */
export async function sendDispatchEmail(order: SuvarnaOrder, trackingNote?: string | null) {
  const note = trackingNote?.trim() || "";
  const trackingUrl = /^https?:\/\/\S+$/i.test(note) ? note : null;

  const rows: [string, string][] = [
    ["Order reference", order.reference],
    ["Product", `${order.productName} (${order.packLabel}) × ${order.quantity}`],
    ["Total paid", inr(order.totalMinor)],
    ...(trackingUrl
      ? [["Tracking", "Click the Track Package button below"] as [string, string]]
      : note
        ? [["Courier / tracking", note] as [string, string]]
        : []),
  ];

  return sendSystemEmail({
    to: order.email,
    replyTo: CLINIC_EMAIL,
    subject: `Your Suvarnaprashan is on its way — ${order.reference}`,
    html: shell(
      `Order ${order.reference} dispatched`,
      "Order on its way",
      rows,
      trackingUrl
        ? "Your Suvarnaprashan has been packed and handed to our courier partner. Tap the button below to track live delivery updates."
        : note
          ? "Your Suvarnaprashan has been dispatched using the courier reference below. We'll share the live link on WhatsApp once available."
          : "Your Suvarnaprashan has been handed to our courier partner; tracking details will follow on WhatsApp shortly.",
      trackingUrl ? { label: "Track package", url: trackingUrl } : undefined
    ),
    text: [
      "Your Suvarnaprashan order has been dispatched.",
      ...rows.map(([k, v]) => `${k}: ${v}`),
      trackingUrl ? `Track package: ${trackingUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  });
}
