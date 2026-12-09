"use client";

import { FreeformSlideCanvas } from "@/components/slides/FreeformSlideCanvas";
import { resolveSlideTheme } from "@/components/slides/slide-themes";
import type { SlideElement, SlideItem, SlideThemeId } from "@/types/phase5";

interface SlideCanvasProps {
  deckTitle: string;
  clientName: string;
  themeId: SlideThemeId;
  accentColor: string;
  slide: SlideItem;
  slideIndex: number;
  totalSlides: number;
  compact?: boolean;
  editable?: boolean;
  selectedElementId?: string | null;
  onSelectElement?: (id: string | null) => void;
  onUpdateElement?: (id: string, patch: Partial<SlideElement>) => void;
}

export function SlideCanvas({
  deckTitle,
  clientName,
  themeId,
  accentColor,
  slide,
  slideIndex,
  totalSlides,
  compact = false,
  editable = false,
  selectedElementId = null,
  onSelectElement,
  onUpdateElement,
}: SlideCanvasProps) {
  const theme = resolveSlideTheme(themeId);

  if (slide.elements && slide.elements.length > 0) {
    return (
      <FreeformSlideCanvas
        slide={slide}
        fallbackBg={theme.bg}
        compact={compact}
        editable={editable}
        selectedElementId={selectedElementId}
        onSelectElement={onSelectElement}
        onUpdateElement={onUpdateElement}
      />
    );
  }
  const accent = accentColor || theme.defaultAccent;
  const pageText = `${String(slideIndex + 1).padStart(2, "0")} / ${String(
    Math.max(1, totalSlides)
  ).padStart(2, "0")}`;

  const padCls = compact
    ? "p-3 text-[7px] leading-tight"
    : "px-8 py-6 sm:px-12 sm:py-8 text-xs sm:text-sm";

  const chromeHeader = (
    <div
      className="flex items-center justify-between pb-2.5 text-[11px]"
      style={{
        borderBottom: `1px solid ${theme.border}`,
        color: theme.muted,
      }}
    >
      <span className="truncate font-medium">
        {clientName || deckTitle || "BUNJONGKID Studio"}
      </span>
      <span className="shrink-0 font-mono tabular-nums">{pageText}</span>
    </div>
  );

  const chromeFooter = (
    <div
      className="flex items-center justify-between pt-2.5 text-[11px]"
      style={{
        borderTop: `1px solid ${theme.border}`,
        color: theme.muted,
      }}
    >
      <span className="truncate">{deckTitle || "Presentation"}</span>
      <span className="shrink-0 font-medium" style={{ color: theme.text }}>
        BUNJONGKID Studio
      </span>
    </div>
  );

  return (
    <div
      className={`relative flex aspect-[16/9] w-full flex-col justify-between overflow-hidden rounded-[12px] select-none ${padCls}`}
      style={{
        backgroundColor: theme.bg,
        color: theme.text,
        fontFamily: '"Prompt", sans-serif',
      }}
    >
      {/* Top 3px architectural accent line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 right-0 h-[3px]"
        style={{ backgroundColor: accent }}
      />

      {/* ================================================================== */}
      {/* 1. COVER — Editorial asymmetric layout, crisp hairline, no blobs   */}
      {/* ================================================================== */}
      {slide.layout === "cover" && (
        <>
          {chromeHeader}
          <div className="my-auto grid grid-cols-12 items-end gap-8 py-4">
            <div
              className={
                slide.imageUrls[0]
                  ? "col-span-7 space-y-4"
                  : "col-span-10 space-y-4"
              }
            >
              {slide.eyebrow && (
                <p
                  className="text-xs font-medium"
                  style={{ color: accent }}
                >
                  {slide.eyebrow}
                </p>
              )}
              <h2
                className={
                  compact
                    ? "text-sm font-bold leading-tight tracking-tight"
                    : "text-3xl font-bold leading-[1.08] tracking-[-0.025em] sm:text-5xl"
                }
              >
                {slide.title || "Untitled Deck"}
              </h2>
              {slide.subtitle && (
                <p
                  className={
                    compact
                      ? "line-clamp-2 text-[8px]"
                      : "max-w-xl text-sm leading-relaxed sm:text-lg"
                  }
                  style={{ color: theme.muted }}
                >
                  {slide.subtitle}
                </p>
              )}
              {slide.bullets.length > 0 && !compact && (
                <div
                  className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-3 text-xs font-medium"
                  style={{
                    borderTop: `1px solid ${theme.border}`,
                    color: theme.text,
                  }}
                >
                  {slide.bullets.slice(0, 4).map((b, i) => (
                    <span key={i} className="inline-flex items-center gap-2">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: accent }}
                      />
                      {b}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {slide.imageUrls[0] ? (
              <div
                className="col-span-5 aspect-[4/3] overflow-hidden rounded-[6px]"
                style={{ backgroundColor: theme.altBg }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slide.imageUrls[0]}
                  alt={slide.title}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              slide.highlightStat &&
              !compact && (
                <div className="col-span-2 text-right">
                  <p
                    className="font-mono text-2xl font-bold tracking-tight tabular-nums"
                    style={{ color: accent }}
                  >
                    {slide.highlightStat}
                  </p>
                </div>
              )
            )}
          </div>

          <div
            className="flex items-center justify-between pt-2.5 text-[11px]"
            style={{
              borderTop: `1px solid ${theme.border}`,
              color: theme.muted,
            }}
          >
            <span>{slide.body || "Prepared by BUNJONGKID Studio"}</span>
            <span className="font-medium" style={{ color: theme.text }}>
              {clientName}
            </span>
          </div>
        </>
      )}

      {/* ================================================================== */}
      {/* 2. AGENDA — Swiss index table with crisp 1px row hairlines         */}
      {/* ================================================================== */}
      {slide.layout === "agenda" && (
        <>
          {chromeHeader}
          <div className="my-auto grid grid-cols-12 items-start gap-8 py-3">
            <div className="col-span-5 space-y-3">
              {slide.eyebrow && (
                <p className="text-xs font-medium" style={{ color: accent }}>
                  {slide.eyebrow}
                </p>
              )}
              <h2
                className={
                  compact
                    ? "text-xs font-bold"
                    : "text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-3xl"
                }
              >
                {slide.title}
              </h2>
              {slide.subtitle && !compact && (
                <p className="text-xs leading-relaxed sm:text-sm" style={{ color: theme.muted }}>
                  {slide.subtitle}
                </p>
              )}
              {slide.secondaryBullets.length > 0 && !compact && (
                <div
                  className="mt-4 pt-3 space-y-1.5"
                  style={{ borderTop: `1px solid ${theme.border}` }}
                >
                  <p className="text-xs font-semibold" style={{ color: accent }}>
                    {slide.secondaryTitle || "Objectives"}
                  </p>
                  {slide.secondaryBullets.slice(0, 3).map((sb, i) => (
                    <p key={i} className="text-xs leading-relaxed" style={{ color: theme.muted }}>
                      — {sb}
                    </p>
                  ))}
                </div>
              )}
            </div>

            <div className="col-span-7">
              {slide.bullets.slice(0, 6).map((b, i) => (
                <div
                  key={i}
                  className="flex items-baseline gap-4 py-2.5"
                  style={{
                    borderBottom: `1px solid ${theme.border}`,
                    borderTop: i === 0 ? `1px solid ${theme.border}` : undefined,
                  }}
                >
                  <span
                    className="w-7 shrink-0 font-mono text-xs font-semibold tabular-nums"
                    style={{ color: accent }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span
                    className={
                      compact
                        ? "truncate text-[7px]"
                        : "text-xs font-medium sm:text-base"
                    }
                  >
                    {b}
                  </span>
                </div>
              ))}
            </div>
          </div>
          {chromeFooter}
        </>
      )}

      {/* ================================================================== */}
      {/* 3. BIG IDEA — Manifesto headline + solid stat block + 3 rule cols  */}
      {/* ================================================================== */}
      {slide.layout === "big_idea" && (
        <>
          {chromeHeader}
          <div className="my-auto space-y-5 py-2">
            <div className="grid grid-cols-12 items-start gap-6">
              <div className="col-span-9 space-y-2.5">
                {slide.eyebrow && (
                  <p className="text-xs font-medium" style={{ color: accent }}>
                    {slide.eyebrow}
                  </p>
                )}
                <h2
                  className={
                    compact
                      ? "text-xs font-bold"
                      : "text-2xl font-bold leading-[1.15] tracking-[-0.025em] sm:text-4xl"
                  }
                >
                  {slide.title}
                </h2>
                {slide.subtitle && !compact && (
                  <p className="max-w-2xl text-xs leading-relaxed sm:text-base" style={{ color: theme.muted }}>
                    {slide.subtitle}
                  </p>
                )}
              </div>

              {slide.highlightStat && !compact && (
                <div
                  className="col-span-3 border-l-2 pl-4"
                  style={{ borderColor: accent }}
                >
                  <p
                    className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
                    style={{ color: accent }}
                  >
                    {slide.highlightStat}
                  </p>
                  <p className="mt-1 text-[11px]" style={{ color: theme.muted }}>
                    Target Impact
                  </p>
                </div>
              )}
            </div>

            {slide.body && !compact && (
              <p
                className="max-w-3xl text-xs leading-relaxed sm:text-sm"
                style={{ color: theme.text }}
              >
                {slide.body}
              </p>
            )}

            {slide.bullets.length > 0 && !compact && (
              <div className="grid grid-cols-3 gap-6 pt-2">
                {slide.bullets.slice(0, 3).map((b, i) => (
                  <div
                    key={i}
                    className="pt-3"
                    style={{ borderTop: `2px solid ${i === 0 ? accent : theme.border}` }}
                  >
                    <p
                      className="mb-1 font-mono text-[10px] font-semibold"
                      style={{ color: theme.muted }}
                    >
                      0{i + 1}
                    </p>
                    <p className="text-xs font-medium leading-snug sm:text-sm">
                      {b}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
          {chromeFooter}
        </>
      )}

      {/* ================================================================== */}
      {/* 4. TWO COLUMN — Clean architectural 50/50 split (no box-in-box)    */}
      {/* ================================================================== */}
      {slide.layout === "two_column" && (
        <>
          {chromeHeader}
          <div className="my-auto space-y-5 py-2">
            <div className="space-y-1">
              {slide.eyebrow && (
                <p className="text-xs font-medium" style={{ color: accent }}>
                  {slide.eyebrow}
                </p>
              )}
              <h2
                className={
                  compact
                    ? "text-xs font-bold"
                    : "text-xl font-bold tracking-[-0.02em] sm:text-3xl"
                }
              >
                {slide.title}
              </h2>
              {slide.subtitle && !compact && (
                <p className="text-xs sm:text-sm" style={{ color: theme.muted }}>
                  {slide.subtitle}
                </p>
              )}
            </div>

            <div
              className="grid grid-cols-2 gap-8 pt-4"
              style={{ borderTop: `1px solid ${theme.border}` }}
            >
              <div className="space-y-2.5">
                <p
                  className="text-xs font-semibold"
                  style={{ color: theme.muted }}
                >
                  01 · Strategy & Direction
                </p>
                <ul className="space-y-2 text-xs sm:text-sm">
                  {slide.bullets.slice(0, 5).map((b, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 leading-snug"
                    >
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: theme.muted }}
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className="space-y-2.5 pl-8"
                style={{ borderLeft: `1px solid ${theme.border}` }}
              >
                <p className="text-xs font-semibold" style={{ color: accent }}>
                  02 · {slide.secondaryTitle || "Deliverables"}
                </p>
                <ul className="space-y-2 text-xs sm:text-sm">
                  {slide.secondaryBullets.slice(0, 5).map((b, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 leading-snug"
                    >
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: accent }}
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          {chromeFooter}
        </>
      )}

      {/* ================================================================== */}
      {/* 5. MOODBOARD — Full-bleed contact sheet (zero caption under photo) */}
      {/* ================================================================== */}
      {slide.layout === "moodboard" && (
        <>
          {chromeHeader}
          <div className="my-auto grid grid-cols-12 items-stretch gap-6 py-2">
            <div className="col-span-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                {slide.eyebrow && (
                  <p className="text-xs font-medium" style={{ color: accent }}>
                    {slide.eyebrow}
                  </p>
                )}
                <h2
                  className={
                    compact
                      ? "text-xs font-bold"
                      : "text-xl font-bold leading-tight tracking-[-0.02em] sm:text-2xl"
                  }
                >
                  {slide.title}
                </h2>
                {slide.subtitle && !compact && (
                  <p className="text-xs leading-relaxed" style={{ color: theme.muted }}>
                    {slide.subtitle}
                  </p>
                )}
                {slide.body && !compact && (
                  <p className="pt-1 text-xs leading-relaxed" style={{ color: theme.text }}>
                    {slide.body}
                  </p>
                )}
              </div>

              {!compact && slide.secondaryBullets.length > 0 && (
                <div
                  className="pt-3 space-y-2"
                  style={{ borderTop: `1px solid ${theme.border}` }}
                >
                  <p className="text-[11px] font-medium" style={{ color: theme.muted }}>
                    {slide.secondaryTitle || "Palette"}
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {slide.secondaryBullets.slice(0, 4).map((hex, i) => (
                      <div key={i} className="space-y-1">
                        <div
                          className="h-7 w-full rounded-[4px]"
                          style={{
                            backgroundColor: hex.startsWith("#") ? hex : accent,
                            border: `1px solid ${theme.border}`,
                          }}
                        />
                        <p
                          className="truncate font-mono text-[9px]"
                          style={{ color: theme.muted }}
                        >
                          {hex}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="col-span-8 grid grid-cols-2 gap-1.5">
              {[0, 1, 2, 3].map((slotIdx) => {
                const imgUrl = slide.imageUrls[slotIdx];
                const swatch = slide.secondaryBullets[slotIdx]?.startsWith("#")
                  ? slide.secondaryBullets[slotIdx]
                  : theme.altBg;
                const keyword = slide.bullets[slotIdx] || `Reference 0${slotIdx + 1}`;
                return (
                  <div
                    key={slotIdx}
                    className="relative flex aspect-[16/10] items-end overflow-hidden rounded-[4px]"
                    style={{
                      backgroundColor: imgUrl ? theme.altBg : swatch,
                      border: `1px solid ${theme.border}`,
                    }}
                  >
                    {imgUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imgUrl}
                        alt={keyword}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      !compact && (
                        <div
                          className="w-full px-3 py-2 text-[11px] font-medium"
                          style={{
                            backgroundColor: theme.surface,
                            color: theme.text,
                          }}
                        >
                          {keyword}
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {chromeFooter}
        </>
      )}

      {/* ================================================================== */}
      {/* 6. TIMELINE — Connected horizontal rail with numbered nodes        */}
      {/* ================================================================== */}
      {slide.layout === "timeline" && (
        <>
          {chromeHeader}
          <div className="my-auto space-y-6 py-2">
            <div className="flex items-end justify-between gap-4">
              <div className="space-y-1">
                {slide.eyebrow && (
                  <p className="text-xs font-medium" style={{ color: accent }}>
                    {slide.eyebrow}
                  </p>
                )}
                <h2
                  className={
                    compact
                      ? "text-xs font-bold"
                      : "text-xl font-bold tracking-[-0.02em] sm:text-3xl"
                  }
                >
                  {slide.title}
                </h2>
              </div>
              {slide.highlightStat && !compact && (
                <span
                  className="font-mono text-sm font-semibold tabular-nums"
                  style={{ color: accent }}
                >
                  {slide.highlightStat}
                </span>
              )}
            </div>

            <div className="relative grid grid-cols-4 gap-5 pt-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[23px] left-0 right-0 h-[1px]"
                style={{ backgroundColor: theme.border }}
              />
              {slide.bullets.slice(0, 4).map((step, idx) => {
                const [head, detail] = step.split("—").map((s) => s.trim());
                return (
                  <div key={idx} className="relative space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="relative z-10 flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold text-white"
                        style={{ backgroundColor: accent }}
                      >
                        {idx + 1}
                      </span>
                      <span
                        className="font-mono text-[10px] font-medium"
                        style={{ color: theme.muted }}
                      >
                        Phase 0{idx + 1}
                      </span>
                    </div>
                    <p className="text-xs font-semibold leading-snug sm:text-sm">
                      {head}
                    </p>
                    {detail && !compact && (
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: theme.muted }}
                      >
                        {detail}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {chromeFooter}
        </>
      )}

      {/* ================================================================== */}
      {/* 7. PRICING — Architectural columns, 1 highlighted tier             */}
      {/* ================================================================== */}
      {slide.layout === "pricing" && (
        <>
          {chromeHeader}
          <div className="my-auto space-y-4 py-2">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="space-y-1">
                {slide.eyebrow && (
                  <p className="text-xs font-medium" style={{ color: accent }}>
                    {slide.eyebrow}
                  </p>
                )}
                <h2
                  className={
                    compact
                      ? "text-xs font-bold"
                      : "text-xl font-bold tracking-[-0.02em] sm:text-3xl"
                  }
                >
                  {slide.title}
                </h2>
              </div>
              {slide.subtitle && !compact && (
                <p className="text-xs" style={{ color: theme.muted }}>
                  {slide.subtitle}
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4">
              {slide.bullets.slice(0, 3).map((tier, idx) => {
                const [leftPart, scopePart] = tier.split("|").map((s) => s.trim());
                const [pkgName, pkgPrice] = (leftPart || "")
                  .split("·")
                  .map((s) => s.trim());
                const isFeatured = idx === 1;
                return (
                  <div
                    key={idx}
                    className="flex flex-col justify-between rounded-[8px] p-4 space-y-3"
                    style={{
                      backgroundColor: isFeatured ? theme.altBg : theme.surface,
                      border: `1px solid ${theme.border}`,
                      borderTop: `3px solid ${isFeatured ? accent : theme.border}`,
                    }}
                  >
                    <div className="space-y-1.5">
                      <p
                        className="text-xs font-semibold"
                        style={{ color: isFeatured ? accent : theme.muted }}
                      >
                        {pkgName || `Package ${idx + 1}`}
                      </p>
                      <p
                        className={
                          compact
                            ? "text-xs font-bold tabular-nums"
                            : "text-2xl font-bold tracking-tight tabular-nums sm:text-3xl"
                        }
                      >
                        {pkgPrice || "-"}
                      </p>
                    </div>
                    {scopePart && !compact && (
                      <p
                        className="pt-2.5 text-xs leading-relaxed"
                        style={{
                          borderTop: `1px solid ${theme.border}`,
                          color: theme.text,
                        }}
                      >
                        {scopePart}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {slide.body && !compact && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px]"
                style={{
                  borderTop: `1px solid ${theme.border}`,
                  color: theme.muted,
                }}
              >
                <span>{slide.body}</span>
                {slide.secondaryBullets[0] && (
                  <span className="font-medium" style={{ color: theme.text }}>
                    {slide.secondaryBullets.join(" · ")}
                  </span>
                )}
              </div>
            )}
          </div>
          {chromeFooter}
        </>
      )}

      {/* ================================================================== */}
      {/* 8. THANK YOU — Calm editorial closing statement                    */}
      {/* ================================================================== */}
      {slide.layout === "thank_you" && (
        <>
          {chromeHeader}
          <div className="my-auto grid grid-cols-12 items-end gap-8 py-4">
            <div className="col-span-8 space-y-3">
              <p className="text-xs font-medium" style={{ color: accent }}>
                {slide.eyebrow || "Thank You"}
              </p>
              <h2
                className={
                  compact
                    ? "text-sm font-bold"
                    : "text-3xl font-bold leading-[1.1] tracking-[-0.025em] sm:text-5xl"
                }
              >
                {slide.title}
              </h2>
              {slide.subtitle && !compact && (
                <p className="text-sm sm:text-base" style={{ color: theme.muted }}>
                  {slide.subtitle}
                </p>
              )}
              {slide.body && !compact && (
                <p className="pt-3 text-xs font-medium sm:text-sm" style={{ color: accent }}>
                  {slide.body}
                </p>
              )}
            </div>

            {slide.bullets.length > 0 && !compact && (
              <div
                className="col-span-4 space-y-2 border-l pl-5"
                style={{ borderColor: theme.border }}
              >
                <p className="text-xs font-semibold" style={{ color: theme.muted }}>
                  Next Steps
                </p>
                {slide.bullets.slice(0, 3).map((b, i) => (
                  <p key={i} className="text-xs leading-relaxed">
                    0{i + 1}. {b}
                  </p>
                ))}
              </div>
            )}
          </div>
          {chromeFooter}
        </>
      )}
    </div>
  );
}
