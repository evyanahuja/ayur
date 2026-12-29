// 1) In submitPayment(), remove the required checks — accept screenshot alone:
async function submitPayment() {
  if (!created) return;
  setPayErrors({});
  // Screenshot is the only thing we actually require.
  setPayBusy(true);
  setFormError("");
  try {
    const fd = new FormData();
    if (payment.payerName.trim()) fd.set("payerName", payment.payerName.trim());
    if (payment.upiReference.trim()) fd.set("upiReference", payment.upiReference.trim());
    if (screenshot) fd.set("screenshot", screenshot);
    else {
      setPayErrors({ screenshot: "Please upload the UPI success-screen screenshot." });
      setPayBusy(false);
      return;
    }
    const response = await fetch(`/api/suvarna/orders/${created.reference}/payment`, { method: "POST", body: fd });
    // ...rest unchanged
  }
}

// 2) Label strings (or edit en/hi/mr/gu in src/i18n/suvarna.ts):
payerName: "Name on UPI (optional)",
utr:       "UTR / UPI reference (optional)",
errPayer:  "",
errUtr:    "",
// Add helper text below the inputs: "Don't worry if you don't have these handy —
// the screenshot and Dr. Priyanka's UPI passbook are enough."

// 3) Coupon success — set a tiny boolean to mount <ConfettiBurst /> keyed to a counter:
const [couponFire, setCouponFire] = useState(0);
// ...after setCoupon({ ...success... })
setCouponFire((n) => n + 1);
// Wrap the totals card in <div className="relative"> and drop in:
{coupon && (
  <>
    <ConfettiBurst firing={couponFire} />
    <div className="savings-banner mt-3 rounded-xl px-4 py-3 text-[13px] font-semibold text-forest-950">
      <Sparkles className="mr-1 inline h-4 w-4 text-saffron-700" />
      You save {formatMinor(previewDiscount, "INR")} on this order.
    </div>
  </>
)}
