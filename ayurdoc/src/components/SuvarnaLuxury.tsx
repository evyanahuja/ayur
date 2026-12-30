"use client";

/* Gold-luxury treatment for the Customized Suvarnaprashan option.
   - LuxeStyles:   all CSS for the gold theme (self-contained, no globals.css change)
   - GoldBurst:    one-time gold reveal when a parent picks Customized
   - GoldMotes:    slow rising gold dust inside the summary box
   - CompareCard:  what Customized adds over Regular, with a one-tap upgrade
   Every motion is switched off for visitors who prefer reduced motion.
   Wording lives in src/i18n/suvarna.ts under `luxe`. */

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Check, Crown, Minus, Sparkles } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { suvarnaDict } from "@/i18n/suvarna";
import { formatMinor } from "@/content/vopd";
import type { ProductVariantId } from "@/content/suvarna";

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
.sv-sheen::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(110deg,transparent 38%,rgba(255,244,205,.28) 50%,transparent 62%);
  transform:translateX(-120%);animation:sv-sheen 4.8s ease-in-out infinite}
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
  .sv-sheen::after,.sv-motes,.sv-burst{display:none}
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
            <th scope="col" className="px-4 py-2 text-left font-semibold">
              <span className="sr-only">{t.luxe.compareTitle}</span>
            </th>
            <th scope="col" className="w-[24%] bg-saffron-500/10 px-1 py-2 font-bold text-saffron-700">{t.luxe.colCustom}</th>
            <th scope="col" className="w-[20%] px-1 py-2 font-semibold text-forest-700/70">{t.variants.regular}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-forest-900/10">
              <th scope="row" className="px-4 py-2 text-left font-medium leading-snug">{row.label}</th>
              <td className="bg-saffron-500/10 px-1 py-2 text-center">{yes(true)}</td>
              <td className="px-1 py-2 text-center">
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
