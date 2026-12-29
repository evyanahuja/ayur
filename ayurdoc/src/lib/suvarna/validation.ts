export function validateOrderPayment(raw: {
  payerName: unknown;
  upiReference: unknown;
}): ValidationResult<{ payerName: string | null; upiReference: string | null }> {
  const errors: Record<string, string> = {};

  // Optional fields — either can be blank. If provided, run basic sanity checks.
  const payerName = typeof raw.payerName === "string" ? raw.payerName.trim().slice(0, 120) : "";
  if (payerName && payerName.length < 2) {
    errors.payerName = "If you fill in the payer name, enter at least 2 characters.";
  }

  const upiReference = typeof raw.upiReference === "string" ? raw.upiReference.trim().slice(0, 80) : "";
  if (upiReference && upiReference.length < 4) {
    errors.upiReference = "If you add a UTR, enter at least 4 characters.";
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      payerName: payerName || null,
      upiReference: upiReference || null,
    },
  };
}
