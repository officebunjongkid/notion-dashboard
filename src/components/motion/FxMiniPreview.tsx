"use client";

import React from "react";

/**
 * Lightweight 60fps CSS-animated mini visual previews for every Advanced Motion FX,
 * Transition, Pacing curve, Overlay, and AE Reference Recipe.
 */
export const FX_PREVIEW_KEYFRAMES = `
@keyframes fxStrobeBg {
  0%, 24% { background: #181B20; }
  25%, 49% { background: #FAF8F0; }
  50%, 74% { background: #262A34; }
  75%, 100% { background: linear-gradient(135deg, #f97316, #a855f7, #0ea5e9); }
}
@keyframes fxStrobeMark {
  0%, 24% { color: #ffffff; transform: scale(1); }
  25%, 49% { color: #111316; transform: scale(1.08); }
  50%, 74% { color: #ffffff; transform: scale(0.96); }
  75%, 100% { color: #ffffff; transform: scale(0.86); }
}
@keyframes fxSpinGear {
  0% { transform: rotate(0deg) scale(0.85); }
  50% { transform: rotate(180deg) scale(1.08); }
  100% { transform: rotate(360deg) scale(0.85); }
}
@keyframes fxDashDraw {
  0% { stroke-dashoffset: 180; }
  60%, 100% { stroke-dashoffset: 0; }
}
@keyframes fxChromeSweep {
  0% { background-position: 0% 50%; transform: perspective(120px) rotateY(-18deg); }
  50% { background-position: 100% 50%; transform: perspective(120px) rotateY(18deg); }
  100% { background-position: 0% 50%; transform: perspective(120px) rotateY(-18deg); }
}
@keyframes fxSlitLeft {
  0%, 100% { transform: translateX(-14px); opacity: 0.4; }
  45%, 70% { transform: translateX(0); opacity: 1; }
}
@keyframes fxSlitRight {
  0%, 100% { transform: translateX(14px); opacity: 0.4; }
  45%, 70% { transform: translateX(0); opacity: 1; }
}
@keyframes fxSheenMove {
  0% { transform: translateX(-140%) skewX(-20deg); }
  60%, 100% { transform: translateX(260%) skewX(-20deg); }
}
@keyframes fxLiquidRise {
  0% { transform: translateY(100%); }
  55%, 80% { transform: translateY(0%); }
  100% { transform: translateY(-100%); }
}
@keyframes fxEchoDrop {
  0% { opacity: 0; transform: translateY(-6px); }
  35%, 80% { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(4px); }
}
@keyframes fxBracketOpen {
  0%, 15% { max-width: 0px; opacity: 0; }
  45%, 85% { max-width: 48px; opacity: 1; }
  100% { max-width: 0px; opacity: 0; }
}
@keyframes fxAxisKnob {
  0%, 15% { transform: translateX(0px); }
  50%, 65% { transform: translateX(26px); }
  100% { transform: translateX(0px); }
}
@keyframes fxAxisText {
  0%, 15% { letter-spacing: -0.06em; font-weight: 900; }
  50%, 65% { letter-spacing: 0.14em; font-weight: 400; }
  100% { letter-spacing: -0.06em; font-weight: 900; }
}
@keyframes fxMacroPan {
  0% { transform: translateX(28px); }
  100% { transform: translateX(-28px); }
}
@keyframes fxRiseMask {
  0%, 10% { transform: translateY(110%); }
  45%, 85% { transform: translateY(0%); }
  100% { transform: translateY(-110%); }
}
@keyframes fxGlassCycle {
  0%, 30% { background: #2D5A3D; }
  33%, 63% { background: #D4FF7D; }
  66%, 100% { background: #F97316; }
}
@keyframes fxBlockFlash {
  0%, 30% { background: #111316; color: #FFFFFF; }
  33%, 63% { background: #4ADE80; color: #111316; }
  66%, 100% { background: #60A5FA; color: #111316; }
}
@keyframes fxBarTop {
  0%, 100% { transform: translateY(-14px); }
  45%, 75% { transform: translateY(0px); }
}
@keyframes fxBarBot {
  0%, 100% { transform: translateY(14px); }
  45%, 75% { transform: translateY(0px); }
}
@keyframes fxFanL {
  0%, 100% { transform: rotate(0deg); }
  45%, 80% { transform: rotate(-18deg) translateX(-8px); }
}
@keyframes fxFanR {
  0%, 100% { transform: rotate(0deg); }
  45%, 80% { transform: rotate(18deg) translateX(8px); }
}
@keyframes fxPillPop {
  0%, 20% { transform: scale(0.4) rotate(-8deg); opacity: 0; }
  45%, 85% { transform: scale(1) rotate(-2deg); opacity: 1; }
  100% { transform: scale(0.4); opacity: 0; }
}
@keyframes fxDriftZoom {
  0% { transform: scale(1.22); }
  100% { transform: scale(1.0); }
}
@keyframes fxCursorDrag {
  0%, 15% { width: 12px; height: 10px; }
  55%, 85% { width: 50px; height: 34px; }
  100% { width: 12px; height: 10px; }
}
@keyframes fxCarousel {
  0% { transform: translateX(18px) rotateY(-18deg); }
  100% { transform: translateX(-22px) rotateY(-18deg); }
}
@keyframes fxWhipPan {
  0% { transform: translateX(-100%) skewX(-16deg); filter: blur(3px); }
  35%, 80% { transform: translateX(0%) skewX(0deg); filter: blur(0px); }
  100% { transform: translateX(100%) skewX(16deg); filter: blur(3px); }
}
@keyframes fxIris {
  0%, 10% { clip-path: circle(8% at 50% 50%); }
  50%, 85% { clip-path: circle(75% at 50% 50%); }
  100% { clip-path: circle(8% at 50% 50%); }
}
@keyframes fxShutter {
  0%, 10% { clip-path: inset(0 100% 0 0); }
  45%, 85% { clip-path: inset(0 0% 0 0); }
  100% { clip-path: inset(0 0 0 100%); }
}
@keyframes fxFlashPop {
  0%, 40%, 100% { opacity: 0; transform: scale(1); }
  45% { opacity: 1; transform: scale(1.08); }
  58% { opacity: 0; transform: scale(1); }
}
@keyframes fxBarWipe {
  0% { transform: translateX(-110%); }
  45%, 55% { transform: translateX(0%); }
  100% { transform: translateX(110%); }
}
@keyframes fxTickerUp {
  0% { transform: translateY(0%); }
  100% { transform: translateY(-50%); }
}
@keyframes fxRgbSplit {
  0%, 60%, 100% { text-shadow: 0 0 0 transparent; }
  70% { text-shadow: -3px 0 #ff0055, 3px 0 #00e5ff; }
}
@keyframes fxAuroraPulse {
  0%, 100% { transform: scale(1) rotate(0deg); opacity: 0.7; }
  50% { transform: scale(1.2) rotate(25deg); opacity: 1; }
}
@keyframes fxPaceCinematic {
  0% { left: 8%; }
  50% { left: 82%; }
  100% { left: 8%; }
}
@keyframes fxPaceSnappy {
  0% { left: 8%; }
  35% { left: 84%; }
  45% { left: 80%; }
  100% { left: 8%; }
}
@keyframes fxPaceHyper {
  0%, 18% { left: 8%; }
  20%, 38% { left: 82%; }
  40%, 58% { left: 26%; }
  60%, 78% { left: 82%; }
  80%, 100% { left: 8%; }
}
`;

