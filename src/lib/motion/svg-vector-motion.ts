/**
 * Inline SVG Vector Motion Engine for HyperFrames (HTML + GSAP 3.15).
 *
 * When a brand logo is a true vector `.svg`, this engine embeds the sanitized
 * inline <svg> directly into the stage and animates EVERY internal <path>,
 * <circle>, <rect>, <polygon>, <polyline>, <ellipse>, and <line>:
 *   1. True Trim Paths (wireframe stroke draw-on via getTotalLength() -> solid fill)
 *   2. Part-by-Part Stagger Assembly (pieces spring together from scattered offsets)
 *   3. Ultra-crisp 400% Macro Vector Wireframe Pan (never pixelates!)
 */

export function sanitizeInlineLogoSvg(
  rawSvg: string,
  svgId: string,
  forceLightOnDark = true
): string | null {
  if (!rawSvg || !/<svg\b/i.test(rawSvg)) return null;
  // Skip raster-wrapped SVGs created for PNGs
  if (/<image\b/i.test(rawSvg) && !/<(path|circle|rect|polygon|ellipse)\b/i.test(rawSvg)) {
    return null;
  }

  let clean = rawSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .trim();

  // Ensure the root <svg> has our id, 100% responsive sizing, and overflow:visible
  clean = clean.replace(/<svg\b([^>]*)>/i, (_, attrs: string) => {
    const cleanedAttrs = attrs
      .replace(/\s(id|width|height|style)=("[^"]*"|'[^']*')/gi, "")
      .trim();
    const colorRule = forceLightOnDark ? "color:#FFFFFF;" : "";
    return `<svg id="${svgId}" ${cleanedAttrs} preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%;overflow:visible;${colorRule}">`;
  });

  if (forceLightOnDark) {
    // Ensure dark fills become crisp white on dark WebGL backgrounds while keeping transparent/none intact
    clean = clean.replace(
      /\bfill=(["'])(#000|#000000|#111|#111316|#1a1a1a|#222|black|rgb\(\s*0\s*,\s*0\s*,\s*0\s*\))\1/gi,
      'fill="#FFFFFF"'
    );
  }

  return clean;
}

/**
 * Generates HTML + deterministic GSAP JS for TRUE After Effects Trim Paths:
 * draws every vector path of the logo in glowing accent/white wireframe, then fills smoothly.
 */
export function renderSvgTrimPathsLogo(params: {
  id: string;
  rawSvg: string;
  widthPx: number;
  heightPx: number;
  accentHex: string;
  strokeHex?: string;
}): { html: string; js: string } | null {
  const svgId = `${params.id}-svg`;
  const inlineSvg = sanitizeInlineLogoSvg(params.rawSvg, svgId, true);
  if (!inlineSvg) return null;

  const strokeHex = params.strokeHex || params.accentHex || "#FFFFFF";
  const html = `
    <div id="${params.id}-wrap" style="perspective:1200px;width:${params.widthPx}px;height:${params.heightPx}px;display:flex;align-items:center;justify-content:center;">
      <div id="${params.id}-inner" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 20px 44px rgba(0,0,0,0.48));">
        ${inlineSvg}
      </div>
    </div>
  `;

  const js = `
    (function () {
      const svg = document.getElementById("${svgId}");
      if (!svg) return;
      const shapes = Array.from(svg.querySelectorAll("path, circle, rect, polygon, polyline, ellipse, line"));
      if (shapes.length === 0) return;

      tl.fromTo("#${params.id}-inner", { scale: 1.16, rotateY: -24, opacity: 0.2 }, { scale: 1, rotateY: 0, opacity: 1, duration: d * 0.85, ease: "expo.out" }, s);

      const maxStagger = Math.min(0.032, (d * 0.35) / Math.max(1, shapes.length));
      shapes.forEach(function (el, idx) {
        let len = 320;
        try {
          if (typeof el.getTotalLength === "function") {
            len = Math.max(24, el.getTotalLength());
          }
        } catch (e) {}
        const origFill = el.getAttribute("fill") || "#FFFFFF";
        if (origFill === "none") {
          el.style.stroke = "${strokeHex}";
        } else {
          if (!el.getAttribute("fill")) el.setAttribute("fill", "#FFFFFF");
          el.style.stroke = "${strokeHex}";
          el.style.strokeWidth = "2.2px";
          el.style.vectorEffect = "non-scaling-stroke";
        }
        el.style.strokeDasharray = String(len);
        el.style.strokeDashoffset = String(len);

        const itemStart = s + idx * maxStagger;
        // Phase 1: True Trim Paths Wireframe Draw-On
        tl.fromTo(el, { strokeDashoffset: len, fillOpacity: 0, strokeOpacity: 1 }, { strokeDashoffset: 0, duration: d * 0.52, ease: "power2.inOut" }, itemStart);
        // Phase 2: Crisp Solid Fill Reveal & Stroke Dissolve
        if (origFill !== "none") {
          tl.to(el, { fillOpacity: 1, strokeOpacity: 0, duration: d * 0.34, ease: "expo.out" }, itemStart + d * 0.42);
        }
      });
    })();
  `;

  return { html, js };
}

/**
 * Generates HTML + deterministic GSAP JS for Part-by-Part Kinetic Vector Assembly:
 * every individual shape inside the SVG springs into place from scattered 3D offsets!
 */
export function renderSvgPartAssemblyLogo(params: {
  id: string;
  rawSvg: string;
  widthPx: number;
  heightPx: number;
}): { html: string; js: string } | null {
  const svgId = `${params.id}-svg`;
  const inlineSvg = sanitizeInlineLogoSvg(params.rawSvg, svgId, true);
  if (!inlineSvg) return null;

  const html = `
    <div id="${params.id}-wrap" style="width:${params.widthPx}px;height:${params.heightPx}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 24px 50px rgba(0,0,0,0.5));">
      ${inlineSvg}
    </div>
  `;

  const js = `
    (function () {
      const svg = document.getElementById("${svgId}");
      if (!svg) return;
      const shapes = Array.from(svg.querySelectorAll("path, circle, rect, polygon, polyline, ellipse, line"));
      if (shapes.length === 0) return;

      const step = Math.min(0.025, (d * 0.32) / Math.max(1, shapes.length));
      shapes.forEach(function (el, idx) {
        if (!el.getAttribute("fill")) el.setAttribute("fill", "#FFFFFF");
        const dirX = idx % 2 === 0 ? 1 : -1;
        const dirY = idx % 3 === 0 ? -1 : 1;
        const dist = 42 + (idx % 5) * 18;
        const rot = dirX * (14 + (idx % 4) * 8);
        tl.fromTo(
          el,
          { x: dirX * dist, y: dirY * dist * 0.7, rotation: rot, scale: 0.35, opacity: 0, transformOrigin: "50% 50%" },
          { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, duration: d * 0.56, ease: "back.out(1.65)" },
          s + d * 0.14 + idx * step
        );
      });
    })();
  `;

  return { html, js };
}
