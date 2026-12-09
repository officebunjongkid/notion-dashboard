/**
 * Deterministic 60fps WebGL GLSL Shader Engine for HyperFrames (HTML + GSAP).
 *
 * Renders GPU-accelerated domain-warped fluid silk, volumetric caustics, and aurora
 * lighting driven strictly by GSAP timeline time `t` so Live Preview scrubbing
 * and Chromium frame-by-frame 60fps MP4 capture are 100% frame-accurate.
 */

function hexToNormRgb(hex: string): [number, number, number] {
  const clean = (hex || "#111316").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16) || 0;
  return [
    Number((((num >> 16) & 255) / 255).toFixed(4)),
    Number((((num >> 8) & 255) / 255).toFixed(4)),
    Number(((num & 255) / 255).toFixed(4)),
  ];
}

export interface WebGlShaderConfig {
  canvasId: string;
  primaryHex: string;
  accentHex: string;
  secondaryHex: string;
  darkHex: string;
  style: "liquid-silk" | "volumetric-aurora" | "iridescent-chrome";
}

/**
 * Generates self-contained WebGL1/2 shader setup + a global `window.__renderWebGl_<id>(timeSec)`
 * function that GSAP calls deterministically on every frame & seek.
 */
export function buildWebGlShaderScript(cfg: WebGlShaderConfig): string {
  const [r1, g1, b1] = hexToNormRgb(cfg.darkHex);
  const [r2, g2, b2] = hexToNormRgb(cfg.primaryHex);
  const [r3, g3, b3] = hexToNormRgb(cfg.accentHex);
  const [r4, g4, b4] = hexToNormRgb(cfg.secondaryHex);
  const modeNum =
    cfg.style === "volumetric-aurora"
      ? 1.0
      : cfg.style === "iridescent-chrome"
      ? 2.0
      : 0.0;
  const safeId = cfg.canvasId.replace(/[^a-zA-Z0-9_]/g, "_");

  return `
  (function () {
    const canvas = document.getElementById("${cfg.canvasId}");
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: true, preserveDrawingBuffer: true });
    if (!gl) return;

    const vsSrc = \`
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() {
        v_uv = a_pos * 0.5 + 0.5;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    \`;

    const fsSrc = \`
      precision highp float;
      varying vec2 v_uv;
      uniform float u_time;
      uniform vec2 u_res;
      uniform vec3 u_cDark;
      uniform vec3 u_cPrim;
      uniform vec3 u_cAcc;
      uniform vec3 u_cSec;
      uniform float u_mode;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = v_uv;
        vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
        float t = u_time * 0.42;

        // Domain-warped FBM liquid flow (Cinema 4D / Red Giant style)
        vec2 q = vec2(
          fbm(p * 1.5 + vec2(t * 0.45, -t * 0.3)),
          fbm(p * 1.5 + vec2(-t * 0.35, t * 0.5) + vec2(5.2, 1.3))
        );
        vec2 r = vec2(
          fbm(p * 1.8 + 2.4 * q + vec2(1.7, 9.2) + 0.32 * t),
          fbm(p * 1.8 + 2.4 * q + vec2(8.3, 2.8) - 0.28 * t)
        );
        float f = fbm(p * 1.7 + 2.6 * r);

        // Specular ridge highlights for tactile 3D liquid depth
        float ridge = pow(clamp(1.0 - abs(f * 2.0 - 1.0), 0.0, 1.0), 3.2);
        float sheen = smoothstep(0.62, 0.95, f + ridge * 0.35);

        vec3 col = mix(u_cDark, u_cPrim, smoothstep(0.15, 0.72, f));
        col = mix(col, u_cSec, smoothstep(0.35, 0.85, length(q)));
        col = mix(col, u_cAcc, smoothstep(0.42, 0.92, r.x * 0.6 + ridge * 0.65));

        if (u_mode > 0.5 && u_mode < 1.5) {
          // Volumetric Aurora god-rays
          float ray = sin((p.x * 3.2 + p.y * 1.4) + t * 1.8 + f * 4.0) * 0.5 + 0.5;
          float beam = pow(ray, 4.0) * exp(-abs(p.y) * 1.6);
          col += u_cAcc * beam * 0.55 + vec3(0.95, 0.97, 1.0) * sheen * 0.22;
        } else if (u_mode >= 1.5) {
          // Iridescent Chrome prism reflections
          vec3 prism = 0.5 + 0.5 * cos(6.28318 * (f * 1.4 + t * 0.35 + vec3(0.0, 0.33, 0.67)));
          col = mix(col, prism, 0.32 * ridge);
          col += vec3(1.0) * pow(ridge, 2.4) * 0.42;
        } else {
          // Liquid Silk volumetric highlight
          col += u_cAcc * pow(ridge, 2.2) * 0.35 + vec3(1.0, 0.98, 0.95) * sheen * 0.14;
        }

        // Subtle optical vignette + filmic grain
        float vig = smoothstep(1.35, 0.25, length(p));
        col *= (0.72 + 0.28 * vig);
        float gr = (hash(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) * 0.03;
        col += gr;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    \`;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, "u_time");
    const uRes = gl.getUniformLocation(prog, "u_res");
    gl.uniform3f(gl.getUniformLocation(prog, "u_cDark"), ${r1}, ${g1}, ${b1});
    gl.uniform3f(gl.getUniformLocation(prog, "u_cPrim"), ${r2}, ${g2}, ${b2});
    gl.uniform3f(gl.getUniformLocation(prog, "u_cAcc"), ${r3}, ${g3}, ${b3});
    gl.uniform3f(gl.getUniformLocation(prog, "u_cSec"), ${r4}, ${g4}, ${b4});
    gl.uniform1f(gl.getUniformLocation(prog, "u_mode"), ${modeNum.toFixed(1)});

    window["__renderWebGl_${safeId}"] = function (timeSec) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, Number(timeSec) || 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    window["__renderWebGl_${safeId}"](0);
  })();
  `;
}

