"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BadgePercent, Crown, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { cn } from "@/lib/cn";
import { SuvarnaOrderForm, type SuvarnaSelection } from "@/components/SuvarnaOrderForm";
import { useLanguage } from "@/i18n/LanguageContext";
import { suvarnaDict } from "@/i18n/suvarna";
import { formatMinor } from "@/content/vopd";
import { SITE } from "@/content/site";
import type { SuvarnaProduct } from "@/content/suvarna";
import { PageMandalas, SectionMandalas } from "@/components/ScrollMandala";
import { ReferFriendsCard } from "@/components/SuvarnaSavings";
import { GoldMotes, LuxeStyles } from "@/components/SuvarnaLuxury";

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

  // The order form reports every choice; the header pill & gold frame mirror it.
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
  const strikeUnitMinor = chosen.strikeMinor ?? chosen.priceMinor;
  const totalSavedMinor = Math.max(0, strikeUnitMinor * selection.quantity - selection.subtotalMinor) + selection.discountMinor;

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
      {/* Hero */}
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
          {/* Full-width Order Form card — utilizes the full container width */}
          <section
            id="order-form"
            aria-labelledby="order-form-h"
            data-lux={isLux}
            className={cn(
              "scroll-mt-24 rounded-3xl border bg-white p-5 shadow-luxe transition sm:p-8",
              isLux ? "sv-lux-frame" : "border-forest-900/10"
            )}
          >
            {/* Compact live summary header inside the full-width card */}
            <div
              className={cn(
                "relative mb-6 flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5",
                isLux
                  ? "sv-lux-head sv-sheen border-saffron-400/40 text-cream-50"
                  : "border-forest-900/10 bg-cream-100/70 text-forest-950"
              )}
            >
              {isLux && <GoldMotes />}
              <div className="relative">
                {isLux && (
                  <span className="sv-gold-fill mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em]">
                    <Crown className="h-3 w-3" aria-hidden="true" />
                    {t.luxe.seal}
                  </span>
                )}
                <h2
                  id="order-form-h"
                  className={cn(
                    "font-display text-[24px] leading-snug sm:text-[27px]",
                    isLux ? "sv-foil" : "text-forest-950"
                  )}
                >
                  {initialReference ? t.form.headingRef : t.form.heading}
                </h2>
                <p className={cn("mt-1 text-[13px]", isLux ? "text-cream-100/80" : "text-forest-800/70")}>
                  {t.form.sub}
                </p>
              </div>

              <div
                className={cn(
                  "relative flex shrink-0 flex-wrap items-center gap-3 rounded-2xl border px-4 py-2.5",
                  isLux ? "border-saffron-300/30 bg-white/5" : "border-forest-900/10 bg-white"
                )}
              >
                <div>
                  <p className={cn("text-[10.5px] font-semibold uppercase tracking-[0.12em]", isLux ? "text-saffron-300" : "text-forest-700/75")}>
                    {t.variants[selection.variant]} · {selection.quantity} {selection.quantity > 1 ? t.form.bottles : t.form.bottle}
                  </p>
                  <p className={cn("font-display text-[22px] font-semibold leading-tight", isLux ? "text-[#fbe6a8]" : "text-forest-950")}>
                    {formatMinor(selection.totalMinor, "INR")}
                  </p>
                </div>
                {totalSavedMinor > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1 text-[11.5px] font-bold text-white shadow-sm">
                    <BadgePercent className="h-3.5 w-3.5 text-saffron-300" aria-hidden="true" />
                    {t.variants.save.replace("{amount}", formatMinor(totalSavedMinor, "INR"))}
                  </span>
                )}
              </div>
            </div>

            <SuvarnaOrderForm initialReference={initialReference} onSelectionChange={setSelection} />
          </section>

          {/* How ordering works + Refer friends side-by-side below the form */}
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
            <div className="flex flex-col justify-between rounded-3xl border border-forest-900/10 bg-cream-100/80 p-6 text-[13.5px] leading-relaxed text-forest-900/80 shadow-sm">
              <div>
                <p className="font-display text-[19px] font-semibold text-forest-950">{t.aside.howTitle}</p>
                <ol className="mt-3 list-decimal space-y-2 pl-5">
                  {t.aside.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <p className="mt-4">
                  {t.aside.guidePre}{" "}
                  <Link href="/treatments/customized-suvarnaprashan" className="font-semibold text-saffron-700 underline underline-offset-2">
                    {t.aside.guideLink}
                  </Link>{" "}
                  {t.aside.guidePost}
                </p>
              </div>
              <div className="mt-5 border-t border-forest-900/10 pt-4">
                <a
                  href={waClinic}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 font-semibold text-forest-900 underline decoration-saffron-400 decoration-2 underline-offset-4"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  {t.aside.questions}
                </a>
              </div>
            </div>

            <ReferFriendsCard className="mt-0 flex h-full flex-col justify-between" />
          </div>
        </div>
      </div>
    </main>
  );
}
