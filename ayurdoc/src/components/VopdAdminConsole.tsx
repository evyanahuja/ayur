// 1) Inside the component:
const [pulse, setPulse] = useState({ apptPending: 0, orderPending: 0 });
const [dismissedGoogle, setDismissedGoogle] = useState(false);
const seenAppt = useRef(0);
const seenOrders = useRef(0);
const [toast, setToast] = useState<string | null>(null);

useEffect(() => {
  let cancelled = false;
  async function tick() {
    try {
      const res = await fetch("/api/admin/pulse", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (cancelled || !data.ok) return;
      setPulse((prev) => {
        if (seenAppt.current === 0 && seenOrders.current === 0) {
          seenAppt.current = data.apptPending;
          seenOrders.current = data.orderPending;
          return { apptPending: data.apptPending, orderPending: data.orderPending };
        }
        if (data.apptPending > prev.apptPending) {
          setToast("New appointment awaiting verification");
          setTimeout(() => setToast(null), 4500);
        }
        if (data.orderPending > prev.orderPending) {
          setToast("New Suvarnaprashan order awaiting verification");
          setTimeout(() => setToast(null), 4500);
        }
        return { apptPending: data.apptPending, orderPending: data.orderPending };
      });
    } catch { /* offline — ignore */ }
  }
  void tick();
  const id = window.setInterval(tick, 30_000);
  return () => { cancelled = true; window.clearInterval(id); };
}, []);

// When the user opens a tab, mark those as "seen" for the badge.
function openSection(key) {
  setSection(key);
  if (key === "appointments" || key === "payments") seenAppt.current = pulse.apptPending;
  if (key === "suvarna") seenOrders.current = pulse.orderPending;
}

// 2) Update document title whenever counts change:
useEffect(() => {
  const total = pulse.apptPending + pulse.orderPending;
  document.title = total > 0
    ? `(${total}) Pending · Admin — Dr. Priyanka`
    : `Admin — Dr. Priyanka`;
}, [pulse]);

// 3) Badges next to the tab buttons:
{([
  ["overview", "Overview"],
  ["appointments", "Appointments", pulse.apptPending],
  ["suvarna", "Suvarnaprashan orders", pulse.orderPending],
  // ...other tabs unchanged...
] as const).map(([key, label, count]) => (
  <button key={key} onClick={() => openSection(key)} /* ...existing styles... */>
    {label}
    {typeof count === "number" && count > 0 && (
      <span className={"badge-dot ml-1.5 inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold " + (section === key ? "bg-saffron-400 text-forest-950" : "bg-red-600 text-white")}>
        {count}
      </span>
    )}
  </button>
))}

// 4) Make the Google warning dismissible + clarify that emails keep working:
{calendar && !dismissedGoogle && (
  <p className={cn("mt-3 flex items-start gap-2 rounded-xl border px-4 py-3 text-[13px]",
    calendar.configured && calendar.reachable ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-amber-900")}>
    <Video className="mt-0.5 h-4 w-4 shrink-0" />
    <span className="flex-1">
      <strong>Google Meet / Calendar only.</strong>{" "}
      Confirmation emails are unaffected — they send via Resend/SMTP regardless.
      {" "}{calendar.message}
    </span>
    <button type="button" onClick={() => setDismissedGoogle(true)} className="text-[11px] font-semibold underline">Dismiss</button>
  </p>
)}
