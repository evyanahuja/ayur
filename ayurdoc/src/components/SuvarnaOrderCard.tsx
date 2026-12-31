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
  customerName: string;
  childName: string;
  childAge: string;
  address: string;
  statusText: string;
};

const W = 1080;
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

async function renderOrderCard(data: OrderCardData): Promise<Blob | null> {
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const rows: [string, string][] = (
    [
      ["Course", data.variantName],
      ["Product", data.productName],
      ["Quantity", `${data.quantity} bottle${data.quantity > 1 ? "s" : ""}`],
      ["Child", [data.childName, data.childAge].filter(Boolean).join(" · ")],
      ["Ordered by", data.customerName],
      ["Deliver to", data.address],
      ["Order amount", data.totalFormatted],
      ["Status", data.statusText],
    ] as [string, string][]
  ).filter(([, value]) => value);

  // Measure first, so long names and addresses wrap instead of being cut off.
  ctx.font = `600 27px ${SANS}`;
  const laid = rows.map(([label, value]) => ({ label, lines: wrap(ctx, value, 600) }));
  const rowsHeight = laid.reduce((sum, row) => sum + 44 + row.lines.length * 36, 0);
  const H = 430 + rowsHeight + 290;
  canvas.width = W;
  canvas.height = H;

  ctx.fillStyle = "#0b241a";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#d9a648";
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  const centre = (text: string, y: number, font: string, colour: string) => {
    ctx.textAlign = "center";
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.fillText(text, W / 2, y);
  };
  centre(SITE.clinicName.toUpperCase(), 96, `700 22px ${SANS}`, "#e7c27d");
  centre(SITE.doctorName, 156, `700 48px ${SERIF}`, "#ffffff");
  centre(SITE.qualification, 196, `500 22px ${SANS}`, "#d1dcd6");
  centre("Suvarnaprashan order summary", 276, `600 36px ${SERIF}`, "#fbe6a8");
  centre(data.reference, 340, "700 46px monospace", "#ffffff");

  let y = 430;
  for (const row of laid) {
    ctx.textAlign = "left";
    ctx.font = `500 24px ${SANS}`;
    ctx.fillStyle = "#a3bcb2";
    ctx.fillText(row.label, 80, y);
    ctx.textAlign = "right";
    ctx.font = `600 27px ${SANS}`;
    ctx.fillStyle = "#ffffff";
    row.lines.forEach((line, i) => ctx.fillText(line, W - 80, y + i * 36));
    y += row.lines.length * 36 + 44;
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(80, y - 48);
    ctx.lineTo(W - 80, y - 48);
    ctx.stroke();
  }

  centre("Expected delivery: 5–7 working days across India", y + 30, `700 27px ${SANS}`, "#a7f3d0");
  centre(`WhatsApp ${SITE.phoneDisplay}  ·  ${SITE.email}`, y + 110, `500 22px ${SANS}`, "#d1dcd6");
  ctx.font = `400 21px ${SANS}`;
  wrap(ctx, `${SITE.clinicName}, ${SITE.addressFull}`, W - 160).forEach((line, i) =>
    centre(line, y + 152 + i * 30, `400 21px ${SANS}`, "#8fa89d")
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
