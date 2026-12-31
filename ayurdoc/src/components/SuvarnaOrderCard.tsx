"use client";

/* The order summary image: preview, download, and sending it to the doctor.
   A wa.me link can only carry text, so the image travels one of two ways:
   - phones: the system share sheet (image + message; the parent picks WhatsApp and the chat)
   - computers: the image is copied, the doctor's chat opens, and the parent pastes it */

import { useEffect, useState, type MouseEvent } from "react";
import { Download, Loader2, MessageCircle } from "lucide-react";
import { SITE } from "@/content/site";
import { useLanguage } from "@/i18n/LanguageContext";
import { suvarnaDict } from "@/i18n/suvarna";

export type OrderCardData = {
  reference: string;
  productName: string;
  variantName: string;
  quantity: number;
  totalFormatted: string;
  mrpTotalFormatted?: string;
  productSavingsFormatted?: string;
  couponSavingsFormatted?: string;
  totalSavingsFormatted?: string;
  orderDateFormatted?: string;
  customerName: string;
  childName: string;
  childAge: string;
  address: string;
  statusText: string;
};

const SANS = "Inter, system-ui, sans-serif";
const SERIF = "Fraunces, Georgia, serif";

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Gold line mandala in the same visual language as the website artwork. */
function drawMandala(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, alpha: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = "#c8922b";
  ctx.fillStyle = "#e7c27d";

  for (const [radius, width] of [[r, 2.2], [r * 0.84, 1.2], [r * 0.56, 1.4], [r * 0.28, 1.1]] as const) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let i = 0; i < 24; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 24);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.62, r * 0.075, r * 0.25, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.16;
    ctx.fill();
    ctx.restore();
  }

  ctx.globalAlpha = alpha;
  for (let i = 0; i < 16; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 16 + Math.PI / 16);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.38, r * 0.055, r * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = "#c8922b";
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI * 2) / 32;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, i % 2 ? 2.1 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

