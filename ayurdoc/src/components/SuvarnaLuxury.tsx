"use client";

/* Gold-luxury treatment for the Customized Suvarnaprashan option.
   - LuxeStyles:   all CSS for the gold theme (self-contained, no globals.css change)
   - GoldBurst:    one-time gold reveal when a parent picks Customized
   - GoldMotes:    slow rising gold dust inside the summary box
   - CompareCard:  what Customized adds over Regular, with a one-tap upgrade
   Every motion is switched off for visitors who prefer reduced motion.
   Wording lives in src/i18n/suvarna.ts under `luxe`. */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check, Crown, Info, Minus, ShieldCheck, Sparkles, Truck, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useLanguage } from "@/i18n/LanguageContext";
import { suvarnaDict } from "@/i18n/suvarna";
import { formatMinor } from "@/content/vopd";
import type { ProductVariant, ProductVariantId } from "@/content/suvarna";

const GOLD_EDGE = "linear-gradient(90deg,#7a5618 0%,#f8e5a9 18%,#b9841f 36%,#fff3c6 55%,#c8922b 74%,#7a5618 100%)";

const LUXE_CSS = `
.sv-lux-card{border:2px solid transparent;color:#fdf6e3;
  background:linear-gradient(150deg,#241b08 0%,#0e0b05 55%,#2a1f0a 100%) padding-box,${GOLD_EDGE} border-box;
  background-size:100% 100%,200% 100%}
.sv-lux-card:hover{box-shadow:0 14px 34px -16px rgba(169,122,34,.75)}
.sv-lux-card[data-on="true"]{animation:sv-edge 4.5s linear infinite,sv-glow 3s ease-in-out infinite}
.sv-lux-frame{border:2px solid transparent!important;
  background:linear-gradient(#fffdf8,#fffdf8) padding-box,${GOLD_EDGE} border-box!important;
  background-size:100% 100%,200% 100%!important;animation:sv-edge 5s linear infinite,sv-glow 3.4s ease-in-out infinite}
.sv-lux-head{background:radial-gradient(120% 80% at 100% 0%,rgba(248,229,169,.24),transparent 55%),
  linear-gradient(150deg,#241b08 0%,#0d0a04 55%,#2a1f0a 100%)}
.sv-foil{background:linear-gradient(90deg,#d9a648 0%,#fff3c6 22%,#d9a648 44%,#fbe6a8 62%,#c8922b 80%,#d9a648 100%);
  background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:sv-edge 5s linear infinite}
.sv-gold-fill{background:linear-gradient(90deg,#d9a648 0%,#fbeab2 25%,#d4a040 50%,#f6dc92 75%,#d9a648 100%);
  background-size:200% 100%;color:#1d1608;animation:sv-edge 4s linear infinite}
.sv-gold-fill:hover{filter:brightness(1.06)}
.sv-sheen{position:relative;overflow:hidden;isolation:isolate}
.sv-sheen::after,.sv-sheen-layer::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(110deg,transparent 38%,rgba(255,244,205,.28) 50%,transparent 62%);
  transform:translateX(-120%);animation:sv-sheen 4.8s ease-in-out infinite}
.sv-sheen-layer{position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none;isolation:isolate}
.sv-motes{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.sv-motes i{position:absolute;bottom:-8px;border-radius:50%;background:#f8e5a9;opacity:0;
  box-shadow:0 0 8px 2px rgba(248,229,169,.55);animation:sv-rise linear infinite}
.sv-burst{position:fixed;inset:0;z-index:60;overflow:hidden;pointer-events:none}
.sv-burst b{position:absolute;inset:0;animation:sv-flash 1.5s ease-out both;
  background:radial-gradient(circle at var(--x) var(--y),rgba(255,226,140,.55),rgba(200,146,43,.22) 22%,transparent 55%)}
.sv-burst s{position:absolute;top:-20%;bottom:-20%;width:34vw;transform:translateX(-60vw) skewX(-18deg);
  background:linear-gradient(90deg,transparent,rgba(255,240,190,.42),transparent);animation:sv-sweep 1.5s cubic-bezier(.3,.6,.3,1) .1s both}
.sv-burst i{position:absolute;opacity:0;filter:drop-shadow(0 0 4px rgba(232,184,77,.9));animation:sv-spark 2.2s cubic-bezier(.16,.7,.35,1) both}
.sv-star{clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
@keyframes sv-edge{to{background-position:0 0,200% 0}}
@keyframes sv-glow{0%,100%{box-shadow:0 0 0 0 rgba(217,166,72,.0),0 18px 40px -22px rgba(169,122,34,.7)}
  50%{box-shadow:0 0 26px 2px rgba(232,184,77,.45),0 18px 44px -20px rgba(169,122,34,.85)}}
@keyframes sv-sheen{0%,55%{transform:translateX(-120%)}85%,100%{transform:translateX(120%)}}
@keyframes sv-rise{0%{opacity:0;transform:translateY(0)}15%{opacity:.9}100%{opacity:0;transform:translateY(-240px) translateX(14px)}}
@keyframes sv-flash{0%{opacity:0}18%{opacity:1}100%{opacity:0}}
@keyframes sv-sweep{to{transform:translateX(135vw) skewX(-18deg)}}
@keyframes sv-spark{0%{opacity:0;transform:translate(0,0) scale(.2) rotate(0)}12%{opacity:1}
  55%{opacity:1;transform:translate(var(--dx),var(--dy)) scale(1) rotate(140deg)}
  100%{opacity:0;transform:translate(var(--dx),calc(var(--dy) + 190px)) scale(.55) rotate(260deg)}}
/* Gold text and gold fills use a single background layer */
.sv-foil,.sv-gold-fill{animation-name:sv-slide}
@keyframes sv-slide{to{background-position:200% 0}}
@media (prefers-reduced-motion:reduce){
  .sv-lux-card[data-on="true"],.sv-lux-frame,.sv-foil,.sv-gold-fill{animation:none}
  .sv-sheen::after,.sv-sheen-layer::after,.sv-motes,.sv-burst{display:none}
}`;

