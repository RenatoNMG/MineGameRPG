/*
 * MOTOR 3D — WebGL2 puro, sem biblioteca. Desenha malhas repetidas (instâncias) com sol, sombra, luzes de fogo e neblina.
 * Não conhece o jogo. Eixos: x para leste, y para cima, z para o sul, na mesma unidade do mundo (32 por tile).
 * Vértice (28 bytes): posição, normal + camada da textura, cor + brilho próprio, uv.
 * Instância (20 floats): matriz 3×4, cor + opacidade, [brilho, balanço ao vento, clarão, livre].
 */
import { LAYERS, patternImages } from "./patterns.js";

export const STRIDE = 28; const INST = 20; export const MAX_LIGHTS = 14;

/* ---------- Matrizes (colunas) ---------- */
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let v = 0; for (let k = 0; k < 4; k++) v += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = v; } return o; };
export const perspective = (f, aspect, n, z) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0]); };
export const ortho = (w, h, n, z) => new Float32Array([2 / w, 0, 0, 0, 0, 2 / h, 0, 0, 0, 0, -2 / (z - n), 0, 0, 0, -(z + n) / (z - n), 1]);
const norm = (v) => { const n = Math.hypot(...v) || 1; return v.map((q) => q / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function lookAt(eye, at, up = [0, 1, 0]) {
  const z = norm([eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]]); const x = norm(cross(up, z)); const y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

const VS_COMMON = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aUv;
layout(location=4) in vec4 m0; layout(location=5) in vec4 m1; layout(location=6) in vec4 m2; layout(location=7) in vec4 iCol; layout(location=8) in vec4 iFx;
uniform float uTime;
vec3 place() {
  vec4 p = vec4(aPos, 1.0); vec3 w = vec3(dot(m0, p), dot(m1, p), dot(m2, p));
  float k = iFx.y * max(0.0, aPos.y) * 0.02; w.x += sin(uTime * 1.5 + m0.w * 0.02 + m2.w * 0.013) * k; w.z += cos(uTime * 1.1 + m0.w * 0.015) * k * 0.5;
  return w;
}`;
const VS = `${VS_COMMON}
uniform mat4 uVP; uniform mat4 uSun;
out vec3 vPos; out vec3 vNor; out vec4 vCol; out vec4 vTint; out vec2 vUv; out vec4 vSun; flat out float vLayer; flat out vec2 vFx;
void main() {
  vec3 w = place(); vPos = w; vNor = vec3(dot(m0.xyz, aNor.xyz), dot(m1.xyz, aNor.xyz), dot(m2.xyz, aNor.xyz));
  vCol = aCol; vTint = iCol; vUv = aUv; vLayer = floor(aNor.w * 127.0 + 0.5); vFx = iFx.xz; vSun = uSun * vec4(w, 1.0); gl_Position = uVP * vec4(w, 1.0);
}`;
const DITHER = `
float bayer(vec2 p) { ivec2 q = ivec2(p) & 3; int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return (float(m[q.y * 4 + q.x]) + 0.5) / 16.0; }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow; precision mediump sampler2DArray;
in vec3 vPos; in vec3 vNor; in vec4 vCol; in vec4 vTint; in vec2 vUv; in vec4 vSun; flat in float vLayer; flat in vec2 vFx;
uniform sampler2DArray uPat; uniform sampler2D uGround; uniform sampler2DShadow uShadow;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uEarth; uniform vec3 uFog; uniform vec4 uEye; uniform vec2 uFogAt;
uniform float uTime; uniform float uShade; uniform float uTexel; uniform bool uBlend; uniform int uLights; uniform vec4 uL[${MAX_LIGHTS}]; uniform vec4 uLC[${MAX_LIGHTS}];
out vec4 color;${DITHER}
float shadow(float nl) {
  vec3 p = vSun.xyz * 0.5 + 0.5; if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  p.z -= 0.0009 + 0.0016 * (1.0 - nl); float s = 0.0;
  s += texture(uShadow, p + vec3(-0.6, -0.3, 0.0) * uTexel); s += texture(uShadow, p + vec3(0.6, 0.3, 0.0) * uTexel);
  s += texture(uShadow, p + vec3(-0.3, 0.6, 0.0) * uTexel); s += texture(uShadow, p + vec3(0.3, -0.6, 0.0) * uTexel);
  vec2 e = min(p.xy, 1.0 - p.xy); return mix(1.0, s * 0.25, clamp(min(e.x, e.y) * 12.0, 0.0, 1.0));
}
void main() {
  if (!uBlend && vTint.a < 0.99 && vTint.a < bayer(gl_FragCoord.xy)) discard;
  vec3 n = normalize(vNor); vec3 base; float glow = (1.0 - vCol.a) * vFx.x; vec3 extra = vec3(0.0);
  if (vLayer > 99.5) {
    vec2 uv = vUv; bool water = vLayer > 100.5;
    if (water) uv += vec2(sin(uTime * 0.9 + vPos.z * 0.09), cos(uTime * 0.7 + vPos.x * 0.08)) * 0.00035;
    base = texture(uGround, uv).rgb * vCol.rgb;
    if (water) {
      vec2 q = floor(vPos.xz / vec2(4.0, 2.0)); float a = sin(q.x * 0.61 + q.y * 0.23 + uTime * 0.9) * sin(q.y * 0.83 - q.x * 0.12 + uTime * 0.7) + 0.5 * sin(q.x * 0.19 - q.y * 0.37 + uTime * 0.5);
      n = normalize(vec3(cos(vPos.x * 0.11 + uTime * 1.3) * 0.10, 1.0, cos(vPos.z * 0.16 - uTime * 1.7) * 0.12));
      vec3 v = normalize(uEye.xyz - vPos); vec3 h = normalize(v + uSunDir); extra = uSunCol * pow(max(dot(n, h), 0.0), 90.0) * 0.55 + uFog * pow(1.0 - max(dot(v, n), 0.0), 3.0) * 0.45;
      base += vec3(0.10, 0.16, 0.18) * step(1.12, a);
    }
  } else { base = vCol.rgb; if (vLayer > 0.5) base *= texture(uPat, vec3(vUv, vLayer)).rgb * 1.25; base *= vTint.rgb; }
  float nl = max(dot(n, uSunDir), 0.0); vec3 light = mix(uEarth, uSky, n.y * 0.5 + 0.5) + uSunCol * nl * mix(1.0, shadow(nl), uShade);
  for (int i = 0; i < uLights; i++) { vec3 d = uL[i].xyz - vPos; float r = length(d); float k = clamp(1.0 - r / uL[i].w, 0.0, 1.0); light += uLC[i].rgb * k * k * (0.45 + 0.55 * max(dot(n, d / max(r, 1.0)), 0.0)); }
  vec3 c = base * light + extra; c = mix(c, vCol.rgb * vTint.rgb * 1.12, glow); c = mix(c, vec3(1.0), vFx.y);
  float f = clamp((distance(uEye.xyz, vPos) - uFogAt.x) / uFogAt.y, 0.0, 1.0); c = mix(c, uFog, f * f * (1.0 - glow * 0.7));
  color = vec4(c, uBlend ? vTint.a : 1.0);
}`;
const VS_SHADOW = `${VS_COMMON}
uniform mat4 uSun; flat out float vA; void main() { vA = iCol.a; gl_Position = uSun * vec4(place(), 1.0); }`;
const FS_SHADOW = `#version 300 es
precision highp float; precision highp int; flat in float vA;${DITHER}
void main() { if (vA < bayer(gl_FragCoord.xy)) discard; }`;

/* Céu: do horizonte (cor da neblina) ao alto, com sol ou lua, estrelas e nuvens em blocos. */
const VS_SKY = `#version 300 es
out vec2 vP; void main() { vP = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(vP, 0.0, 1.0); }`;
const FS_SKY = `#version 300 es
precision highp float; in vec2 vP; uniform vec3 uR; uniform vec3 uU; uniform vec3 uF; uniform vec3 uTop; uniform vec3 uFog; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uMood; out vec4 color;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec3 d = normalize(uF + uR * vP.x + uU * vP.y); float y = max(d.y, 0.0); vec3 c = mix(uFog, uTop, pow(clamp(y * 1.7, 0.0, 1.0), 0.7)); float night = uMood.x;
  if (night > 0.3 && d.y > 0.02) { vec2 g = vec2(atan(d.x, d.z) * 70.0, d.y * 90.0); vec2 q = floor(g); float s = h21(q); vec2 e = abs(fract(g) - 0.5); if (s > 0.972 && max(e.x, e.y) < 0.18) c += vec3(0.9, 0.93, 1.0) * (night - 0.3) * (0.4 + 0.6 * h21(q + 7.0)) * smoothstep(0.02, 0.2, d.y); }
  float a = dot(d, uSunDir); vec3 disc = uMood.y > 0.5 ? vec3(0.93, 0.95, 1.0) : vec3(1.0, 0.93, 0.72); c += uSunCol * pow(max(a, 0.0), 24.0) * 0.32; c = mix(c, disc, smoothstep(0.9975, 0.998, a));
  if (d.y > 0.03) { vec2 p = d.xz / (d.y + 0.12); p = floor((p * 2.2 + vec2(uMood.z * 0.012, 0.0)) * 7.0) / 7.0; float n = soft(p) * 0.65 + soft(p * 2.7 + 9.0) * 0.35; float k = smoothstep(0.56, 0.6, n) * smoothstep(0.03, 0.2, d.y) * 0.6; c = mix(c, mix(vec3(0.97, 0.98, 1.0), vec3(0.10, 0.13, 0.22), night) * (0.75 + 0.25 * uSunCol), k); }
  color = vec4(c, 1.0);
}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name.replace("[0]", "")] = gl.getUniformLocation(p, name); }
  return { p, u };
}