async function renderOrderCard(data: OrderCardData): Promise<Blob | null> {
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const rows: [string, string][] = (
    [
      ["Order date", data.orderDateFormatted || ""],
      ["Course", data.variantName],
      ["Product", data.productName],
      ["Quantity", `${data.quantity} bottle${data.quantity > 1 ? "s" : ""}`],
      ["Child", [data.childName, data.childAge].filter(Boolean).join(" · ")],
      ["Ordered by", data.customerName],
      ["Deliver to", data.address],
      ["MRP total", data.mrpTotalFormatted || ""],
      ["Price savings", data.productSavingsFormatted ? `− ${data.productSavingsFormatted}` : ""],
      ["Coupon savings", data.couponSavingsFormatted ? `− ${data.couponSavingsFormatted}` : ""],
      ["Total savings", data.totalSavingsFormatted || ""],
      ["Amount paid", data.totalFormatted],
      ["Status", data.statusText],
    ] as [string, string][]
  ).filter(([, value]) => value);

  ctx.font = `600 27px ${SANS}`;
  const laid = rows.map(([label, value]) => ({ label, lines: wrap(ctx, value, 570) }));
  const panelH = 78 + laid.reduce((sum, row) => sum + Math.max(44, row.lines.length * 36 + 6) + 18, 0) + 22;
  const Wc = 1080;
  const H = 430 + panelH + 245;
  canvas.width = Wc;
  canvas.height = H;

  // Ivory paper background
  const bg = ctx.createLinearGradient(0, 0, Wc, H);
  bg.addColorStop(0, "#fffdf8");
  bg.addColorStop(0.55, "#ffffff");
  bg.addColorStop(1, "#faf4e8");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, Wc, H);

  // Mandala artwork, kept light so text stays crisp
  drawMandala(ctx, Wc - 70, 105, 250, 0.16);
  drawMandala(ctx, 72, H - 115, 215, 0.13);
  drawMandala(ctx, Wc / 2, 246, 300, 0.055);

  // Double gold border
  ctx.strokeStyle = "#c8922b";
  ctx.lineWidth = 4;
  roundRectPath(ctx, 26, 26, Wc - 52, H - 52, 30);
  ctx.stroke();
  ctx.strokeStyle = "rgba(200,146,43,0.38)";
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, 40, 40, Wc - 80, H - 80, 22);
  ctx.stroke();

  const centre = (text: string, y: number, font: string, colour: string) => {
    ctx.textAlign = "center";
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.fillText(text, Wc / 2, y);
  };

  centre(SITE.clinicName.toUpperCase(), 92, `800 22px ${SANS}`, "#a97a22");
  centre(SITE.doctorName, 153, `700 50px ${SERIF}`, "#0b241a");
  centre(SITE.qualification, 194, `500 22px ${SANS}`, "#58736a");

  // Gold divider with centre diamond
  const line = ctx.createLinearGradient(170, 0, Wc - 170, 0);
  line.addColorStop(0, "rgba(200,146,43,0)");
  line.addColorStop(0.5, "rgba(200,146,43,0.8)");
  line.addColorStop(1, "rgba(200,146,43,0)");
  ctx.strokeStyle = line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(190, 226);
  ctx.lineTo(Wc - 190, 226);
  ctx.stroke();
  ctx.fillStyle = "#c8922b";
  ctx.save();
  ctx.translate(Wc / 2, 226);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();

  centre("SUVARNAPRASHAN ORDER DETAILS", 286, `700 34px ${SERIF}`, "#8a6420");

  // Reference pill
  const refW = Math.max(330, ctx.measureText(data.reference).width + 110);
  ctx.fillStyle = "#f7ecd4";
  roundRectPath(ctx, Wc / 2 - refW / 2, 310, refW, 58, 29);
  ctx.fill();
  ctx.strokeStyle = "rgba(200,146,43,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  centre(data.reference, 349, "800 34px monospace", "#123527");

  // Details panel
  const px = 70;
  const py = 408;
  const pw = Wc - 140;
  ctx.save();
  ctx.shadowColor = "rgba(11,36,26,0.12)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#ffffff";
  roundRectPath(ctx, px, py, pw, panelH, 26);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(200,146,43,0.32)";
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, px, py, pw, panelH, 26);
  ctx.stroke();

  let y = py + 44;
  for (const row of laid) {
    const rowH = Math.max(44, row.lines.length * 36 + 6);
    const isTotalSavings = row.label === "Total savings";
    const isMrp = row.label === "MRP total";

    if (isTotalSavings) {
      ctx.fillStyle = "#e8f3ec";
      roundRectPath(ctx, px + 20, y - 2, pw - 40, rowH + 4, 12);
      ctx.fill();
    }

    ctx.textAlign = "left";
    ctx.font = `${isTotalSavings ? 800 : 700} 23px ${SANS}`;
    ctx.fillStyle = isTotalSavings ? "#166534" : "#607d73";
    ctx.fillText(row.label, px + 40, y + 20);

    ctx.textAlign = "right";
    ctx.font = `${isTotalSavings ? 800 : 700} 27px ${SANS}`;
    ctx.fillStyle = isTotalSavings ? "#166534" : "#0b241a";
    row.lines.forEach((text, i) => {
      const ty = y + 20 + i * 36;
      ctx.fillText(text, px + pw - 40, ty);
      if (isMrp) {
        const tw = ctx.measureText(text).width;
        ctx.strokeStyle = "rgba(11,36,26,0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px + pw - 40 - tw, ty - 8);
        ctx.lineTo(px + pw - 40, ty - 8);
        ctx.stroke();
      }
    });
    y += rowH + 18;

    ctx.strokeStyle = "rgba(18,53,39,0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 36, y - 12);
    ctx.lineTo(px + pw - 36, y - 12);
    ctx.stroke();
  }

  // Delivery note
  const dy = py + panelH + 28;
  ctx.fillStyle = "#f7ecd4";
  roundRectPath(ctx, px, dy, pw, 66, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(200,146,43,0.4)";
  ctx.stroke();
  centre("Expected delivery: 5–7 working days across India", dy + 42, `800 25px ${SANS}`, "#123527");

  const fy = dy + 118;
  centre(`WhatsApp ${SITE.phoneDisplay}  ·  ${SITE.email}`, fy, `600 22px ${SANS}`, "#48645b");
  ctx.font = `400 20px ${SANS}`;
  wrap(ctx, `${SITE.clinicName}, ${SITE.addressFull}`, Wc - 180).forEach((line, i) =>
    centre(line, fy + 38 + i * 29, `400 20px ${SANS}`, "#6f877e")
  );


  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function OrderCardShare({ data, message }: { data: OrderCardData; message: string }) {
  const { lang } = useLanguage();
  const t = suvarnaDict(lang);
  const key = JSON.stringify(data);
  const [card, setCard] = useState<{ key: string; file: File; url: string } | null>(null);
  const [note, setNote] = useState("");

  // The image is made as soon as the step opens: phones only allow sharing
  // directly from a tap, so it has to be ready before the button is pressed.
  useEffect(() => {
    let cancelled = false;
    let url = "";
    void renderOrderCard(JSON.parse(key) as OrderCardData).then((blob) => {
      if (!blob || cancelled) return;
      const reference = (JSON.parse(key) as OrderCardData).reference;
      const file = new File([blob], `Suvarnaprashan-Order-${reference}.png`, { type: "image/png" });
      url = URL.createObjectURL(blob);
      setCard({ key, file, url });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [key]);

  const ready = card?.key === key ? card : null;
  const chatLink = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;

  const download = () => {
    if (!ready) return;
    const link = document.createElement("a");
    link.href = ready.url;
    link.download = ready.file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const inform = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!ready) return; // the link still opens the chat with the message
    const onPhone = window.matchMedia("(pointer: coarse)").matches;
    if (onPhone && navigator.canShare?.({ files: [ready.file] })) {
      event.preventDefault();
      setNote(t.form.shareHint.replace("{phone}", SITE.phoneDisplay));
      navigator.share({ files: [ready.file], text: message }).catch((error: Error) => {
        if (error.name !== "AbortError") window.location.href = chatLink;
      });
      return;
    }
    // Computer (or a phone that cannot share files): the link opens the chat as usual.
    const fallback = () => {
      download();
      setNote(t.form.attachHint);
    };
    if (!onPhone && navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      navigator.clipboard
        .write([new ClipboardItem({ "image/png": ready.file })])
        .then(() => setNote(t.form.pasteHint), fallback);
    } else fallback();
  };

  return (
    <div className="mx-auto max-w-lg space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-saffron-700">{t.form.cardPreview}</p>
      {ready ? (
        <a href={ready.url} target="_blank" rel="noopener" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element -- a locally generated blob */}
          <img src={ready.url} alt={`${t.form.cardPreview} ${data.reference}`} className="mx-auto w-full max-w-sm rounded-2xl border border-saffron-500/40 shadow-lg" />
        </a>
      ) : (
        <div className="grid h-64 place-items-center text-forest-700">
          <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
        </div>
      )}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <a
          href={chatLink}
          target="_blank"
          rel="noopener noreferrer"
          onClick={inform}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-[13.5px] font-bold text-white shadow-sm transition hover:brightness-95"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          {t.form.informDoctor}
        </a>
        <button
          type="button"
          onClick={download}
          disabled={!ready}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border-2 border-saffron-500/50 bg-white px-5 py-3 text-[13.5px] font-bold text-forest-950 transition hover:bg-cream-100 disabled:opacity-50"
        >
          <Download className="h-4 w-4 text-saffron-700" aria-hidden="true" />
          {t.form.saveCardBtn}
        </button>
      </div>
      {note && (
        <p role="status" className="rounded-xl bg-saffron-500/10 px-3.5 py-2.5 text-[12.5px] font-medium leading-relaxed text-forest-900">
          {note}
        </p>
      )}
      <a href={chatLink} target="_blank" rel="noopener noreferrer" className="inline-block text-[12px] font-semibold text-forest-800 underline underline-offset-2">
        {t.form.textOnly.replace("{phone}", SITE.phoneDisplay)}
      </a>
    </div>
  );
}