/**
 * Renders a TRUE 3D-Extruded Logo with 7 stacked Z-depth slices, metallic specular rim,
 * and alpha-masked liquid light sweep. Works on ANY transparent PNG/SVG brand logo!
 */
export function render3DExtrudedLogoHtml(params: {
  id: string;
  logoToken: string;
  widthPx: number;
  heightPx: number;
  accentHex: string;
  isDarkBg?: boolean;
}): string {
  const { id, logoToken, widthPx, heightPx, accentHex } = params;
  const layers = 7;
  const maskCss = `-webkit-mask-image:url('${logoToken}');mask-image:url('${logoToken}');-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center;`;

  const depthSlices = Array.from({ length: layers })
    .map((_, idx) => {
      const z = -((layers - idx) * 3.5);
      const shade = idx === 0 ? accentHex : `rgba(255,255,255,${(0.12 + idx * 0.045).toFixed(2)})`;
      return `<div style="position:absolute;inset:0;${maskCss}background:${shade};transform:translateZ(${z}px);"></div>`;
    })
    .join("");

  return `
    <div id="${id}-stage" style="perspective:1200px;display:flex;align-items:center;justify-content:center;">
      <div id="${id}-cube" style="position:relative;width:${widthPx}px;height:${heightPx}px;transform-style:preserve-3d;filter:drop-shadow(0 28px 48px rgba(0,0,0,0.52));">
        ${depthSlices}
        <!-- Crisp Front Face -->
        <img src="${logoToken}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transform:translateZ(2px);" alt="">
        <!-- Specular Light Sweep masked strictly inside logo silhouette -->
        <div style="position:absolute;inset:0;${maskCss}transform:translateZ(4px);pointer-events:none;overflow:hidden;">
          <div id="${id}-glint" style="position:absolute;top:-30%;bottom:-30%;left:-60%;width:50%;background:linear-gradient(110deg, transparent 0%, rgba(255,255,255,0.92) 50%, transparent 100%);"></div>
        </div>
      </div>
    </div>
  `;
}
