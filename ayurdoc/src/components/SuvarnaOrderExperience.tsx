"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { BadgePercent, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { SuvarnaOrderForm } from "@/components/SuvarnaOrderForm";
import { useLanguage } from "@/i18n/LanguageContext";
import { suvarnaDict } from "@/i18n/suvarna";
import { formatMinor } from "@/content/vopd";
import { SITE } from "@/content/site";
import type { SuvarnaProduct } from "@/content/suvarna";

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
      {/* Hero */}
      <section className="relative overflow-hidden bg-forest-950 text-cream-50">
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

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.35fr]">
          {/* Product summary */}
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="overflow-hidden rounded-3xl border border-forest-900/10 bg-white shadow-luxe">
              <div className="bg-gradient-to-br from-forest-900 to-forest-950 px-6 py-6 text-cream-50">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-saffron-300">{t.aside.tag}</p>
                <h2 className="mt-2 font-display text-[24px] leading-snug">{t.variants.customized}</h2>
                <p className="mt-1 text-[13px] text-cream-100/75">{product.customized.tagline}</p>

                <div className="mt-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/5 px-4 py-2.5">
                    <span className="text-[13px] font-semibold">{t.variants.regular}</span>
                    <span className="flex items-baseline gap-2">
                      <span className="font-display text-[20px] text-saffron-300">{formatMinor(product.regular.priceMinor, "INR")}</span>
                      {product.regular.strikeMinor && product.regular.strikeMinor > product.regular.priceMinor && (
                        <span className="text-[12.5px] text-cream-100/50 line-through">{formatMinor(product.regular.strikeMinor, "INR")}</span>
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-saffron-500/15 px-4 py-2.5 ring-1 ring-saffron-400/30">
                    <span className="text-[13px] font-semibold text-saffron-200">{t.variants.customized}</span>
                    <span className="flex items-baseline gap-2">
                      <span className="font-display text-[20px] text-saffron-300">{formatMinor(product.customized.priceMinor, "INR")}</span>
                      {product.customized.strikeMinor && product.customized.strikeMinor > product.customized.priceMinor && (
                        <span className="text-[12.5px] text-cream-100/50 line-through">{formatMinor(product.customized.strikeMinor, "INR")}</span>
                      )}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-[12px] text-cream-100/60">{t.aside.perCourse}</p>
              </div>
              <div className="space-y-3 px-6 py-5 text-[13.5px] leading-relaxed text-forest-900/80">
                <p>{product.customized.description}</p>
                <ul className="space-y-1.5">
                  {t.aside.points.map((point) => (
                    <li key={point} className="flex gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /> {point}
                    </li>
                  ))}
                </ul>
                <p className="rounded-xl bg-cream-100 p-3 text-[12.5px] text-forest-800/80">{t.aside.caution}</p>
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
          </aside>

          {/* Order form — the mobile auto-scroll target */}
          <section id="order-form" data-patient-enquiry aria-labelledby="order-form-h" className="scroll-mt-24 rounded-3xl border border-forest-900/10 bg-white p-5 shadow-luxe sm:p-7">
            <h2 id="order-form-h" className="font-display text-[22px] text-forest-950">
              {initialReference ? t.form.headingRef : t.form.heading}
            </h2>
            <p className="mt-1 text-[13px] text-forest-800/70">{t.form.sub}</p>
            <div className="mt-5">
              <SuvarnaOrderForm initialReference={initialReference} />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
