"use client";

/* Small, self-contained extras for the Suvarnaprashan order page:
   - ConfettiBurst: one-shot celebration particles (pure CSS, reduced-motion safe)
   - DealCelebration: the "you got a great deal" card shown when a coupon lands
   - ReferFriendsCard: refer Suvarnaprashan to friends & family (WhatsApp / copy / share)
   All copy comes from src/i18n/suvarna.ts so the four languages stay in sync. */

import { useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { BadgePercent, Check, Copy, Gift, MessageCircle, PartyPopper, Share2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useLanguage } from "@/i18n/LanguageContext";
import { suvarnaDict } from "@/i18n/suvarna";
import { formatMinor } from "@/content/vopd";
import { SITE } from "@/content/site";

const SAVINGS_CSS = `
.sv-confetti{position:absolute;inset:0;overflow:visible;pointer-events:none}
.sv-confetti i{position:absolute;top:-8px;width:7px;height:11px;border-radius:2px;opacity:0;animation:sv-fall 1.55s cubic-bezier(.2,.62,.42,1) forwards}
@keyframes sv-fall{0%{opacity:0;transform:translate3d(0,-6px,0) rotate(0deg)}12%{opacity:1}100%{opacity:0;transform:translate3d(var(--dx,20px),165px,0) rotate(var(--rot,220deg))}}
.sv-pop{animation:sv-pop .45s cubic-bezier(.2,1.35,.4,1) both}
@keyframes sv-pop{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){
  .sv-confetti i{animation:none;opacity:.45;top:38%}
  .sv-pop{animation:none}
}`;

function SavingsStyles() {
  return <style>{SAVINGS_CSS}</style>;
}

/** Repeatable pseudo-random numbers, so a re-render never reshuffles the confetti. */
function seededRandom(seed: string) {
  let h = 7;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return () => {
    h = (h * 1664525 + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

const noSubscription = () => () => {};

export function ConfettiBurst({ burstKey, pieces = 18 }: { burstKey: string | number; pieces?: number }) {
  const bits = useMemo(() => {
    const rnd = seededRandom(String(burstKey));
    const colors = ["#c8922b", "#e7c27d", "#123527", "#2e7354", "#a64e76", "#186f73", "#e0a94b"];
    return Array.from({ length: pieces }, (_, i) => ({
      left: 3 + rnd() * 94,
      delay: rnd() * 0.22,
      dx: Math.round((rnd() - 0.5) * 130),
      rot: Math.round(180 + rnd() * 320) * (rnd() > 0.5 ? 1 : -1),
      color: colors[i % colors.length],
      round: rnd() > 0.62,
    }));
  }, [burstKey, pieces]);

  return (
    <span className="sv-confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i
          key={`${burstKey}-${i}`}
          style={
            {
              left: `${b.left}%`,
              backgroundColor: b.color,
              animationDelay: `${b.delay}s`,
              borderRadius: b.round ? "9999px" : "2px",
              "--dx": `${b.dx}px`,
              "--rot": `${b.rot}deg`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

/** Festive savings card shown the moment a coupon is applied. */
export function DealCelebration({
  code,
  couponSavedMinor,
  productSavedMinor,
}: {
  code: string;
  couponSavedMinor: number;
  productSavedMinor: number;
}) {
  const { lang } = useLanguage();
  const t = suvarnaDict(lang);
  const totalSavedMinor = couponSavedMinor + productSavedMinor;

  return (
    <div className="sv-pop relative mt-3 overflow-visible rounded-2xl border border-saffron-400/60 bg-gradient-to-br from-[#fff8e8] via-saffron-300/25 to-emerald-50 p-4 shadow-[0_16px_36px_-20px_rgba(169,122,34,0.65)]">
      <SavingsStyles />
      <ConfettiBurst burstKey={`${code}-${couponSavedMinor}`} />
      <div className="relative flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-forest-950 text-saffron-300 shadow-md">
          <PartyPopper className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[17px] font-semibold leading-snug text-forest-950">{t.deal.title}</p>
          <p className="mt-0.5 text-[12.5px] font-bold text-emerald-800">
            {t.deal.couponLine
              .replace("{code}", code)
              .replace("{amount}", formatMinor(couponSavedMinor, "INR"))}
          </p>
          {productSavedMinor > 0 && (
            <p className="mt-1 text-[12px] leading-relaxed text-forest-800/80">
              {t.deal.totalLine
                .replace("{total}", formatMinor(totalSavedMinor, "INR"))
                .replace("{product}", formatMinor(productSavedMinor, "INR"))
                .replace("{coupon}", formatMinor(couponSavedMinor, "INR"))}
            </p>
          )}
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1 text-[12px] font-bold text-white shadow-sm">
            <BadgePercent className="h-3.5 w-3.5" aria-hidden="true" />
            {t.deal.totalSavedLabel}: {formatMinor(totalSavedMinor, "INR")}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Referral block. Full card for the summary column; compact for the order-done step. */
export function ReferFriendsCard({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { lang } = useLanguage();
  const t = suvarnaDict(lang);
  const [copied, setCopied] = useState(false);
  const canNativeShare = useSyncExternalStore(
    noSubscription,
    () => typeof navigator.share === "function",
    () => false
  );

  // The same address on server and browser, so the link never changes after loading.
  const shareUrl = `${SITE.siteUrl}/suvarnaprashan`;
  const shareText = `${t.refer.shareText} ${shareUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = shareText;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        /* clipboard unavailable */
      }
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const nativeShare = async () => {
    try {
      await navigator.share({
        title: "Suvarnaprashan — Prakriti Ayurveda Clinic, Indore",
        text: t.refer.shareText,
        url: shareUrl,
      });
    } catch {
      /* user cancelled */
    }
  };

  if (compact) {
    return (
      <div className="sv-pop rounded-2xl border border-saffron-400/50 bg-gradient-to-r from-saffron-500/15 to-emerald-50 p-4 text-center">
        <SavingsStyles />
        <p className="flex items-center justify-center gap-2 text-[14px] font-bold text-forest-950">
          <Gift className="h-4 w-4 text-saffron-700" aria-hidden="true" />
          {t.refer.title}
        </p>
        <p className="mx-auto mt-1 max-w-sm text-[12px] leading-relaxed text-forest-800/75">{t.refer.body}</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-[12.5px] font-bold text-white transition hover:brightness-95"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            {t.refer.whatsapp}
          </a>
          <button
            type="button"
            onClick={() => void copyLink()}
            className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/20 bg-white px-4 py-2 text-[12.5px] font-bold text-forest-900 transition hover:bg-cream-100"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
            {copied ? t.refer.copied : t.refer.copy}
          </button>
          {canNativeShare && (
            <button
              type="button"
              onClick={() => void nativeShare()}
              className="inline-flex items-center gap-1.5 rounded-full border border-forest-900/20 bg-white px-4 py-2 text-[12.5px] font-bold text-forest-900 transition hover:bg-cream-100"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {t.refer.more}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative mt-4 overflow-hidden rounded-3xl border border-saffron-400/25 bg-gradient-to-br from-forest-950 via-forest-900 to-[#0a2017] p-5 text-cream-50 shadow-[0_22px_50px_-28px_rgba(11,36,26,0.85)]",
        className
      )}
    >
      <SavingsStyles />
      <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-saffron-500/15 blur-2xl" />
      <div>
        <div className="relative flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-saffron-500/20 text-saffron-300 ring-1 ring-saffron-400/30">
            <Gift className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="font-display text-[18px] leading-snug">{t.refer.title}</p>
        </div>
        <p className="relative mt-2.5 text-[12.5px] leading-relaxed text-cream-100/80">{t.refer.body}</p>
      </div>
      <div className="relative mt-4 space-y-2">
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-[13.5px] font-bold text-white shadow-lg shadow-green-950/30 transition hover:brightness-95 active:scale-[0.99]"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          {t.refer.whatsapp}
        </a>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void copyLink()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-saffron-300/30 bg-white/5 px-3 py-2.5 text-[12.5px] font-bold text-saffron-300 transition hover:bg-white/10"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
            {copied ? t.refer.copied : t.refer.copy}
          </button>
          {canNativeShare && (
            <button
              type="button"
              onClick={() => void nativeShare()}
              aria-label={t.refer.more}
              className="grid h-10 w-11 shrink-0 place-items-center rounded-full border border-saffron-300/30 bg-white/5 text-saffron-300 transition hover:bg-white/10"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