/** Malha na placa de vídeo, com a lista de instâncias do quadro. */
class Batch {
  constructor(gl, geo) {
    this.gl = gl; this.count = geo.count; this.n = 0; this.ghosts = 0; this.data = new Float32Array(INST * 8); this.flat = !!geo.flat;
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, geo.data, gl.STATIC_DRAW);
    const at = (i, n, type, nor, off, stride, div) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, nor, stride, off); gl.vertexAttribDivisor(i, div); };
    at(0, 3, gl.FLOAT, false, 0, STRIDE, 0); at(1, 4, gl.BYTE, true, 12, STRIDE, 0); at(2, 4, gl.UNSIGNED_BYTE, true, 16, STRIDE, 0); at(3, 2, gl.FLOAT, false, 20, STRIDE, 0);
    this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo); for (let i = 0; i < 5; i++) at(4 + i, 4, gl.FLOAT, false, i * 16, INST * 4, 1);
    gl.bindVertexArray(null);
  }
  push(m, r, g, b, a, glow, sway, flash) {
    if ((this.n + 1) * INST > this.data.length) { const d = new Float32Array(this.data.length * 2); d.set(this.data); this.data = d; }
    const d = this.data; let i = this.n++ * INST; for (let k = 0; k < 12; k++) d[i++] = m[k];
    d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a; d[i++] = glow; d[i++] = sway; d[i++] = flash; d[i] = 0;
  }
  upload() { const { gl } = this; gl.bindBuffer(gl.ARRAY_BUFFER, this.ibo); gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.n * INST), gl.DYNAMIC_DRAW); }
  free() { const { gl } = this; gl.deleteBuffer(this.vbo); gl.deleteBuffer(this.ibo); gl.deleteVertexArray(this.vao); }
}

