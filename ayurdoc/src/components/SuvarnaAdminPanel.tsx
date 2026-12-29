{selected.status === "CONFIRMED" && (
  <span className="flex flex-wrap items-center gap-2">
    <input
      className="w-72 rounded-xl border border-forest-900/15 bg-white px-3 py-2 text-[13px]"
      placeholder="Tracking URL (preferred) or courier + tracking code"
      value={trackingDraft}
      onChange={(e) => setTrackingDraft(e.target.value)}
    />
    <button
      type="button"
      disabled={busy}
      onClick={() => void orderAction(selected.reference, "dispatch", { trackingNote: trackingDraft })}
      className="rounded-full bg-sky-700 px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
    >
      Mark dispatched &amp; email customer
    </button>
    <button type="button" disabled={busy}
      onClick={() => void orderAction(selected.reference, "resend-confirmation")}
      className="rounded-full border border-forest-900/20 px-4 py-2 text-[12.5px] font-semibold text-forest-900 disabled:opacity-50">
      Resend confirmation
    </button>
  </span>
)}

{selected.status === "DISPATCHED" && (
  <>
    <button type="button" disabled={busy}
      onClick={() => void orderAction(selected.reference, "deliver")}
      className="rounded-full bg-forest-950 px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50">
      Mark delivered
    </button>
    <button type="button" disabled={busy}
      onClick={() => void orderAction(selected.reference, "resend-dispatch", { trackingNote: selected.trackingNote ?? "" })}
      className="rounded-full border border-forest-900/20 px-4 py-2 text-[12.5px] font-semibold text-forest-900 disabled:opacity-50">
      Resend dispatch email
    </button>
  </>
)}