export function FxPreviewStyleTag() {
  return <style dangerouslySetInnerHTML={{ __html: FX_PREVIEW_KEYFRAMES }} />;
}

export function FxMiniPreview({ id }: { id: string }) {
  switch (id) {
    // --- AUTO / PRESET DEFAULT ---
    case "auto":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-white/70">
          <div className="rounded-md border border-dashed border-white/25 px-2 py-0.5 font-mono text-[9px] tracking-wider">
            PRESET AUTO
          </div>
        </div>
      );

    // --- 01 LOGO FX ---
    case "center-strobe":
      return (
        <div
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
          style={{ animation: "fxStrobeBg 2.4s steps(1) infinite" }}
        >
          <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(to right, #888 1px, transparent 1px), linear-gradient(to bottom, #888 1px, transparent 1px)", backgroundSize: "12px 12px" }} />
          <div
            className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/35 bg-white/15 backdrop-blur-xs font-mono text-[11px] font-black"
            style={{ animation: "fxStrobeMark 2.4s steps(1) infinite" }}
          >
            ◆
          </div>
        </div>
      );

    case "kinetic-emblem":
      return (
        <div className="relative flex h-full w-full items-center justify-center gap-2 bg-[#050608] px-2">
          <svg
            viewBox="0 0 40 40"
            className="h-7 w-7 shrink-0"
            style={{ animation: "fxSpinGear 2.6s ease-in-out infinite" }}
          >
            <path
              d="M20 3 C24 3 25 6 29 7 C32 8 34 10 34 14 C34 17 37 18 37 20 C37 22 34 23 34 26 C34 30 32 32 29 33 C25 34 24 37 20 37 C16 37 15 34 11 33 C8 32 6 30 6 26 C6 23 3 22 3 20 C3 18 6 17 6 14 C6 10 8 8 11 7 C15 6 16 3 20 3 Z"
              fill="#D4FF7D"
            />
            <rect x="15" y="15" width="10" height="10" rx="1.5" fill="#050608" />
          </svg>
          <div className="flex flex-col leading-none font-black text-[#D4FF7D] text-[10px] tracking-tight">
            <span>BRAND</span>
            <span className="opacity-70">BRAND</span>
            <span className="opacity-40">BRAND</span>
          </div>
        </div>
      );

    case "blueprint-trace":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#5CA8FF] overflow-hidden">
          <svg viewBox="0 0 120 64" className="h-full w-full">
            <line x1="30" y1="0" x2="30" y2="64" stroke="#0B192C" strokeOpacity="0.2" strokeDasharray="3 3" />
            <line x1="90" y1="0" x2="90" y2="64" stroke="#0B192C" strokeOpacity="0.2" strokeDasharray="3 3" />
            <path
              d="M36 50 L36 14 L82 14 L82 28 L52 28 L52 38 L74 38 L74 50 Z"
              fill="none"
              stroke="#0B192C"
              strokeWidth="2.2"
              strokeDasharray="180"
              style={{ animation: "fxDashDraw 2.2s ease-in-out infinite" }}
            />
            <rect x="33" y="11" width="6" height="6" fill="#fff" stroke="#0B192C" strokeWidth="1.5" />
            <rect x="79" y="11" width="6" height="6" fill="#fff" stroke="#0B192C" strokeWidth="1.5" />
            <rect x="33" y="47" width="6" height="6" fill="#fff" stroke="#0B192C" strokeWidth="1.5" />
          </svg>
        </div>
      );

    case "chrome-3d":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#0B0D14]">
          <div
            className="rounded-xl px-3 py-1.5 text-xs font-black tracking-tight text-[#0B0D14] shadow-lg"
            style={{
              background: "linear-gradient(120deg, #fff, #38bdf8, #e879f9, #f97316, #fff)",
              backgroundSize: "240% 240%",
              animation: "fxChromeSweep 2.4s ease-in-out infinite",
            }}
          >
            LOGO 3D
          </div>
        </div>
      );

    case "slit-scan":
      return (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-[2px] bg-[#07080B]">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-[5px] w-14 rounded-xs bg-white"
              style={{
                animation: `${i % 2 === 0 ? "fxSlitLeft" : "fxSlitRight"} 2s ease-in-out ${i * 0.08}s infinite`,
              }}
            />
          ))}
        </div>
      );

    case "masked-sheen":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#F4F2EC]">
          <div className="relative overflow-hidden rounded-lg bg-[#111316] px-3 py-1.5 text-[11px] font-black text-white">
            <div
              className="pointer-events-none absolute inset-0 bg-[#F97316]/85"
              style={{ animation: "fxLiquidRise 2.4s ease-in-out infinite" }}
            />
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-white/75 blur-[1px]"
              style={{ animation: "fxSheenMove 2.4s ease-in-out infinite" }}
            />
            <span className="relative z-10">LOGO</span>
          </div>
        </div>
      );

    // --- 02 TYPOGRAPHY FX ---
    case "cascade-echo":
      return (
        <div className="relative flex h-full w-full flex-col items-center justify-center bg-[#050608] font-black leading-[0.88] text-[#D4FF7D]">
          <span className="text-[11px]">BRAND</span>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="text-[10px]"
              style={{
                opacity: 1 - i * 0.28,
                animation: `fxEchoDrop 2s ease-out ${i * 0.16}s infinite`,
              }}
            >
              2026
            </span>
          ))}
        </div>
      );

    case "bracket-morph":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#FAFBF9] text-[12px] font-bold text-[#14281D]">
          <span>【</span>
          <span
            className="inline-block overflow-hidden whitespace-nowrap text-[#16A34A]"
            style={{ animation: "fxBracketOpen 2.4s ease-in-out infinite" }}
          >
            Craft
          </span>
          <span>】</span>
          <span className="ml-0.5 text-[10px] opacity-60">CI</span>
        </div>
      );

    case "axis-slider":
      return (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#C084FC] text-[#111316]">
          <span
            className="text-xs leading-none"
            style={{ animation: "fxAxisText 2.4s ease-in-out infinite" }}
          >
            Aa Bb
          </span>
          <div className="flex items-center gap-1 font-mono text-[7px] font-bold">
            <span>D</span>
            <div className="relative h-[2px] w-8 rounded-full bg-black/35">
              <div
                className="absolute -top-[3px] left-0 h-2 w-2 rounded-full border border-black bg-[#C084FC]"
                style={{ animation: "fxAxisKnob 2.4s ease-in-out infinite" }}
              />
            </div>
            <span>T</span>
          </div>
        </div>
      );

    case "typewriter-macro":
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#141D22]">
          <div
            className="whitespace-nowrap text-3xl font-black tracking-tighter text-white/90"
            style={{ animation: "fxMacroPan 2.2s ease-in-out infinite alternate" }}
          >
            brand
          </div>
        </div>
      );

    case "masked-rise":
      return (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-0.5 bg-[#F5F4F0]">
          {["CRAFTED", "IDENTITY"].map((w, i) => (
            <div key={w} className="overflow-hidden leading-none">
              <div
                className={`text-[11px] font-black ${i === 1 ? "text-[#F97316]" : "text-[#111316]"}`}
                style={{ animation: `fxRiseMask 2.2s ease-out ${i * 0.16}s infinite` }}
              >
                {w}
              </div>
            </div>
          ))}
        </div>
      );

    // --- 03 PALETTE FX ---
    case "glass-swatch-card":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1B3B2B] to-[#0D1E15]">
          <div className="flex h-11 w-14 flex-col justify-between rounded-lg border border-white/30 bg-white/15 p-1 backdrop-blur-xs">
            <div
              className="h-6 w-full rounded-sm"
              style={{ animation: "fxGlassCycle 2.6s ease-in-out infinite" }}
            />
            <div className="flex justify-center gap-1">
              <span className="h-1 w-1 rounded-full bg-white" />
              <span className="h-1 w-1 rounded-full bg-white/40" />
              <span className="h-1 w-1 rounded-full bg-white/40" />
            </div>
          </div>
        </div>
      );

    case "color-block-flash":
      return (
        <div
          className="relative flex h-full w-full items-center justify-center font-mono text-[10px] font-black tracking-tight"
          style={{ animation: "fxBlockFlash 1.8s steps(1) infinite" }}
        >
          #4ADE80
        </div>
      );

    case "stagger-bars":
      return (
        <div className="relative flex h-full w-full items-center justify-center gap-[2px] bg-[#E5E7EB] px-3 overflow-hidden">
          {["#111316", "#F97316", "#38BDF8", "#A855F7", "#22C55E"].map((col, i) => (
            <div
              key={col}
              className="w-3 rounded-[2px]"
              style={{
                height: `${55 + (i % 3) * 14}%`,
                background: col,
                animation: `${i % 2 === 0 ? "fxBarTop" : "fxBarBot"} 2s ease-in-out ${i * 0.1}s infinite`,
              }}
            />
          ))}
        </div>
      );

    case "swatch-fan":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#F5F4F0]">
          <div
            className="absolute h-10 w-6 rounded-sm border border-black/10 bg-[#111316] origin-bottom"
            style={{ animation: "fxFanL 2.2s ease-in-out infinite" }}
          />
          <div className="relative z-10 h-10 w-6 rounded-sm border border-black/10 bg-[#F97316]" />
          <div
            className="absolute h-10 w-6 rounded-sm border border-black/10 bg-[#38BDF8] origin-bottom"
            style={{ animation: "fxFanR 2.2s ease-in-out infinite" }}
          />
        </div>
      );

    // --- 04 MOCKUP & SHOWCASE FX ---
    case "bento-float":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#F7F7F5] overflow-hidden">
          <div className="absolute top-1.5 left-2 h-6 w-9 rounded-md bg-[#111316]" />
          <div className="absolute bottom-1.5 right-2 h-7 w-10 rounded-md border-2 border-white bg-[#38BDF8]" />
          <div
            className="relative z-10 rounded-full border border-[#111316] bg-[#4ADE80] px-2 py-0.5 font-mono text-[8px] font-black text-[#111316] shadow-xs"
            style={{ animation: "fxPillPop 2.2s ease-in-out infinite" }}
          >
            +100% ★
          </div>
        </div>
      );

    case "match-cut-strobe":
      return (
        <div
          className="relative flex h-full w-full items-center justify-center"
          style={{ animation: "fxStrobeBg 1.6s steps(1) infinite" }}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/40 bg-black/40 backdrop-blur-xs text-[9px] font-bold text-white">
            CI
          </div>
        </div>
      );

    case "editorial-drift":
      return (
        <div className="relative flex h-full w-full overflow-hidden bg-[#16221C]">
          <div
            className="absolute inset-0 bg-gradient-to-tr from-[#0F1713] via-[#284235] to-[#4A6B58]"
            style={{ animation: "fxDriftZoom 2.8s ease-out infinite alternate" }}
          />
          <span className="relative z-10 m-1.5 text-[8px] font-bold text-white">Come</span>
          <span className="absolute right-2 bottom-1.5 z-10 rounded-full border border-white/30 bg-white/15 px-1.5 py-0.5 text-[7px] text-white backdrop-blur-xs">
            Life
          </span>
        </div>
      );

    case "cursor-stamp":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#F4F2EC]">
          <div
            className="relative border-2 border-[#F97316] bg-[#F97316]/15 rounded-xs"
            style={{ animation: "fxCursorDrag 2.2s ease-in-out infinite" }}
          >
            <svg viewBox="0 0 16 16" className="absolute -right-2.5 -bottom-2.5 h-3.5 w-3.5">
              <polygon points="1,1 14,6 8,8.5 5.5,14.5" fill="#FACC15" stroke="#111316" strokeWidth="1.4" />
            </svg>
          </div>
        </div>
      );

    case "3d-carousel":
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#0B0D11]" style={{ perspective: "180px" }}>
          <div
            className="flex gap-1.5"
            style={{ animation: "fxCarousel 2.4s ease-in-out infinite alternate" }}
          >
            <div className="h-9 w-8 rounded-md bg-white/20 border border-white/20" />
            <div className="h-9 w-8 rounded-md bg-[#F97316]/85 border border-white/30" />
            <div className="h-9 w-8 rounded-md bg-[#38BDF8]/80 border border-white/20" />
          </div>
        </div>
      );

    // --- 05 TRANSITIONS ---
    case "whip-pan":
      return (
        <div className="relative h-full w-full overflow-hidden bg-[#111316]">
          <div
            className="flex h-full w-full items-center justify-center bg-gradient-to-r from-[#F97316] to-[#FB923C] font-mono text-[9px] font-black text-white"
            style={{ animation: "fxWhipPan 1.8s ease-in-out infinite" }}
          >
            WHIP →
          </div>
        </div>
      );

    case "iris-mask":
      return (
        <div className="relative h-full w-full overflow-hidden bg-[#111316]">
          <div
            className="flex h-full w-full items-center justify-center bg-[#38BDF8] font-mono text-[9px] font-black text-[#111316]"
            style={{ animation: "fxIris 2.2s ease-in-out infinite" }}
          >
            IRIS
          </div>
        </div>
      );

    case "shutter-slice":
      return (
        <div className="relative h-full w-full overflow-hidden bg-[#111316]">
          <div
            className="flex h-full w-full items-center justify-center bg-[#D4FF7D] font-mono text-[9px] font-black text-[#111316]"
            style={{ animation: "fxShutter 2s ease-in-out infinite" }}
          >
            WIPE
          </div>
        </div>
      );

    case "flash-cut":
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#14171D]">
          <span className="font-mono text-[9px] font-bold text-white/70">BEAT CUT</span>
          <div
            className="pointer-events-none absolute inset-0 bg-white"
            style={{ animation: "fxFlashPop 1.6s ease-out infinite" }}
          />
        </div>
      );

    case "liquid-wipe":
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#0A0B0E]">
          <span className="font-mono text-[9px] font-bold text-white/60">BAR WIPE</span>
          <div
            className="absolute inset-y-0 w-full bg-[#D4FF7D]"
            style={{ animation: "fxBarWipe 2s ease-in-out infinite" }}
          />
        </div>
      );

    // --- 06 PACING ---
    case "cinematic":
    case "snappy":
    case "hyper": {
      const anim =
        id === "cinematic"
          ? "fxPaceCinematic 2.6s cubic-bezier(0.22,1,0.36,1) infinite"
          : id === "snappy"
          ? "fxPaceSnappy 1.8s cubic-bezier(0.34,1.56,0.64,1) infinite"
          : "fxPaceHyper 1.4s steps(1) infinite";
      const color = id === "cinematic" ? "#38BDF8" : id === "snappy" ? "#4ADE80" : "#F97316";
      return (
        <div className="relative flex h-full w-full items-center bg-[#0D1015] px-2">
          <div className="h-[2px] w-full rounded-full bg-white/15" />
          <div
            className="absolute h-3 w-3 rounded-full shadow-md"
            style={{ background: color, animation: anim }}
          />
        </div>
      );
    }

    // --- 07 OVERLAYS ---
    case "filmGrain":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#1A1C22]">
          <div
            className="absolute inset-0 opacity-35"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.4) 1px, transparent 0)",
              backgroundSize: "4px 4px",
            }}
          />
          <span className="relative font-mono text-[9px] font-bold text-white/80">35MM</span>
        </div>
      );

    case "vignette":
      return (
        <div
          className="relative flex h-full w-full items-center justify-center"
          style={{ background: "radial-gradient(circle, #64748B 0%, #090B0E 85%)" }}
        >
          <span className="font-mono text-[9px] font-bold text-white/85">OPTICAL</span>
        </div>
      );

    case "edgeTickers":
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#06070A]">
          <div className="absolute top-0 bottom-0 left-1 overflow-hidden">
            <div
              className="font-mono text-[6px] leading-tight text-[#D4FF7D]"
              style={{ writingMode: "vertical-rl", animation: "fxTickerUp 2.4s linear infinite" }}
            >
              BRAND · SYSTEM · BRAND · SYSTEM ·
            </div>
          </div>
          <div className="absolute top-0 bottom-0 right-1 overflow-hidden">
            <div
              className="font-mono text-[6px] leading-tight text-[#D4FF7D]"
              style={{ writingMode: "vertical-rl", animation: "fxTickerUp 2.4s linear infinite reverse" }}
            >
              MOTION · STUDIO · MOTION · STUDIO ·
            </div>
          </div>
          <span className="font-mono text-[8px] text-white/50">90° EDGE</span>
        </div>
      );

    case "hudGuides":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#0B0E14] font-mono text-[8px] text-white">
          <span className="absolute top-1 left-1.5 flex items-center gap-1 text-[7px]">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
            REC
          </span>
          <span className="absolute right-1.5 bottom-1 text-[7px] opacity-75">00:04:12</span>
          <div className="h-6 w-10 border border-white/25" />
        </div>
      );

    case "chromaticPop":
      return (
        <div className="relative flex h-full w-full items-center justify-center bg-[#090A0E]">
          <span
            className="font-mono text-xs font-black text-white"
            style={{ animation: "fxRgbSplit 1.6s ease-in-out infinite" }}
          >
            RGB
          </span>
        </div>
      );

    case "scanlines":
      return (
        <div
          className="relative flex h-full w-full items-center justify-center bg-[#12151C]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 3px)",
          }}
        >
          <span className="font-mono text-[8px] font-bold text-white/85">CRT</span>
        </div>
      );

    case "ambientAurora":
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#090B10]">
          <div
            className="absolute inset-[-30%] rounded-full blur-md"
            style={{
              background: "radial-gradient(circle at 30% 30%, #F97316, transparent 55%), radial-gradient(circle at 75% 70%, #38BDF8, transparent 55%)",
              animation: "fxAuroraPulse 2.8s ease-in-out infinite",
            }}
          />
          <span className="relative font-mono text-[8px] font-bold text-white">GLOW</span>
        </div>
      );

    // --- RECIPES ---
    case "holographik-acid":
      return <FxMiniPreview id="kinetic-emblem" />;
    case "seed-botanical":
      return <FxMiniPreview id="glass-swatch-card" />;
    case "tabby-fintech":
      return <FxMiniPreview id="axis-slider" />;
    case "match-cut-strobe":
      return <FxMiniPreview id="center-strobe" />;

    default:
      return <FxMiniPreview id="auto" />;
  }
}
