"use client";

/* Gold-luxury treatment for the Customized Suvarnaprashan option.
   - LuxeStyles:   all CSS for the gold theme (self-contained, no globals.css change)
   - GoldBurst:    one-time gold reveal when a parent picks Customized
   - GoldMotes:    slow rising gold dust inside the summary box
   - CompareCard:  what Customized adds over Regular, with a one-tap upgrade
   Every motion is switched off for visitors who prefer reduced motion.
   Wording lives in src/i18n/suvarna.ts under `luxe`. */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check, Crown, Info, Minus, PartyPopper, ShieldCheck, Sparkles, TrendingDown, Truck, X } from "lucide-react";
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
      <Check className={gold ? "mx-auto h-3.5 w-3.5 text-saffron-700" : "mx-auto h-3.5 w-3.5 text-forest-700/60"} strokeWidth={3} aria-hidden="true" />
      <span className="sr-only">{t.luxe.included}</span>
    </>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-saffron-500/50 bg-white">
      <p className="sv-lux-head sv-sheen flex items-center gap-2 px-4 py-3 font-display text-[16px] text-[#fdf0c8]">
        <Crown className="h-4 w-4 shrink-0 text-saffron-300" aria-hidden="true" />
        {t.luxe.compareTitle}
      </p>
      <table className="w-full text-[10.5px] leading-none text-forest-900 sm:text-[12px]">
        <thead>
          <tr className="text-[10.5px] uppercase tracking-[0.08em]">
            <th scope="col" className="px-2 py-1.5 text-left font-semibold sm:px-4">
              <span className="sr-only">{t.luxe.compareTitle}</span>
            </th>
            <th
              scope="col"
              className={cn(
                "w-[20%] px-1 py-1.5 text-center transition-colors",
                chosen
                  ? "bg-saffron-500/20 font-extrabold text-saffron-900 border-x-2 border-saffron-400"
                  : "bg-saffron-500/5 font-semibold text-saffron-700/80"
              )}
            >
              {chosen && (
                <span className="mb-0.5 inline-flex items-center gap-0.5 rounded-full bg-saffron-400 px-1.5 py-0 text-[8.5px] font-extrabold uppercase tracking-wide text-forest-950 shadow-xs">
                  ✓ {t.form.yourSelectionCol}
                </span>
              )}
              <span className="block">{t.luxe.colCustom}</span>
            </th>
            <th
              scope="col"
              className={cn(
                "w-[20%] px-1 py-1.5 text-center transition-colors",
                !chosen
                  ? "bg-forest-950/10 font-extrabold text-forest-950 border-x-2 border-forest-900"
                  : "font-semibold text-forest-700/70"
              )}
            >
              {!chosen && (
                <span className="mb-0.5 inline-flex items-center gap-0.5 rounded-full bg-forest-950 px-1.5 py-0 text-[8.5px] font-extrabold uppercase tracking-wide text-cream-50 shadow-xs">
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
              <th scope="row" className="px-2 py-1 text-left font-medium leading-tight sm:px-4">{row.label}</th>
              <td className={cn("px-1 py-1 text-center transition-colors", chosen ? "bg-saffron-500/15 border-x-2 border-saffron-400 font-semibold" : "bg-saffron-500/5")}>
                {yes(true)}
              </td>
              <td className={cn("px-1 py-1 text-center transition-colors", !chosen ? "bg-forest-950/5 border-x-2 border-forest-900 font-semibold" : "")}>
                {row.regular ? (
                  yes(false)
                ) : (
                  <>
                    <Minus className="mx-auto h-3.5 w-3.5 text-forest-900/25" aria-hidden="true" />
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
  quantity = 1,
  open,
  onOpenHover,
  onCloseHover,
  onTogglePin,
  onClose,
}: {
  variant: ProductVariant;
  quantity?: number;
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
  const modalSaved = variant.strikeMinor && variant.strikeMinor > variant.priceMinor
    ? (variant.strikeMinor - variant.priceMinor) * quantity
    : 0;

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
            {modalSaved > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white">
                <TrendingDown className="h-3 w-3 text-saffron-300" aria-hidden="true" />
                {(quantity > 1 ? t.variants.saveTotal : t.variants.save).replace("{amount}", formatMinor(modalSaved, "INR"))}
              </span>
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

const PARTY_CSS = `
.sv-party{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.sv-party b{position:absolute;bottom:-8px;border-radius:9999px;background:#f8e5a9;box-shadow:0 0 8px 2px rgba(248,229,169,.55);opacity:0;animation:sv-party-rise linear infinite}
.sv-party s{position:absolute;top:-24px;border-radius:2px;opacity:0;animation:sv-party-fall linear infinite}
.sv-party u{position:absolute;background:linear-gradient(90deg,#fff3c6,#e8b84d);opacity:0;animation:sv-party-twinkle ease-in-out infinite;
  clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
.sv-party-pop{animation:sv-party-pop .7s cubic-bezier(.2,1.4,.4,1) both}
.sv-party-ring{animation:sv-party-ring 2.4s ease-out infinite}
@keyframes sv-party-rise{0%{opacity:0;transform:translateY(0)}18%{opacity:.9}100%{opacity:0;transform:translateY(-260px) translateX(12px)}}
@keyframes sv-party-fall{0%{opacity:0;transform:translate3d(0,-10px,0) rotate(0)}10%{opacity:1}
  100%{opacity:0;transform:translate3d(var(--dx),300px,0) rotate(var(--rot))}}
@keyframes sv-party-twinkle{0%,100%{opacity:0;transform:scale(.45) rotate(0)}50%{opacity:.95;transform:scale(1) rotate(25deg)}}
@keyframes sv-party-pop{from{opacity:0;transform:scale(.86) rotate(-6deg)}to{opacity:1;transform:none}}
@keyframes sv-party-ring{0%{opacity:.55;transform:scale(.8)}100%{opacity:0;transform:scale(1.9)}}
@media (prefers-reduced-motion:reduce){.sv-party{display:none}.sv-party-pop,.sv-party-ring{animation:none}}`;

/** Gold dust and party props shown on the final step, once the order is in. */
export function GoldPartyCelebration({ firstName }: { firstName?: string }) {
  const { lang } = useLanguage();
  const t = suvarnaDict(lang);

  const bits = useMemo(() => {
    const rnd = seeded(21);
    const golds = ["#f8e5a9", "#e8b84d", "#c8922b", "#fff3c6", "#d9a648"];
    return {
      dust: Array.from({ length: 18 }, (_, i) => ({
        left: 2 + rnd() * 96, size: 2 + rnd() * 3, dur: 5 + rnd() * 5, delay: rnd() * 6, color: golds[i % golds.length],
      })),
      foil: Array.from({ length: 22 }, (_, i) => ({
        left: rnd() * 100, w: 5 + rnd() * 6, h: 9 + rnd() * 30, dur: 4.5 + rnd() * 5, delay: rnd() * 7,
        dx: Math.round((rnd() - 0.5) * 120), rot: Math.round((rnd() - 0.5) * 900), color: golds[i % golds.length],
        round: i % 5 === 0,
      })),
      stars: Array.from({ length: 7 }, () => ({
        left: 6 + rnd() * 88, top: 8 + rnd() * 72, size: 8 + rnd() * 10, dur: 2 + rnd() * 2.4, delay: rnd() * 3,
      })),
    };
  }, []);

  return (
    <div className="sv-party-pop relative mx-auto my-5 max-w-lg overflow-hidden rounded-3xl border border-saffron-400/60 bg-gradient-to-b from-[#241a08] via-[#120d06] to-[#080602] p-6 text-center text-cream-50 shadow-[0_24px_60px_-20px_rgba(200,146,43,0.5)]">
      <style>{PARTY_CSS}</style>
      <div className="pointer-events-none absolute -top-20 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-saffron-400/25 blur-3xl" aria-hidden="true" />

      {/* Gold dust rising, foil confetti falling, twinkling stars */}
      <div className="sv-party" aria-hidden="true">
        {bits.dust.map((d, i) => (
          <b key={`d${i}`} style={{ left: `${d.left}%`, width: d.size, height: d.size, background: d.color, animationDuration: `${d.dur}s`, animationDelay: `${d.delay}s` }} />
        ))}
        {bits.foil.map((f, i) => (
          <s
            key={`f${i}`}
            style={{
              left: `${f.left}%`, width: f.w, height: f.round ? f.w : f.h, background: f.color,
              borderRadius: f.round ? "9999px" : 2, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`,
              ["--dx" as string]: `${f.dx}px`, ["--rot" as string]: `${f.rot}deg`,
            } as CSSProperties}
          />
        ))}
        {bits.stars.map((st, i) => (
          <u key={`s${i}`} style={{ left: `${st.left}%`, top: `${st.top}%`, width: st.size, height: st.size, animationDuration: `${st.dur}s`, animationDelay: `${st.delay}s` }} />
        ))}
      </div>

      {/* Party popper in a gold medallion with come-and-go rings */}
      <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
        <span className="sv-party-ring absolute inset-0 rounded-full border border-saffron-300/60" aria-hidden="true" />
        <span className="sv-party-ring absolute inset-0 rounded-full border border-saffron-300/40" style={{ animationDelay: "800ms" }} aria-hidden="true" />
        <span className="sv-gold-fill relative grid h-16 w-16 place-items-center rounded-full shadow-[0_8px_26px_-6px_rgba(232,184,77,0.9)]">
          <PartyPopper className="h-8 w-8 text-[#1d1608]" aria-hidden="true" />
        </span>
        <Sparkles className="absolute -right-1 top-0 h-5 w-5 animate-pulse text-saffron-300" aria-hidden="true" />
        <Sparkles className="absolute bottom-1 -left-1 h-4 w-4 animate-pulse text-saffron-300" style={{ animationDelay: "600ms" }} aria-hidden="true" />
      </div>

      <p className="relative mt-3 font-display text-[22px] font-light leading-snug text-[#fbe6a8]">
        {firstName ? t.form.goldDropThanks.replace("{name}", firstName) : t.form.goldDropThanksNoName}
      </p>

      <p className="relative mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-cream-100/90">
        {t.form.goldDropBlessing}
      </p>

      <div className="relative mt-4 inline-flex items-center gap-2 rounded-full border border-saffron-400/40 bg-white/10 px-4 py-1.5 text-[12.5px] font-semibold text-saffron-200">
        <Truck className="h-4 w-4 text-saffron-300" aria-hidden="true" />
        <span>{t.form.deliveryTimeline}</span>
      </div>
    </div>
  );
}
