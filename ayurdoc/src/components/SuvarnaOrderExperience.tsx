"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { BadgePercent, CheckCircle2, Crown, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { cn } from "@/lib/cn";
import { SuvarnaOrderForm, type SuvarnaSelection } from "@/components/SuvarnaOrderForm";
import { useLanguage } from "@/i18n/LanguageContext";
import { suvarnaDict } from "@/i18n/suvarna";
import { formatMinor } from "@/content/vopd";
import { SITE } from "@/content/site";
import type { SuvarnaProduct } from "@/content/suvarna";
import { PageMandalas, SectionMandalas } from "@/components/ScrollMandala";
import { DealCelebration, ReferFriendsCard } from "@/components/SuvarnaSavings";
import { GoldMotes, LuxeStyles } from "@/components/SuvarnaLuxury";

function SummaryRow({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex justify-between gap-4", className)}>
      <dt className="shrink-0">{label}</dt>
      <dd className="text-right text-forest-950">{children}</dd>
    </div>
  );
}

export function SuvarnaOrderExperience({
  initialReference,
  product,
}: {
  initialReference?: string;
  product: SuvarnaProduct;
}) {
  const { lang } = useLanguage();
  const t = suvarnaDict(lang);
  const scrolledRef = useRef(false);

  // The order form reports every choice; the summary box on the left mirrors it.
  const [selection, setSelection] = useState<SuvarnaSelection>({
    variant: "regular",
    quantity: 1,
    city: "",
    state: "",
    couponCode: null,
    subtotalMinor: product.regular.priceMinor,
    discountMinor: 0,
    totalMinor: product.regular.priceMinor,
  });
  const chosen = product[selection.variant];
  const isLux = selection.variant === "customized";
  const deliverTo = [selection.city, selection.state].filter(Boolean).join(", ");
  const strikeUnitMinor = chosen.strikeMinor ?? chosen.priceMinor;
  const mrpTotalMinor = strikeUnitMinor * selection.quantity;
  const productSavedMinor = Math.max(0, mrpTotalMinor - selection.subtotalMinor);
  const couponSavedMinor = selection.discountMinor;

  // On phones the shared link lands on the hero; jump straight to the order
  // form (same section customers interact with). Runs once per page mount.
  useEffect(() => {
    if (scrolledRef.current) return;
    if (typeof window === "undefined") return;
    const isPhone = window.matchMedia("(max-width: 767px)").matches;
    if (!isPhone) return;
    scrolledRef.current = true;
    const timer = window.setTimeout(() => {
      document.getElementById("order-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 350);
    return () => window.clearTimeout(timer);
  }, []);

  const waClinic = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent("Namaste, I have a question about ordering Suvarnaprashan.")}`;

  return (
    <main id="main" className="relative bg-[#fffdf8]">
      <LuxeStyles />
      {/* Hero — the same mandala backdrop used on the site's other inner-page heroes */}
      <section className="mandala-section relative overflow-hidden bg-forest-950 text-cream-50">
        <SectionMandalas id="suvarna-order-hero" palette="marigold" side="left" dark innerHero />
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-saffron-500/20 blur-[100px]" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-28 text-center sm:px-6 sm:pt-32">
          <p className="inline-flex items-center gap-2 rounded-full border border-saffron-400/40 bg-white/5 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-saffron-300">
            <Sparkles className="h-3.5 w-3.5" /> {t.hero.eyebrow}
          </p>
          <h1 className="mx-auto mt-5 max-w-3xl font-display text-[clamp(1.9rem,5vw,3rem)] font-light leading-tight">
            {t.hero.titleA}
            <span className="italic text-saffron-300">{t.hero.titleGold}</span>
            {t.hero.titleB}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-cream-100/85">{t.hero.subtitle}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] text-cream-100/80">
            <span className="inline-flex items-center gap-1.5"><BadgePercent className="h-4 w-4 text-saffron-300" /> {t.hero.badgeCoupons}</span>
            <span className="inline-flex items-center gap-1.5"><Truck className="h-4 w-4 text-saffron-300" /> {t.hero.badgeDelivery}</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-saffron-300" /> {t.hero.badgeVerified}</span>
          </div>
        </div>
      </section>

      <div className="mandala-section relative">
        <PageMandalas id="suvarna-order-body" tall />
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.35fr]">
          {/* Product summary */}
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div data-lux={isLux} className={cn("overflow-hidden rounded-3xl border border-forest-900/10 bg-white shadow-luxe", isLux && "sv-lux-frame")}>
              <div className={cn("relative px-6 py-6 text-cream-50", isLux ? "sv-lux-head sv-sheen" : "bg-gradient-to-br from-forest-900 to-forest-950")}>
                {isLux && <GoldMotes />}
                {isLux && (
                  <span className="sv-gold-fill mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em]">
                    <Crown className="h-3 w-3" aria-hidden="true" />
                    {t.luxe.seal}
                  </span>
                )}
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-saffron-300">{t.aside.tag}</p>
                <h2 className={cn("mt-2 font-display leading-snug", isLux ? "sv-foil text-[28px]" : "text-[24px]")}>{t.variants[selection.variant]}</h2>
                {chosen.tagline && <p className="mt-1 text-[13px] text-cream-100/75">{chosen.tagline}</p>}

                <div className="mt-4 space-y-2">
                  {(["customized", "regular"] as const).map((id) => {
                    const item = product[id];
                    const selected = id === selection.variant;
                    return (
                      <div
                        key={id}
                        aria-current={selected ? "true" : undefined}
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 ring-1 transition-colors",
                          selected ? "bg-saffron-500/15 ring-saffron-400/30" : "bg-white/5 ring-transparent"
                        )}
                      >
                        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                          {t.variants[id]}
                          {selected && selection.quantity > 1 && <span className="hidden text-saffron-300 sm:inline">× {selection.quantity}</span>}
                          {selected && <CheckCircle2 className="hidden h-4 w-4 shrink-0 text-saffron-300 sm:block" aria-hidden />}
                        </span>
                        <span className="flex items-baseline gap-2">
                          <span className="font-display text-[20px] text-saffron-300">{formatMinor(item.priceMinor, "INR")}</span>
                          {item.strikeMinor && item.strikeMinor > item.priceMinor && (
                            <span className="text-[12.5px] text-cream-100/50 line-through">{formatMinor(item.strikeMinor, "INR")}</span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-[12px] text-cream-100/60">{t.aside.perCourse}</p>
              </div>
              <div className="space-y-3 px-6 py-5 text-[13.5px] leading-relaxed text-forest-900/80">
                <p>{chosen.description}</p>
                <ul className="space-y-1.5">
                  {t.aside.points.map((point) => (
                    <li key={point} className="flex gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /> {point}
                    </li>
                  ))}
                </ul>
                <p className="rounded-xl bg-cream-100 p-3 text-[12.5px] text-forest-800/80">{t.aside.caution}</p>
                {/* Kept low in the box so it sits beside the address and quantity fields. */}
                <div className="rounded-2xl border border-saffron-500/40 bg-white px-4 py-3 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-saffron-700">{t.aside.yourSelection}</p>
                  <dl className="mt-2 space-y-1.5 text-[13px] leading-snug">
                    <SummaryRow label={t.form.pack}>{chosen.packLabel}</SummaryRow>
                    <SummaryRow label={t.form.qty}>
                      {formatMinor(selection.subtotalMinor / selection.quantity, "INR")} × {selection.quantity}
                    </SummaryRow>
                    {mrpTotalMinor > selection.subtotalMinor && (
                      <SummaryRow label={t.deal.mrpTotal}>
                        <span className="text-forest-900/45 line-through">{formatMinor(mrpTotalMinor, "INR")}</span>
                      </SummaryRow>
                    )}
                    {productSavedMinor > 0 && (
                      <SummaryRow label={t.deal.priceSavings} className="text-emerald-800">
                        <span className="font-bold text-emerald-800">− {formatMinor(productSavedMinor, "INR")}</span>
                      </SummaryRow>
                    )}
                    {deliverTo && <SummaryRow label={t.form.deliverTo}>{deliverTo}</SummaryRow>}
                    {selection.discountMinor > 0 && (
                      <SummaryRow label={`${t.form.couponSavings}${selection.couponCode ? ` (${selection.couponCode})` : ""}`} className="text-emerald-800">
                        − {formatMinor(selection.discountMinor, "INR")}
                      </SummaryRow>
                    )}
                    <SummaryRow label={t.form.total} className="border-t border-forest-900/10 pt-2 text-[15px] font-bold text-forest-950">
                      {formatMinor(selection.totalMinor, "INR")}
                    </SummaryRow>
                  </dl>
                </div>
                {couponSavedMinor > 0 ? (
                  <DealCelebration code={selection.couponCode ?? ""} couponSavedMinor={couponSavedMinor} productSavedMinor={productSavedMinor} />
                ) : productSavedMinor > 0 ? (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-emerald-700 px-3 py-2 text-white shadow-sm">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-bold">
                      <BadgePercent className="h-4 w-4 text-saffron-300" aria-hidden="true" />
                      {t.deal.youSaveLabel}
                    </span>
                    <strong className="font-display text-[17px]">{formatMinor(productSavedMinor, "INR")}</strong>
                  </div>
                ) : null}
                <a
                  href={waClinic}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-forest-900 underline decoration-saffron-400 decoration-2 underline-offset-4"
                >
                  <MessageCircle className="h-4 w-4" /> {t.aside.questions}
                </a>
              </div>
            </div>

            <div className="mt-4 rounded-3xl border border-forest-900/10 bg-cream-100/70 p-5 text-[13px] leading-relaxed text-forest-900/80">
              <p className="font-semibold text-forest-950">{t.aside.howTitle}</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                {t.aside.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="mt-3">
                {t.aside.guidePre}{" "}
                <Link href="/treatments/customized-suvarnaprashan" className="font-semibold text-saffron-700 underline underline-offset-2">
                  {t.aside.guideLink}
                </Link>{" "}
                {t.aside.guidePost}
              </p>
            </div>
            <ReferFriendsCard />
          </aside>

          {/* Order form — the mobile auto-scroll target */}
          <section id="order-form" aria-labelledby="order-form-h" className="scroll-mt-24 rounded-3xl border border-forest-900/10 bg-white p-5 shadow-luxe sm:p-7 lg:self-start">
            <h2 id="order-form-h" className="font-display text-[22px] text-forest-950">
              {initialReference ? t.form.headingRef : t.form.heading}
            </h2>
            <p className="mt-1 text-[13px] text-forest-800/70">{t.form.sub}</p>
            <div className="mt-5">
              <SuvarnaOrderForm initialReference={initialReference} onSelectionChange={setSelection} />
            </div>
          </section>
        </div>
        </div>
      </div>
    </main>
  );
}
