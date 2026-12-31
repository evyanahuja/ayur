/* Suvarnaprashan order emails. Reuses the shared Resend/SMTP transport.
   The customer order confirmation is sent only after the clinic verifies the
   payment in its bank/UPI account — exactly like appointment confirmations. */
import { sendSystemEmail } from "@/lib/email";
import { formatMinor, formatIsoDateToDDMMYYYY } from "@/content/vopd";
import { SITE } from "@/content/site";
import { CLINIC_EMAIL } from "@/lib/vopd/config";
import type { SuvarnaOrder } from "@/db/schema";

const BRAND = "#0e2b21";
const GOLD = "#f4bc4f";
const CREAM = "#fffdf8";

function esc(value: string | null | undefined): string {
  return (value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function shell(title: string, subtitle: string, rows: [string, string][], note: string, cta?: { label: string; url: string }): string {
  const cellKey = "padding:6px 8px 6px 0;color:#6b7d73;width:34%;vertical-align:top;word-break:break-word;overflow-wrap:anywhere";
  const cellVal = "padding:6px 0;vertical-align:top;word-break:break-word;overflow-wrap:anywhere";
  return `<style>@media only screen and (max-width:480px){.bc-wrap{width:100%!important}.bc-pad{padding:18px 16px!important}.bc-hd{padding:20px 16px!important}.bc-row td{display:block!important;width:100%!important;padding:2px 0!important}.bc-row td.bc-k{padding-top:8px!important}}</style>
  <div class="bc-wrap" style="font-family:Arial,sans-serif;width:100%;max-width:600px;margin:0 auto;background:${CREAM};border:1px solid #e7e0cf;border-radius:16px;overflow:hidden">
  <div class="bc-hd" style="background:${BRAND};color:#fdf0d3;padding:22px 26px;word-break:break-word;overflow-wrap:anywhere">
    <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${GOLD}">${esc(subtitle)}</p>
    <h2 style="margin:8px 0 0;font-size:21px;line-height:1.3;word-break:break-word;overflow-wrap:anywhere">${esc(title)}</h2>
  </div>
  <div class="bc-pad" style="padding:22px 26px;color:#1a2b23;font-size:14px;line-height:1.6;word-break:break-word;overflow-wrap:anywhere">
    <table style="width:100%;max-width:100%;border-collapse:collapse;table-layout:fixed">${rows
      .map(([k, v]) => `<tr class="bc-row"><td class="bc-k" style="${cellKey}">${esc(k)}</td><td style="${cellVal}"><strong>${esc(v)}</strong></td></tr>`)
      .join("")}</table>
    ${cta ? `<p style="margin:20px 0 0"><a href="${esc(cta.url)}" style="display:inline-block;max-width:100%;background:${BRAND};color:#fdf0d3;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold;word-break:break-word;overflow-wrap:anywhere">${esc(cta.label)}</a></p>` : ""}
    <p style="margin:18px 0 0">${esc(note)}</p>
    <p style="margin:16px 0 0;font-size:12px;color:#6b7d73">Dr. Priyanka Likhar · Prakriti Ayurveda Clinic · ${esc(SITE.phoneDisplay)}</p>
  </div></div>`;
}

const inr = (minor: number) => formatMinor(minor, "INR");

function orderRows(order: SuvarnaOrder): [string, string][] {
  return [
    ["Order reference", order.reference],
    ["Type", order.variant === "customized" ? "Customized — made specifically for the child" : "Regular monthly course"],
    ["Product", `${order.productName} (${order.packLabel})`],
    ["Quantity", String(order.quantity)],
    ["Subtotal", inr(order.subtotalMinor)],
    ...(order.discountMinor > 0
      ? [["Coupon discount", `− ${inr(order.discountMinor)}${order.couponCode ? ` (${order.couponCode})` : ""}`] as [string, string]]
      : []),
    ["Total", inr(order.totalMinor)],
  ];
}

function addressRows(order: SuvarnaOrder): [string, string][] {
  const address = [order.addressLine1, order.addressLine2, order.landmark, `${order.city}, ${order.state} — ${order.pincode}`]
    .filter(Boolean)
    .join(", ");
  return [
    ["Name", order.customerName],
    ["Phone", order.phone],
    ["Delivery address", address],
    ...(order.childName || order.childDob || order.childAge
      ? [[
          "For child",
          [
            order.childName,
            order.childAge ? `Age: ${order.childAge}` : "",
            order.childDob ? `DOB: ${formatIsoDateToDDMMYYYY(order.childDob)}` : "",
          ].filter(Boolean).join(" · "),
        ] as [string, string]]
      : []),
  ];
}

const orderPayUrl = (reference: string) => `${SITE.siteUrl}/suvarnaprashan?ref=${reference}`;

/** Sent right after the order is placed: what to pay and how. */
export async function sendOrderAcknowledgement(order: SuvarnaOrder) {
  const free = order.totalMinor === 0;
  const rows = [...orderRows(order), ...addressRows(order)];
  return sendSystemEmail({
    to: order.email,
    replyTo: CLINIC_EMAIL,
    subject: free ? `Suvarnaprashan order confirmed — ${order.reference}` : `Suvarnaprashan order placed — ${order.reference} — payment pending`,
    html: shell(
      free ? "Your Suvarnaprashan order is confirmed" : "Your Suvarnaprashan order is placed",
      free ? "Order confirmed" : "Payment pending",
      rows,
      free
        ? "Your coupon covered the full amount, so no payment is needed. The clinic will dispatch your order and share tracking on WhatsApp/email."
        : `Please pay ${inr(order.totalMinor)} by UPI using your order reference ${order.reference}, then submit the UPI transaction reference on the order page. Your order is confirmed once the clinic verifies the payment.`,
      { label: free ? "View your order" : "Complete your payment", url: orderPayUrl(order.reference) }
    ),
    text: [
      free ? "Your Suvarnaprashan order is confirmed" : "Your Suvarnaprashan order is placed",
      ...rows.map(([k, v]) => `${k}: ${v}`),
      free ? "No payment is needed." : `Pay ${inr(order.totalMinor)} via UPI and submit the transaction reference: ${orderPayUrl(order.reference)}`,
    ].join("\n"),
  });
}

/** The order confirmation email — sent once payment is verified (or instantly
 *  for fully coupon-covered orders). */
export async function sendOrderConfirmation(order: SuvarnaOrder) {
  const rows: [string, string][] = [...orderRows(order), ...addressRows(order), ["Status", "Confirmed — being packed"]];
  return sendSystemEmail({
    to: order.email,
    replyTo: CLINIC_EMAIL,
    subject: `Payment received — Suvarnaprashan order confirmed — ${order.reference}`,
    html: shell(
      "Payment received — order confirmed 🎉",
      "Suvarnaprashan order confirmed",
      rows,
      "Thank you! Your payment has been verified and your Suvarnaprashan order is confirmed. The clinic will dispatch it shortly and share the tracking details on WhatsApp/email. Please keep your order reference handy for any questions.",
      { label: "Track your order", url: orderPayUrl(order.reference) }
    ),
    text: [
      "Payment received — your Suvarnaprashan order is confirmed.",
      ...rows.map(([k, v]) => `${k}: ${v}`),
      "The clinic will dispatch your order shortly and share tracking details.",
    ].join("\n"),
  });
}

export async function sendAdminNewOrder(order: SuvarnaOrder) {
  const rows: [string, string][] = [...orderRows(order), ...addressRows(order), ["Status", `${order.status} / ${order.paymentStatus}`]];
  return sendSystemEmail({
    to: CLINIC_EMAIL,
    replyTo: order.email,
    subject: `New Suvarnaprashan order — ${order.reference} — ${inr(order.totalMinor)}`,
    html: shell(
      "New Suvarnaprashan order",
      order.totalMinor === 0 ? "Fully coupon-covered" : "Payment not yet submitted",
      rows,
      "Open the admin console → Suvarnaprashan tab to manage this order."
    ),
    text: [`New Suvarnaprashan order ${order.reference}`, ...rows.map(([k, v]) => `${k}: ${v}`)].join("\n"),
  });
}

export async function sendAdminPaymentSubmitted(order: SuvarnaOrder) {
  const rows: [string, string][] = [
    ...orderRows(order),
    ...addressRows(order),
    ["Payer name", order.payerName || "—"],
    ["UPI reference (UTR)", order.upiReference || "—"],
    ["Status", `${order.status} / ${order.paymentStatus}`],
  ];
  return sendSystemEmail({
    to: CLINIC_EMAIL,
    replyTo: order.email,
    subject: `Suvarnaprashan payment submitted — ${order.reference} — verify in clinic account`,
    html: shell(
      "Order payment reference submitted",
      "Manual verification required",
      rows,
      "This is NOT a verification. Check the clinic bank/UPI account, then verify the payment in the admin console → Suvarnaprashan tab. The customer receives the confirmation email only after you verify."
    ),
    text: [
      `Suvarnaprashan payment submitted for ${order.reference} (${inr(order.totalMinor)}).`,
      ...rows.map(([k, v]) => `${k}: ${v}`),
      "Verify in the clinic account before confirming.",
    ].join("\n"),
  });
}