export class Engine {
  constructor(canvas, soft = false) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !soft });
    if (!gl) throw new Error("WebGL2 indisponível");
    this.gl = gl; this.canvas = canvas; this.lost = false; this.shadowSize = 2048; this.build();
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.lost = false; this.build(); this.onRestore?.(); });
  }
  build() {
    const { gl } = this; this.batches = new Map(); this.solid = []; this.lights = []; this.ground = null;
    this.main = program(gl, VS, FS); this.cast = program(gl, VS_SHADOW, FS_SHADOW); this.dome = program(gl, VS_SKY, FS_SKY);
    this.pat = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pat); const size = 16;
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 5, gl.RGBA8, size, size, LAYERS.length);
    patternImages(size).forEach((img, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, img));
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.shadowTex = gl.createTexture(); this.shadowFbo = gl.createFramebuffer(); this.setShadow(this.shadowSize);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  }
  setShadow(size) {
    const { gl } = this; this.shadowSize = size; gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Pintura do chão inteiro. `parts`: só os retângulos que mudaram. */
  setGround(canvas, parts = null) {
    const { gl } = this; const fresh = !this.ground || !parts; if (!this.ground) this.ground = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ground);
    if (fresh) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else { const c = canvas.getContext("2d"); for (const [x, y, w, h] of parts) gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, c.getImageData(x, y, w, h)); }
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** Malha pelo nome; `make` só roda na primeira vez. */
  batch(key, make) { let b = this.batches.get(key); if (!b) { b = new Batch(this.gl, make()); this.batches.set(key, b); } return b; }
  drop(key) { const b = this.batches.get(key); if (b) { b.free(); this.batches.delete(key); } }
  begin() { for (const b of this.batches.values()) b.n = 0; this.lights.length = 0; }
  light(x, y, z, r, c, k) { this.lights.push([x, y, z, r, c, k]); }

  end(env) {
    const { gl } = this; if (this.lost) return; const list = []; this.drawn = 0; this.tris = 0;
    for (const [key, b] of this.batches) if (b.n) { b.upload(); list.push([key[0] === "~", b, key[1] === "+"]); this.drawn += b.n; this.tris += (b.n * b.count) / 3; }
    // Sombra vista do sol.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo); gl.viewport(0, 0, this.shadowSize, this.shadowSize); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (env.shade > 0.02) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.useProgram(this.cast.p); gl.uniformMatrix4fv(this.cast.u.uSun, false, env.sunVP); gl.uniform1f(this.cast.u.uTime, env.time); for (const [soft, b, whole] of list) if ((!soft || whole) && !b.flat) { gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, b.count, b.n); } gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(...env.fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (env.dome) {
      const { V, t, a, top, night, moon } = env.dome; const { p, u } = this.dome; gl.useProgram(p); gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST); gl.uniform3f(u.uR, V[0] * t * a, V[4] * t * a, V[8] * t * a); gl.uniform3f(u.uU, V[1] * t, V[5] * t, V[9] * t); gl.uniform3f(u.uF, -V[2], -V[6], -V[10]);
      gl.uniform3fv(u.uTop, top); gl.uniform3fv(u.uFog, env.fog); gl.uniform3fv(u.uSunDir, env.sunDir); gl.uniform3fv(u.uSunCol, env.sunCol); gl.uniform3f(u.uMood, night, moon, env.time); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    }
    const { p, u } = this.main; gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.pat); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ground); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(u.uPat, 0); gl.uniform1i(u.uGround, 1); gl.uniform1i(u.uShadow, 2);
    gl.uniformMatrix4fv(u.uVP, false, env.vp); gl.uniformMatrix4fv(u.uSun, false, env.sunVP); gl.uniform3fv(u.uSunDir, env.sunDir); gl.uniform3fv(u.uSunCol, env.sunCol); gl.uniform3fv(u.uSky, env.sky); gl.uniform3fv(u.uEarth, env.earth); gl.uniform3fv(u.uFog, env.fog);
    gl.uniform4f(u.uEye, ...env.eye, 1); gl.uniform2f(u.uFogAt, ...env.fogAt); gl.uniform1f(u.uTime, env.time); gl.uniform1f(u.uShade, env.shade); gl.uniform1f(u.uTexel, 1 / this.shadowSize);
    const L = this.lights.sort((a, b) => Math.hypot(a[0] - env.at[0], a[2] - env.at[2]) - a[3] - Math.hypot(b[0] - env.at[0], b[2] - env.at[2]) + b[3]).slice(0, MAX_LIGHTS);
    gl.uniform1i(u.uLights, L.length); if (L.length) { gl.uniform4fv(u.uL, L.flatMap((l) => l.slice(0, 4))); gl.uniform4fv(u.uLC, L.flatMap((l) => [...l[4].map((v) => v * l[5]), 1])); }
    gl.uniform1i(u.uBlend, 0); for (const [soft, b] of list) if (!soft) { gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, b.count, b.n); }
    gl.uniform1i(u.uBlend, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    // "~+": corpo inteiro translúcido. Marca a profundidade antes, para só a face da frente aparecer.
    for (const [soft, b, whole] of list) if (soft) { gl.bindVertexArray(b.vao); if (whole) { gl.colorMask(false, false, false, false); gl.depthMask(true); gl.drawArraysInstanced(gl.TRIANGLES, 0, b.count, b.n); gl.colorMask(true, true, true, true); gl.depthMask(false); } gl.drawArraysInstanced(gl.TRIANGLES, 0, b.count, b.n); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
  }
  destroy() { for (const b of this.batches.values()) b.free(); this.batches.clear(); this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
