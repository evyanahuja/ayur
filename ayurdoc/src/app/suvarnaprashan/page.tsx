import type { Metadata } from "next";
import Link from "next/link";
import { BadgePercent, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { SuvarnaOrderForm } from "@/components/SuvarnaOrderForm";
import { DEFAULT_PRODUCT, type SuvarnaProduct } from "@/content/suvarna";
import { getProduct } from "@/lib/suvarna/store";
import { formatMinor } from "@/content/vopd";
import { SITE } from "@/content/site";
import { canonical } from "@/seo/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order Suvarnaprashan Drops Online | Dr. Priyanka Likhar",
  description:
    "Order genuine Suvarnaprashan drops from Prakriti Ayurveda Clinic, Indore. Apply coupons, pay securely by UPI and get an email confirmation once your payment is verified. Home delivery across India.",
  alternates: { canonical: canonical("/suvarnaprashan") },
  openGraph: {
    title: "Order Suvarnaprashan Drops Online | Dr. Priyanka Likhar",
    description:
      "Order Suvarnaprashan drops online — coupon discounts, UPI payment and email order confirmation from Prakriti Ayurveda Clinic, Indore.",
    url: canonical("/suvarnaprashan"),
    type: "website",
  },
};

async function loadProduct(): Promise<SuvarnaProduct> {
  try {
    return await getProduct();
  } catch {
    return DEFAULT_PRODUCT;
  }
}

export default async function SuvarnaprashanOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  const product = await loadProduct();
  const initialReference = ref && /^SUV-[A-Z0-9]{6,12}$/.test(ref) ? ref : undefined;

  return (
    <main id="main" className="relative bg-[#fffdf8]">
      {/* Hero */}
      <section className="relative overflow-hidden bg-forest-950 text-cream-50">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-saffron-500/20 blur-[100px]" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-28 text-center sm:px-6 sm:pt-32">
          <p className="inline-flex items-center gap-2 rounded-full border border-saffron-400/40 bg-white/5 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-saffron-300">
            <Sparkles className="h-3.5 w-3.5" /> Prakriti Ayurveda Clinic · Indore
          </p>
          <h1 className="mx-auto mt-5 max-w-3xl font-display text-[clamp(1.9rem,5vw,3rem)] font-light leading-tight">
            Order <span className="italic text-saffron-300">Suvarnaprashan</span> Drops Online
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-cream-100/85">
            {product.tagline}. Order in 2 minutes, pay by UPI, and receive an email confirmation once your payment is verified.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] text-cream-100/80">
            <span className="inline-flex items-center gap-1.5"><BadgePercent className="h-4 w-4 text-saffron-300" /> Coupon discounts available</span>
            <span className="inline-flex items-center gap-1.5"><Truck className="h-4 w-4 text-saffron-300" /> Home delivery across India</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-saffron-300" /> Verified UPI payment</span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.35fr]">
          {/* Product card */}
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="overflow-hidden rounded-3xl border border-forest-900/10 bg-white shadow-luxe">
              <div className="bg-gradient-to-br from-forest-900 to-forest-950 px-6 py-6 text-cream-50">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-saffron-300">Suvarnaprashan Sanskar</p>
                <h2 className="mt-2 font-display text-[24px] leading-snug">{product.name}</h2>
                <p className="mt-1 text-[13px] text-cream-100/75">{product.packLabel}</p>
                <p className="mt-4 flex flex-wrap items-baseline gap-2">
                  <span className="font-display text-[34px] text-saffron-300">{formatMinor(product.priceMinor, "INR")}</span>
                  {product.strikeMinor && product.strikeMinor > product.priceMinor && (
                    <>
                      <span className="text-[16px] text-cream-100/50 line-through">{formatMinor(product.strikeMinor, "INR")}</span>
                      <span className="rounded-full bg-saffron-500/25 px-2 py-0.5 text-[11px] font-bold text-saffron-200">
                        Save {formatMinor(product.strikeMinor - product.priceMinor, "INR")}
                      </span>
                    </>
                  )}
                </p>
                <p className="mt-1 text-[12px] text-cream-100/60">Inclusive of taxes · delivery details confirmed by the clinic</p>
              </div>
              <div className="space-y-3 px-6 py-5 text-[13.5px] leading-relaxed text-forest-900/80">
                <p>{product.description}</p>
                <ul className="space-y-1.5">
                  {[
                    "Traditionally given on Pushya Nakshatra and as a daily course",
                    "Labelled, quality-verified preparation — batch details on the bottle",
                    "Dose schedule noted for your child when you share name & age",
                  ].map((point) => (
                    <li key={point} className="flex gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /> {point}
                    </li>
                  ))}
                </ul>
                <p className="rounded-xl bg-cream-100 p-3 text-[12.5px] text-forest-800/80">
                  <strong>Please note:</strong> Suvarnaprashan is a traditional Ayurvedic practice, not a substitute for the
                  recommended vaccination schedule. Keep vaccinations up to date as advised by your child&apos;s doctor.
                </p>
                <a
                  href={`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent("Namaste, I have a question about ordering Suvarnaprashan.")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-forest-900 underline decoration-saffron-400 decoration-2 underline-offset-4"
                >
                  <MessageCircle className="h-4 w-4" /> Questions? WhatsApp the clinic
                </a>
              </div>
            </div>

            <div className="mt-4 rounded-3xl border border-forest-900/10 bg-cream-100/70 p-5 text-[13px] leading-relaxed text-forest-900/80">
              <p className="font-semibold text-forest-950">How ordering works</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Fill your delivery address and apply a coupon if you have one.</li>
                <li>Place the order and pay the exact amount by UPI (QR shown on screen).</li>
                <li>Enter the UPI transaction reference (UTR). The clinic verifies the payment and emails your order confirmation.</li>
              </ol>
              <p className="mt-3">
                Want guidance first? Read the{" "}
                <Link href="/treatments/customized-suvarnaprashan" className="font-semibold text-saffron-700 underline underline-offset-2">
                  complete Suvarnaprashan guide
                </Link>{" "}
                or book a consultation instead.
              </p>
            </div>
          </aside>

          {/* Order form */}
          <section aria-labelledby="order-form-h" className="rounded-3xl border border-forest-900/10 bg-white p-5 shadow-luxe sm:p-7">
            <h2 id="order-form-h" className="font-display text-[22px] text-forest-950">
              {initialReference ? "Your Suvarnaprashan order" : "Place your order"}
            </h2>
            <p className="mt-1 text-[13px] text-forest-800/70">
              {initialReference
                ? "Continue your payment or check the current status below."
                : "Delivery across India. Pay by UPI — confirmation by email after verification."}
            </p>
            <div className="mt-5">
              <SuvarnaOrderForm initialReference={initialReference} />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
