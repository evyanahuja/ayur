export async function submitOrderPayment(
  reference: string,
  payment: { payerName: string | null; upiReference: string | null },
  screenshot?: OrderScreenshotInput
): Promise<SuvarnaOrder> {
  await ensureSuvarnaSchema();
  return db.transaction(async (tx) => {
    const now = new Date();
    const [updated] = await tx
      .update(suvarnaOrders)
      .set({
        payerName: payment.payerName,              // null when omitted
        upiReference: payment.upiReference,        // null when omitted
        paymentStatus: "SUBMITTED",
        paymentSubmittedAt: now,
        status: "PAYMENT_VERIFICATION_PENDING",
        updatedAt: now,
      })
      // ...rest of the function unchanged...
      .returning();
    if (!updated) {
      // keep existing error-throwing branches
    }
    if (screenshot) {
      // ...existing screenshot insert unchanged...
    }
    return updated;
  });
}
