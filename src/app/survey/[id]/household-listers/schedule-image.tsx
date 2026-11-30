"use client";

import { useEffect, useRef, useState } from "react";

export type ScheduleImageRow = { team: string; settlement: string };

const SCALE = 2; // render at 2x so the picture stays sharp on phones
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const PAD = 16;
const CELL_X = 12;
const ROW_H = 30;

/** Draws the day's team -> settlement table onto a canvas (white background,
 * so it reads the same pasted into WhatsApp in light or dark mode). */
function drawTable(canvas: HTMLCanvasElement, rows: ScheduleImageRow[]) {
  const ctx = canvas.getContext("2d")!;
  const headers = ["Team", "Settlement"];

  ctx.font = `600 14px ${FONT}`;
  const teamW = Math.max(ctx.measureText(headers[0]).width, ...rows.map((r) => ctx.measureText(r.team).width));
  ctx.font = `14px ${FONT}`;
  const settlementW = Math.max(
    ctx.measureText(headers[1]).width,
    ...rows.map((r) => ctx.measureText(r.settlement).width),
  );

  const col1 = Math.ceil(teamW) + CELL_X * 2;
  const col2 = Math.ceil(settlementW) + CELL_X * 2;
  const tableW = col1 + col2;
  const width = tableW + PAD * 2;
  const height = PAD * 2 + ROW_H * (rows.length + 1);

  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  canvas.style.width = `${width}px`;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  ctx.textBaseline = "middle";

  const top = PAD;
  ctx.fillStyle = "#f1f1f1";
  ctx.fillRect(PAD, top, tableW, ROW_H);

  const cells: string[][] = [headers, ...rows.map((r) => [r.team, r.settlement])];
  cells.forEach((cellsInRow, i) => {
    const y = top + i * ROW_H + ROW_H / 2;
    ctx.fillStyle = "#111111";
    ctx.font = i === 0 ? `600 14px ${FONT}` : `14px ${FONT}`;
    ctx.fillText(cellsInRow[0], PAD + CELL_X, y);
    ctx.fillText(cellsInRow[1], PAD + col1 + CELL_X, y);
  });

  ctx.strokeStyle = "#bbbbbb";
  ctx.lineWidth = 1;
  for (let i = 0; i <= cells.length; i++) {
    const y = Math.round(top + i * ROW_H) + 0.5;
    ctx.beginPath();
    ctx.moveTo(PAD, y);
    ctx.lineTo(PAD + tableW, y);
    ctx.stroke();
  }
  for (const x of [PAD, PAD + col1, PAD + tableW]) {
    ctx.beginPath();
    ctx.moveTo(Math.round(x) + 0.5, top);
    ctx.lineTo(Math.round(x) + 0.5, top + ROW_H * cells.length);
    ctx.stroke();
  }
}

export function ScheduleImage({ rows, label }: { rows: ScheduleImageRow[]; label: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (canvasRef.current) drawTable(canvasRef.current, rows);
  }, [rows]);

  function flash(message: string) {
    setStatus(message);
    setTimeout(() => setStatus(null), 1500);
  }

  async function copy() {
    try {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"),
      );
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      flash("Copied!");
    } catch {
      flash("Copy not supported in this browser");
    }
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-semibold">Schedule picture</h3>
        <div className="flex items-center gap-2">
          {status && <span className="text-xs text-neutral-500">{status}</span>}
          <button
            type="button"
            onClick={copy}
            className="rounded border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700"
          >
            Copy image
          </button>
        </div>
      </div>
      <div className="overflow-x-auto rounded border border-neutral-200 dark:border-neutral-800">
        <canvas ref={canvasRef} role="img" aria-label={label} className="block max-w-none" />
      </div>
    </div>
  );
}