export function LuxeStyles() {
  return <style>{LUXE_CSS}</style>;
}

/** Repeatable pseudo-random numbers, so a re-render never reshuffles particles. */
function seeded(seed: number) {
  let h = (seed + 11) >>> 0;
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

const GOLDS = ["#f8e5a9", "#e8b84d", "#c8922b", "#fff3c6", "#d9a648"];

export type Burst = { id: number; x: number; y: number };

export function GoldBurst({ burst }: { burst: Burst | null }) {
  // Remember which reveal has finished playing (by object, not number).
  const [finished, setFinished] = useState<Burst | null>(null);
  const live = burst !== finished ? burst : null;

  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setFinished(burst), 2700);
    return () => window.clearTimeout(timer);
  }, [burst]);

  const sparks = useMemo(() => {
    if (!live) return [];
    const rnd = seeded(live.id);
    return Array.from({ length: 72 }, (_, i) => {
      const angle = rnd() * Math.PI * 2;
      const reach = 70 + rnd() * 300;
      return {
        size: 5 + rnd() * 11,
        dx: Math.cos(angle) * reach,
        dy: Math.sin(angle) * reach * 0.8 - 50,
        delay: rnd() * 0.28,
        color: GOLDS[i % GOLDS.length],
        star: i % 3 !== 0,
      };
    });
  }, [live]);

  if (!live) return null;
  return (
    <div key={live.id} className="sv-burst" aria-hidden="true" data-gold-burst style={{ "--x": `${live.x}px`, "--y": `${live.y}px` } as CSSProperties}>
      <b />
      <s />
      {sparks.map((p, i) => (
        <i
          key={i}
          className={p.star ? "sv-star" : "rounded-full"}
          style={
            {
              left: live.x,
              top: live.y,
              width: p.size,
              height: p.size,
              background: p.color,
              animationDelay: `${p.delay}s`,
              "--dx": `${p.dx}px`,
              "--dy": `${p.dy}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function GoldMotes() {
  const motes = useMemo(() => {
    const rnd = seeded(5);
    return Array.from({ length: 16 }, () => ({
      left: rnd() * 100,
      size: 2 + rnd() * 2.5,
      duration: 4 + rnd() * 4,
      delay: rnd() * 5,
    }));
  }, []);
  return (
    <span className="sv-motes" aria-hidden="true">
      {motes.map((m, i) => (
        <i key={i} style={{ left: `${m.left}%`, width: m.size, height: m.size, animationDuration: `${m.duration}s`, animationDelay: `${m.delay}s` }} />
      ))}
    </span>
  );
}

/** What Customized adds, using only what the two product descriptions already say. */
export function CompareCard({
  variant,
  extraPerBottleMinor,
  onUpgrade,
}: {
  variant: ProductVariantId;
  extraPerBottleMinor: number;
  onUpgrade: (origin: { x: number; y: number }) => void;
}) {
  const { lang } = useLanguage();
  const t = suvarnaDict(lang);
  const chosen = variant === "customized";
  const rows = [
    ...t.luxe.onlyCustom.map((label) => ({ label, regular: false })),
    ...t.luxe.both.map((label) => ({ label, regular: true })),
  ];
  const yes = (gold: boolean) => (
    <>
      <Check className={gold ? "mx-auto h-4 w-4 text-saffron-700" : "mx-auto h-4 w-4 text-forest-700/60"} strokeWidth={3} aria-hidden="true" />
      <span className="sr-only">{t.luxe.included}</span>
    </>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-saffron-500/50 bg-white">
      <p className="sv-lux-head sv-sheen flex items-center gap-2 px-4 py-3 font-display text-[16px] text-[#fdf0c8]">
        <Crown className="h-4 w-4 shrink-0 text-saffron-300" aria-hidden="true" />
        {t.luxe.compareTitle}
      </p>
      <table className="w-full text-[12.5px] text-forest-900">
        <thead>
          <tr className="text-[10.5px] uppercase tracking-[0.08em]">
            <th scope="col" className="px-4 py-2.5 text-left font-semibold">
              <span className="sr-only">{t.luxe.compareTitle}</span>
            </th>
            <th
              scope="col"
              className={cn(
                "w-[26%] px-2 py-2.5 text-center transition-colors",
                chosen
                  ? "bg-saffron-500/20 font-extrabold text-saffron-900 border-x-2 border-saffron-400"
                  : "bg-saffron-500/5 font-semibold text-saffron-700/80"
              )}
            >
              {chosen && (
                <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-saffron-400 px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-forest-950 shadow-xs">
                  ✓ {t.form.yourSelectionCol}
                </span>
              )}
              <span className="block">{t.luxe.colCustom}</span>
            </th>
            <th
              scope="col"
              className={cn(
                "w-[22%] px-2 py-2.5 text-center transition-colors",
                !chosen
                  ? "bg-forest-950/10 font-extrabold text-forest-950 border-x-2 border-forest-900"
                  : "font-semibold text-forest-700/70"
              )}
            >
              {!chosen && (
                <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-forest-950 px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-cream-50 shadow-xs">
                  ✓ {t.form.yourSelectionCol}
                </span>
              )}
              <span className="block">{t.variants.regular}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-forest-900/10">
              <th scope="row" className="px-4 py-2 text-left font-medium leading-snug">{row.label}</th>
              <td className={cn("px-2 py-2 text-center transition-colors", chosen ? "bg-saffron-500/15 border-x-2 border-saffron-400 font-semibold" : "bg-saffron-500/5")}>
                {yes(true)}
              </td>
              <td className={cn("px-2 py-2 text-center transition-colors", !chosen ? "bg-forest-950/5 border-x-2 border-forest-900 font-semibold" : "")}>
                {row.regular ? (
                  yes(false)
                ) : (
                  <>
                    <Minus className="mx-auto h-4 w-4 text-forest-900/25" aria-hidden="true" />
                    <span className="sr-only">{t.luxe.notIncluded}</span>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {chosen ? (
        <div className="sv-lux-head flex items-start gap-2.5 px-4 py-3 text-cream-50">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-saffron-300" aria-hidden="true" />
          <p className="text-[12.5px] leading-relaxed">
            <strong className="block text-[13.5px] text-[#fbe6a8]">{t.luxe.chosenTitle}</strong>
            {t.luxe.chosenLine}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 border-t border-saffron-500/40 bg-saffron-500/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] leading-snug text-forest-900">
            <strong className="block text-[13.5px]">{t.luxe.upgradeLead}</strong>
            {t.luxe.upgradeLine.replace("{amount}", formatMinor(extraPerBottleMinor, "INR"))}
          </p>
          <button
            type="button"
            onClick={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              onUpgrade({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
            }}
            className="sv-gold-fill inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-[13px] font-bold shadow-md"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {t.luxe.upgradeCta}
          </button>
        </div>
      )}
    </div>
  );
}

/** Course description, quality points and vaccination caution — shown inside a
 *  hover modal (desktop) or tap modal (mobile/keyboard) on each Type card so the
 *  form can span the full page width. */
export function TypeDetailsModal({
  variant,
  open,
  onOpenHover,
  onCloseHover,
  onTogglePin,
  onClose,
}: {
  variant: ProductVariant;
  open: boolean;
  onOpenHover: () => void;
  onCloseHover: () => void;
  onTogglePin: () => void;
  onClose: () => void;
}) {
  const { lang } = useLanguage();
  const t = suvarnaDict(lang);
  const rootRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<{ openUp: boolean; maxH: number }>({ openUp: false, maxH: 520 });
  const isCustom = variant.id === "customized";

  const measurePlacement = () => {
    const box = rootRef.current?.getBoundingClientRect();
    if (!box) return;
    const headerEl = document.querySelector("header");
    const headerBottom = headerEl ? Math.ceil(headerEl.getBoundingClientRect().height) : 84;
    const spaceBelow = window.innerHeight - box.bottom - 16;
    const spaceAbove = box.top - headerBottom - 16;
    const openUp = spaceBelow < 460 && spaceAbove > spaceBelow;
    const maxH = Math.max(260, Math.min(540, openUp ? spaceAbove : spaceBelow));
    setPlacement({ openUp, maxH });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onOutside = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
    };
  }, [open, onClose]);

  const cardBody = (
    <div className={cn("overflow-hidden rounded-3xl border bg-white shadow-[0_28px_60px_-20px_rgba(5,20,16,0.45)]", isCustom ? "border-saffron-500/60" : "border-forest-900/15")}>
      <div className={cn("relative px-5 py-4 text-cream-50", isCustom ? "sv-lux-head" : "bg-gradient-to-br from-forest-900 to-forest-950")}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-saffron-300">{t.aside.tag}</p>
            <h3 className={cn("mt-1 font-display text-[20px] leading-snug", isCustom && "sv-foil")}>
              {isCustom ? t.variants.customized : t.variants.regular}
            </h3>
            {variant.tagline && <p className="mt-1 text-[12.5px] leading-snug text-cream-100/80">{variant.tagline}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.luxe.detailsClose}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-cream-100 transition hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-white/10 pt-2.5 text-[12px]">
          <span className="text-cream-100/75">{t.aside.perCourse}</span>
          <span className="flex items-baseline gap-2">
            <span className="font-display text-[18px] text-saffron-300">{formatMinor(variant.priceMinor, "INR")}</span>
            {variant.strikeMinor && variant.strikeMinor > variant.priceMinor && (
              <span className="text-[12px] text-cream-100/50 line-through">{formatMinor(variant.strikeMinor, "INR")}</span>
            )}
          </span>
        </div>
      </div>

      <div className="space-y-3 px-5 py-4 text-[13px] leading-relaxed text-forest-900/85">
        <p>{variant.description}</p>
        <p className="rounded-xl border border-forest-900/10 bg-cream-50 px-3 py-2 text-[12px] font-medium text-forest-900">
          <span className="font-semibold text-forest-700">{t.form.pack}:</span> {variant.packLabel}
        </p>
        <ul className="space-y-1.5">
          {t.aside.points.map((point) => (
            <li key={point} className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <p className="rounded-xl bg-cream-100 p-3 text-[12px] leading-relaxed text-forest-800/85">{t.aside.caution}</p>
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className="relative inline-block shrink-0"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") {
          measurePlacement();
          onOpenHover();
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") onCloseHover();
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={(e) => {
          e.stopPropagation();
          measurePlacement();
          onTogglePin();
        }}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold transition",
          isCustom
            ? "bg-white/10 text-[#fbe6a8] ring-1 ring-saffron-300/40 hover:bg-white/20"
            : "bg-cream-100 text-forest-800 ring-1 ring-forest-900/15 hover:bg-cream-200"
        )}
      >
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.luxe.detailsTrigger}</span>
      </button>

      {open && (
        <>
          {/* Desktop hover/click modal anchored smoothly inside the wide form */}
          <div
            role="dialog"
            aria-label={isCustom ? t.variants.customized : t.variants.regular}
            style={{ maxHeight: `${placement.maxH}px` }}
            className={cn(
              "hidden sm:block absolute right-0 z-50 w-[min(470px,calc(100vw-3rem))] overflow-y-auto rounded-3xl shadow-[0_28px_60px_-20px_rgba(5,20,16,0.45)]",
              placement.openUp ? "bottom-full mb-2" : "top-full mt-2"
            )}
          >
            {cardBody}
          </div>

          {/* Mobile centered modal so narrow screens never clip */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isCustom ? t.variants.customized : t.variants.regular}
            className="sm:hidden fixed inset-0 z-50 flex items-center justify-center bg-forest-950/60 p-4 backdrop-blur-[2px]"
            onClick={onClose}
          >
            <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl" onClick={(e) => e.stopPropagation()}>
              {cardBody}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Golden drop / Swarna Bindu celebration shown on the final step */
export function GoldDropCelebration() {
  const { lang } = useLanguage();
  const t = suvarnaDict(lang);

  return (
    <div className="relative mx-auto my-5 max-w-lg overflow-hidden rounded-3xl border border-saffron-400/50 bg-gradient-to-b from-[#221808] via-[#120e06] to-[#0a0803] p-6 text-center text-cream-50 shadow-[0_24px_60px_-20px_rgba(200,146,43,0.45)]">
      {/* Radiant golden aura */}
      <div className="pointer-events-none absolute -top-16 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-saffron-400/20 blur-3xl" aria-hidden />

      {/* Animated Gold Drop / Swarna Bindu */}
      <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
        <span className="absolute h-20 w-20 animate-ping rounded-full border border-saffron-400/30 opacity-40 duration-1000" aria-hidden />
        <span className="absolute h-24 w-24 animate-pulse rounded-full bg-saffron-500/10 blur-md" aria-hidden />

        <svg viewBox="0 0 64 64" className="relative h-16 w-16 drop-shadow-[0_4px_16px_rgba(232,184,77,0.8)]" aria-hidden="true">
          <defs>
            <radialGradient id="swarnaDropGrad" cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#FFF9E0" />
              <stop offset="35%" stopColor="#F8E5A9" />
              <stop offset="70%" stopColor="#D9A648" />
              <stop offset="100%" stopColor="#8A5A12" />
            </radialGradient>
          </defs>
          <path
            d="M32 6 C32 6 15 26 15 42 C15 51.5 22.5 58 32 58 C41.5 58 49 51.5 49 42 C49 26 32 6 32 6 Z"
            fill="url(#swarnaDropGrad)"
          />
          <ellipse cx="26" cy="38" rx="3.5" ry="6" transform="rotate(-25 26 38)" fill="#FFFFFF" opacity="0.6" />
          <circle cx="25" cy="26" r="2" fill="#FFFFFF" opacity="0.75" />
        </svg>

        <Sparkles className="absolute -top-1 -right-1 h-5 w-5 animate-pulse text-saffron-300" aria-hidden />
        <Sparkles className="absolute bottom-1 -left-1 h-4 w-4 animate-pulse text-saffron-300" style={{ animationDelay: "600ms" }} aria-hidden />
      </div>

      <p className="mt-3 font-display text-[22px] font-light leading-snug text-[#fbe6a8]">
        {t.form.goldDropThanks}
      </p>

      <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-cream-100/90">
        {t.form.goldDropBlessing}
      </p>

      {/* 5-7 working days delivery timeline badge */}
      <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-saffron-400/40 bg-white/10 px-4 py-1.5 text-[12.5px] font-semibold text-saffron-200">
        <Truck className="h-4 w-4 text-saffron-300" aria-hidden />
        <span>{t.form.deliveryTimeline}</span>
      </div>
    </div>
  );
}

/** Client-side HTML5 Canvas generator that creates a high-res branded Order Receipt Image */
export async function downloadOrderReceiptCard(params: {
  reference: string;
  productName: string;
  variantName: string;
  quantity: number;
  totalFormatted: string;
  customerName: string;
  childName?: string;
  childAge?: string;
  addressLine1?: string;
  city?: string;
  state?: string;
  pincode?: string;
  statusText: string;
  dateStr: string;
}) {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = 1200;
  const h = 1520;
  canvas.width = w;
  canvas.height = h;

  // Background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, "#081E15");
  bgGrad.addColorStop(0.5, "#0B241A");
  bgGrad.addColorStop(1, "#05140E");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  function roundRect(c: CanvasRenderingContext2D, x: number, y: number, rw: number, rh: number, r: number) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + rw - r, y);
    c.quadraticCurveTo(x + rw, y, x + rw, y + r);
    c.lineTo(x + rw, y + rh - r);
    c.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
    c.lineTo(x + r, y + rh);
    c.quadraticCurveTo(x, y + rh, x, y + rh - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  // Outer gold borders
  ctx.save();
  ctx.strokeStyle = "#D9A648";
  ctx.lineWidth = 4;
  roundRect(ctx, 24, 24, w - 48, h - 48, 32);
  ctx.stroke();

  ctx.strokeStyle = "rgba(217, 166, 72, 0.4)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, 38, 38, w - 76, h - 76, 24);
  ctx.stroke();

  const drawCornerCircle = (cx: number, cy: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#E7C27D";
    ctx.fill();
  };
  drawCornerCircle(48, 48);
  drawCornerCircle(w - 48, 48);
  drawCornerCircle(48, h - 48);
  drawCornerCircle(w - 48, h - 48);
  ctx.restore();

  // Branding Header
  ctx.textAlign = "center";
  ctx.font = "bold 16px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#E7C27D";
  ctx.fillText("PRAKRITI AYURVEDA CLINIC · INDORE", w / 2, 95);

  ctx.font = "bold 40px 'Fraunces', Georgia, serif";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText("Dr. Priyanka Likhar", w / 2, 148);

  ctx.font = "600 20px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#D4A24C";
  ctx.fillText("MD (Pediatrics) · BAMS · Reg. No. 63934", w / 2, 185);

  ctx.font = "400 17px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#D1DCD6";
  ctx.fillText("Ayurvedic Child Health & Panchakarma Specialist", w / 2, 218);

  // Divider
  const divGrad = ctx.createLinearGradient(120, 0, w - 120, 0);
  divGrad.addColorStop(0, "rgba(217, 166, 72, 0)");
  divGrad.addColorStop(0.5, "rgba(217, 166, 72, 0.75)");
  divGrad.addColorStop(1, "rgba(217, 166, 72, 0)");
  ctx.strokeStyle = divGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(100, 252);
  ctx.lineTo(w - 100, 252);
  ctx.stroke();

  // Certificate Pill
  ctx.save();
  ctx.fillStyle = "#C8922B";
  roundRect(ctx, w / 2 - 190, 280, 380, 42, 21);
  ctx.fill();
  ctx.font = "bold 15px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#0B241A";
  ctx.fillText("✨ SUVARNAPRASHAN SANSKAR ✨", w / 2, 306);
  ctx.restore();

  ctx.font = "bold 28px 'Fraunces', Georgia, serif";
  ctx.fillStyle = "#FBE6A8";
  ctx.fillText("Official Order Receipt & Dose Note", w / 2, 360);

  // Inner Details Box
  const cardX = 90;
  const cardY = 395;
  const cardW = w - 180;
  const cardH = 820;

  ctx.save();
  ctx.fillStyle = "#123527";
  roundRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.strokeStyle = "rgba(217, 166, 72, 0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#1A4634";
  roundRect(ctx, cardX, cardY, cardW, 100, 24);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.font = "600 14px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#E7C27D";
  ctx.fillText("ORDER REFERENCE", cardX + 36, cardY + 42);

  ctx.font = "bold 36px monospace, sans-serif";
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(params.reference, cardX + 36, cardY + 80);

  ctx.textAlign = "right";
  ctx.font = "600 14px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#A7F3D0";
  ctx.fillText("STATUS: " + params.statusText.toUpperCase(), cardX + cardW - 36, cardY + 42);

  ctx.font = "500 16px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#D1DCD6";
  ctx.fillText(params.dateStr, cardX + cardW - 36, cardY + 78);

  let rowY = cardY + 150;
  const drawRow = (label: string, value: string, isGold = false, isLarge = false) => {
    ctx.textAlign = "left";
    ctx.font = "600 17px Inter, system-ui, sans-serif";
    ctx.fillStyle = "#A3BCB2";
    ctx.fillText(label, cardX + 36, rowY);

    ctx.textAlign = "right";
    ctx.font = isLarge ? "bold 26px 'Fraunces', serif" : "bold 19px Inter, system-ui, sans-serif";
    ctx.fillStyle = isGold ? "#FBE6A8" : "#FFFFFF";

    let val = value;
    if (ctx.measureText(val).width > 560) {
      while (ctx.measureText(val + "…").width > 560 && val.length > 10) {
        val = val.slice(0, -1);
      }
      val += "…";
    }
    ctx.fillText(val, cardX + cardW - 36, rowY);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + 36, rowY + 22);
    ctx.lineTo(cardX + cardW - 36, rowY + 22);
    ctx.stroke();

    rowY += 68;
  };

  drawRow("Course Type", params.variantName, true);
  drawRow("Product Course", params.productName);
  drawRow("Quantity", `${params.quantity} Bottle${params.quantity > 1 ? "s" : ""}`);
  if (params.childName) {
    drawRow("Child Name & Age", `${params.childName}${params.childAge ? ` · ${params.childAge}` : ""}`, true);
  }
  drawRow("Customer Name", params.customerName);
  const addr = [params.addressLine1, params.city, `${params.state || ""} ${params.pincode ? `— ${params.pincode}` : ""}`].filter(Boolean).join(", ");
  drawRow("Delivery Address", addr);
  drawRow("Total Amount Paid", params.totalFormatted, true, true);

  // Delivery banner inside card
  ctx.fillStyle = "#1A4634";
  roundRect(ctx, cardX + 24, rowY + 10, cardW - 48, 64, 16);
  ctx.fill();
  ctx.strokeStyle = "#D9A648";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = "bold 17px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#A7F3D0";
  ctx.fillText("📦 Expected Delivery: 5–7 Working Days Across India", w / 2, rowY + 48);

  ctx.restore();

  // Footer
  ctx.textAlign = "center";
  ctx.font = "italic 20px 'Fraunces', Georgia, serif";
  ctx.fillStyle = "#FBE6A8";
  ctx.fillText("🌿 “आयुष्यं वर्चस्यं मेध्यं च... May your child flourish with health, intellect & radiance.”", w / 2, 1280);

  ctx.font = "500 16px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#D1DCD6";
  ctx.fillText("Clinic WhatsApp: +91 98607 75010 · Email: drpriyankalikhar@gmail.com", w / 2, 1324);

  ctx.font = "400 14px Inter, system-ui, sans-serif";
  ctx.fillStyle = "#8FA89D";
  ctx.fillText("Prakriti Ayurveda Clinic · Vijay Nagar, Indore (M.P.) · Labelled & Quality-Verified Drops", w / 2, 1358);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Suvarnaprashan-Order-${params.reference}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, "image/png");
}
