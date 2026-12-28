// 회전하는 구면 위의 2차원 비압축성 흐름. 이 파일 하나가 계산(Web Worker, node)과 화면(페이지)을 모두 맡습니다.
// 절대 와도 q = ζ + 2Ω sinθ 를 흐름을 따라 옮기고, ∇²ψ = ζ 를 풀어 속도를 얻습니다. 반지름 1, x는 경도 λ, y는 위도 θ.
const PLANET = { N: 512, M: 256, DT: .012, OMEGA: 26, U: 1, RELAX: .08, DRAG: .005 };
function planet(opt = {}) {
  const { N, M, DT, OMEGA, U, RELAX, DRAG } = { ...PLANET, ...opt }, n = N * M, dl = 2 * Math.PI / N, dt = Math.PI / M, F = () => new Float32Array(n), D = k => new Float64Array(k);
  const lat = Array.from({ length: M }, (_, j) => -Math.PI / 2 + (j + .5) * dt), cs = lat.map(Math.cos), sn = lat.map(Math.sin), cl = D(N), sl = D(N); for (let i = 0; i < N; i++) { cl[i] = Math.cos((i + .5) * dl); sl[i] = Math.sin((i + .5) * dl); }
  // 띠를 만드는 제트류: 적도의 강한 동풍류와 위도마다 방향이 바뀌는 흐름
  const jet = t => U * (1.25 * Math.exp(-((t / .15) ** 2)) + .85 * Math.cos(13 * Math.abs(t) + .35) * Math.exp(-((t / 1.0) ** 4)) * (1 - Math.exp(-((t / .17) ** 2)))) * Math.cos(t);
  const wind = lat.map(t => -(jet(t + 1e-4) * Math.cos(t + 1e-4) - jet(t - 1e-4) * Math.cos(t - 1e-4)) / 2e-4 / Math.cos(t)), f = sn.map(s => 2 * OMEGA * s);
  let q = F(), q2 = F(); const psi = F(), vx = F(), vy = F(), vz = F(), ax = F(), ay = F(), az = F(), q0 = F(), re = D(n), im = D(n);
  const rev = new Uint16Array(N), bits = Math.log2(N), wc = D(N / 2), ws = D(N / 2); for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= (i >> b & 1) << (bits - 1 - b); rev[i] = r; } for (let i = 0; i < N / 2; i++) { wc[i] = Math.cos(2 * Math.PI * i / N); ws[i] = Math.sin(2 * Math.PI * i / N); }
  function fft(o, sign) {
    for (let i = 0; i < N; i++) { const r = rev[i]; if (r > i) { let t = re[o + i]; re[o + i] = re[o + r]; re[o + r] = t; t = im[o + i]; im[o + i] = im[o + r]; im[o + r] = t; } }
    for (let h = 1, s = N / 2; h < N; h *= 2, s /= 2) for (let k = 0; k < h; k++) { const c = wc[k * s], d = sign * ws[k * s]; for (let a = o + k; a < o + N; a += 2 * h) { const b = a + h, x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  }
  // 위도 방향 삼중대각 행렬을 파수마다 미리 분해해 둡니다.
  const up = D(M), dn = D(M), inv = D(n), g = D(n); for (let j = 0; j < M; j++) { dn[j] = j ? Math.cos(lat[j] - dt / 2) / cs[j] / dt / dt : 0; up[j] = j < M - 1 ? Math.cos(lat[j] + dt / 2) / cs[j] / dt / dt : 0; }
  for (let i = 0; i < N; i++) { const m = Math.min(i, N - i); for (let j = 0; j < M; j++) { const c = j * N + i, d = -(up[j] + dn[j]) - m * m / cs[j] ** 2 - (m ? 0 : 1e-7), p = j ? g[c - N] : 0; inv[c] = 1 / (d - dn[j] * p); g[c] = up[j] * inv[c]; } }
  function solve() {
    let mean = 0, area = 0; for (let j = 0; j < M; j++) { let s = 0; for (let i = 0; i < N; i++) s += q[j * N + i]; mean += s * cs[j]; area += N * cs[j]; } mean /= area;
    for (let j = 0; j < M; j++) { const o = j * N; for (let i = 0; i < N; i++) { q[o + i] -= mean; re[o + i] = (q[o + i] - f[j]) / N; im[o + i] = 0; } fft(o, -1); }
    for (let j = 0; j < M; j++) for (let i = 0, c = j * N; i < N; i++, c++) { re[c] = (re[c] - (j ? dn[j] * re[c - N] : 0)) * inv[c]; im[c] = (im[c] - (j ? dn[j] * im[c - N] : 0)) * inv[c]; }
    for (let j = M - 2; j >= 0; j--) for (let i = 0, c = j * N; i < N; i++, c++) { re[c] -= g[c] * re[c + N]; im[c] -= g[c] * im[c + N]; }
    for (let j = 0; j < M; j++) fft(j * N, 1); for (let c = 0; c < n; c++) psi[c] = re[c];
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const c = j * N + i, a = j ? psi[c - N] : psi[(i + N / 2) % N], b = j < M - 1 ? psi[c + N] : psi[j * N + (i + N / 2) % N], u = -(b - a) / 2 / dt, v = (psi[j * N + (i + 1) % N] - psi[j * N + (i + N - 1) % N]) / 2 / dl / cs[j];
      vx[c] = -u * sl[i] - v * sn[j] * cl[i]; vy[c] = u * cl[i] - v * sn[j] * sl[i]; vz[c] = v * cs[j];
    }
  }
  const row = (j, i) => j < 0 ? (-1 - j) * N + (i + N / 2 & N - 1) : j >= M ? (2 * M - 1 - j) * N + (i + N / 2 & N - 1) : j * N + (i & N - 1);
  const w = [0, 0, 0, 0, 0, 0, 0, 0], cubic = (t, o) => { w[o] = t * (-.5 + t * (1 - .5 * t)); w[o + 1] = 1 + t * t * (-2.5 + 1.5 * t); w[o + 2] = t * (.5 + t * (2 - 1.5 * t)); w[o + 3] = t * t * (-.5 + .5 * t); };
  function move(h = DT) { // 출발점을 구면 위에서 거꾸로 찾아 값을 가져옵니다.
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const c = j * N + i, x = cs[j] * cl[i], y = cs[j] * sl[i], z = sn[j]; let a = x - .5 * h * vx[c], b = y - .5 * h * vy[c], d = z - .5 * h * vz[c], r = 1 / Math.sqrt(a * a + b * b + d * d);
      let X = Math.atan2(b, a) / dl - .5 + N, Y = (Math.asin(Math.max(-1, Math.min(1, d * r))) + Math.PI / 2) / dt - .5, I = Math.floor(X), J = Math.floor(Y), s = X - I, t = Y - J; const e0 = row(J, I), e1 = row(J, I + 1), e2 = row(J + 1, I), e3 = row(J + 1, I + 1), k0 = (1 - s) * (1 - t), k1 = s * (1 - t), k2 = (1 - s) * t, k3 = s * t;
      a = x - h * (k0 * vx[e0] + k1 * vx[e1] + k2 * vx[e2] + k3 * vx[e3]); b = y - h * (k0 * vy[e0] + k1 * vy[e1] + k2 * vy[e2] + k3 * vy[e3]); d = z - h * (k0 * vz[e0] + k1 * vz[e1] + k2 * vz[e2] + k3 * vz[e3]); r = 1 / Math.sqrt(a * a + b * b + d * d);
      X = Math.atan2(b, a) / dl - .5 + N; Y = (Math.asin(Math.max(-1, Math.min(1, d * r))) + Math.PI / 2) / dt - .5; I = Math.floor(X); J = Math.floor(Y); cubic(X - I, 0); cubic(Y - J, 4);
      let S = 0; if (J > 0 && J < M - 2) for (let k = 0; k < 4; k++) { const o = (J + k - 1) * N; S += w[4 + k] * (w[0] * q[o + (I - 1 & N - 1)] + w[1] * q[o + (I & N - 1)] + w[2] * q[o + (I + 1 & N - 1)] + w[3] * q[o + (I + 2 & N - 1)]); } else for (let k = 0; k < 4; k++) for (let l = 0; l < 4; l++) S += w[4 + k] * w[l] * q[row(J + k - 1, I + l - 1)];
      q2[c] = S;
    } [q, q2] = [q2, q];
  }
  // 예측–수정: 한 번 옮겨 본 뒤의 속도와 지금 속도를 평균해 처음부터 다시 옮깁니다(시간 2차).
  function advance() { q0.set(q); ax.set(vx); ay.set(vy); az.set(vz); move(); solve(); for (let c = 0; c < n; c++) { vx[c] = ax[c] = .5 * (ax[c] + vx[c]); vy[c] = ay[c] = .5 * (ay[c] + vy[c]); vz[c] = az[c] = .5 * (az[c] + vz[c]); } q.set(q0); move(); }
  function force() { for (let j = 0; j < M; j++) { let s = 0; const o = j * N; for (let i = 0; i < N; i++) s += q[o + i]; s = s / N - f[j]; const add = -RELAX * (s - wind[j]) + DRAG * (s + f[j]); for (let i = 0; i < N; i++) q[o + i] += add - DRAG * q[o + i]; } }
  function start(seed = 7) { // 제트류에 작은 흔들림과 큰 폭풍 하나를 얹습니다.
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, spots = Array.from({ length: 420 }, () => { const z = 2 * rnd() - 1, a = 2 * Math.PI * rnd(), r = Math.sqrt(1 - z * z), s = .03 + .04 * rnd(); return [r * Math.cos(a), r * Math.sin(a), z, (rnd() < .5 ? -1 : 1) * 3.5, 2 / s / s]; }); spots.push([Math.cos(.38), 0, -Math.sin(.38), 15, 2 / .13 ** 2]);
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { let s = f[j] + wind[j]; const x = cs[j] * cl[i], y = cs[j] * sl[i]; for (const p of spots) { const e = (1 - x * p[0] - y * p[1] - sn[j] * p[2]) * p[4]; if (e < 12) s += p[3] * Math.exp(-e); } q[j * N + i] = s; } solve();
  }
  return { N, M, DT, f, wind, jet, lat, cs, start, solve, move, force, step() { advance(); force(); solve(); }, advance, field(out = new Float32Array(4 * n)) { for (let c = 0, j = 0; j < M; j++) for (let i = 0; i < N; i++, c++) { out[4 * c] = ax[c]; out[4 * c + 1] = ay[c]; out[4 * c + 2] = az[c]; out[4 * c + 3] = q[c] - f[j]; } return out; }, get q() { return q; }, load(a) { q.set(a); solve(); }, v: [vx, vy, vz], psi };
}
// 구름의 밝기: 위도에 따른 넓은 띠와 가는 줄무늬. 소용돌이가 이 무늬를 휘저어 대리석 결을 만듭니다.
const clouds = t => { const a = .5 + .5 * Math.sin(13 * t + 1.1 + .7 * Math.sin(3 * t)), b = Math.sin(41 * t + 2 * Math.sin(5 * t)), c = Math.sin(97 * t + 1.7 * Math.sin(11 * t)), e = Math.exp(-((t / 1.05) ** 6)); return Math.max(0, Math.min(1, .50 + e * (.92 * (a - .5) + .17 * b + .11 * c) + .10 * (1 - e) * b)); };
if (typeof module !== "undefined") module.exports = { planet, PLANET, clouds };
else if (typeof document === "undefined") { // Web Worker: 요청받을 때마다 한 단계씩 풀어 속도장을 보냅니다.
  const p = planet(); onmessage = e => { if (e.data.q) p.load(e.data.q); p.step(); const v = p.field(); postMessage(v, [v.buffer]); };
} else for (const canvas of document.querySelectorAll("canvas.surface")) {
  const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true }); if (!gl || !window.STORM || !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) break;
  const source = document.currentScript.src, { N, M, DT } = PLANET, HOLD = .42, small = matchMedia("(max-width:700px)").matches, W = small ? 2048 : 4096, H = W / 2;
  const COMMON = `#version 300 es
    precision highp float; precision highp sampler2D; uniform sampler2D dye, wind; uniform float dt; const float PI = 3.14159265;
    vec2 uv(vec3 p){ return vec2(atan(p.y, p.x) / (2. * PI), asin(clamp(p.z, -1., 1.)) / PI + .5); }
    vec3 back(vec3 p, float h){ vec3 m = normalize(p - .5 * h * textureLod(wind, uv(p), 0.).xyz); return normalize(p - h * textureLod(wind, uv(m), 0.).xyz); }
    float cubic(vec2 u){ vec2 S = vec2(textureSize(dye, 0)), x = u * S, b = floor(x - .5) + .5, f = x - b, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (b - 1.) / S, c = (b + w2 / w) / S, d = (b + 2.) / S;
      return textureLod(dye, vec2(c.x, a.y), 0.).r * w.x * w0.y + textureLod(dye, vec2(a.x, c.y), 0.).r * w0.x * w.y + textureLod(dye, c, 0.).r * w.x * w.y + textureLod(dye, vec2(d.x, c.y), 0.).r * w3.x * w.y + textureLod(dye, vec2(c.x, d.y), 0.).r * w.x * w3.y
        + textureLod(dye, a, 0.).r * w0.x * w0.y + textureLod(dye, vec2(d.x, a.y), 0.).r * w3.x * w0.y + textureLod(dye, vec2(a.x, d.y), 0.).r * w0.x * w3.y + textureLod(dye, d, 0.).r * w3.x * w3.y; }`;
  const make = body => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, "#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }"], [gl.FRAGMENT_SHADER, COMMON + body]]) { const q = gl.createShader(t); gl.shaderSource(q, src); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); const at = {}; return { p, u: k => at[k] ??= gl.getUniformLocation(p, k) }; };
  // 구름을 흐름에 실어 한 단계 옮기고, 원래 띠의 색으로 아주 조금 되돌립니다(되돌리지 않으면 결국 한 색으로 섞입니다).
  const carry = make(`uniform sampler2D bands; uniform float keep; out vec4 o; void main(){ vec2 S = vec2(textureSize(dye, 0)), a = (gl_FragCoord.xy / S - vec2(0, .5)) * vec2(2. * PI, PI); vec3 p = vec3(cos(a.y) * cos(a.x), cos(a.y) * sin(a.x), sin(a.y)); float c = cubic(uv(back(p, dt))); o = vec4(clamp(mix(texture(bands, vec2(a.y / PI + .5, .5)).r, c, keep), 0., 1.)); }`);
  const paint = make(`uniform mat3 R; uniform vec3 disc; out vec4 o;
    float cloud(vec3 p){ return cubic(uv(p)); }
    vec3 ramp(float c){ vec3 a = vec3(.035,.055,.33), b = vec3(.115,.20,.85), d = vec3(.40,.66,.99), e = vec3(.80,.90,1.), f = vec3(.985,.99,1.); return c < .28 ? mix(a, b, smoothstep(.02, .28, c)) : c < .50 ? mix(b, d, smoothstep(.28, .50, c)) : c < .68 ? mix(d, e, smoothstep(.50, .68, c)) : mix(e, f, smoothstep(.68, .92, c)); }
    void main(){ vec2 s = (gl_FragCoord.xy - disc.xy) / disc.z; float r = length(s), px = 1.2 / disc.z; vec3 L = normalize(vec3(-.52, .62, .62));
      float day = .5 + .5 * dot(vec3(s / max(r, 1e-4), 0.), normalize(vec3(L.xy, 0.))); float halo = exp(-max(r - 1., 0.) * 26.) * .50 * (.25 + .75 * day) + exp(-max(r - 1., 0.) * 7.) * .13 * day; halo *= smoothstep(1., .86, gl_FragCoord.y * .90 / (disc.y + disc.z)); vec4 sky = vec4(vec3(.30,.50,1.) * halo, halo);
      if (r > 1. + px) { o = sky; return; }
      vec3 n = vec3(s, sqrt(max(1. - r * r, 0.))); if (r > .9995) n = normalize(vec3(s, .03)); vec3 p = normalize(n * R), east = normalize(vec3(-p.y, p.x, 1e-5)), north = cross(p, east); float e = .0042; vec3 q = back(p, dt);
      float c = cloud(q), cx = cloud(back(normalize(p + e * east), dt)), cy = cloud(back(normalize(p + e * north), dt)); vec2 slope = clamp(vec2(cx - c, cy - c) / e, -16., 16.);
      vec3 bump = normalize(n - .020 * (R * (slope.x * east + slope.y * north))); float z = textureLod(wind, uv(p), 0.).w;
      float flat_ = dot(n, L), lit = smoothstep(-.18, .95, flat_), relief = dot(bump, L) - flat_; vec3 k = ramp(clamp(c + .004 * abs(z) * (1. - c), 0., 1.));
      vec3 dark = k * k * vec3(.10,.16,.62) + vec3(.012,.02,.13); vec3 v = mix(dark, k * 1.06, smoothstep(-.22, .72, flat_)); v *= 1. + clamp(relief * .85, -.42, .30) * smoothstep(-.1, .4, flat_);
      vec3 h = normalize(L + vec3(0, 0, 1)); v += .10 * pow(max(dot(bump, h), 0.), 28.);
      float rim = pow(1. - n.z, 3.2); v = mix(v, vec3(.42,.66,1.) * (.35 + .85 * lit), rim * .80); o = mix(sky, vec4(clamp(v, 0., 1.), 1.), smoothstep(1. + px, 1. - px, r)); }`);
  const texture = (w, h, inner, format, type, data, s = gl.REPEAT) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, s], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const bands = texture(2048, 1, gl.R16F, gl.RED, gl.FLOAT, Float32Array.from({ length: 2048 }, (_, i) => clouds(((i + .5) / 2048 - .5) * Math.PI)), gl.CLAMP_TO_EDGE), wind = texture(N, M, gl.RGBA16F, gl.RGBA, gl.FLOAT, null), fbo = gl.createFramebuffer(), vao = gl.createVertexArray();
  let dye, spare, ready = false, moving = false, next = null, asked = false, worker, tau = 0, time = 0, before = 0, seen = false, raf = 0, aim = 0, look = 0; const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const bind = (p, h) => { gl.useProgram(p.p); gl.bindVertexArray(vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dye); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, wind); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, bands); gl.uniform1i(p.u("dye"), 0); gl.uniform1i(p.u("wind"), 1); gl.uniform1i(p.u("bands"), 2); gl.uniform1f(p.u("dt"), h); };
  const ask = q => { if (!asked) { asked = true; worker.postMessage({ q }); } };
  const accept = () => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, wind); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, M, gl.RGBA, gl.FLOAT, next); next = null; moving = true; ask(); };
  function bake(h, keep) { bind(carry, h); gl.uniform1f(carry.u("keep"), keep); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, spare, 0); gl.viewport(0, 0, W, H); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); [dye, spare] = [spare, dye]; }
  function draw() {
    if (!ready) return; const d = Math.max(1.5, Math.min(devicePixelRatio || 1, small ? 2.5 : 2)), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (!w || !h) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // 화면 아래에서 떠오르는 큰 행성. 자전축을 기울이고 천천히 돌립니다.
    const a = 1.9 + time * .018 + look, b = -.42, c = -.30, mul = (A, B) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[3 * i + j] = A[3 * i] * B[j] + A[3 * i + 1] * B[3 + j] + A[3 * i + 2] * B[6 + j]; return r; };
    const spin = [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1], stand = [1, 0, 0, 0, Math.sin(b), Math.cos(b), 0, -Math.cos(b), Math.sin(b)], lean = [Math.cos(c), -Math.sin(c), 0, Math.sin(c), Math.cos(c), 0, 0, 0, 1], R = mul(lean, mul(stand, spin)), rad = .60 * w;
    bind(paint, moving ? tau / HOLD * DT : 0); gl.uniformMatrix3fv(paint.u("R"), true, R); gl.uniform3f(paint.u("disc"), .54 * w, h * .90 - rad, rad); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const loop = now => { raf = 0; const s = Math.min(.05, (now - before) / 1000); before = now; time += s; look += (aim - look) * (1 - Math.exp(-s * 3)); if (!moving && next) accept(); else if (moving) { tau += s; if (tau >= HOLD) { if (next) { bake(DT, .982); tau -= HOLD; accept(); } else tau = HOLD; } } draw(); go(); }, go = () => { if (ready && seen && !still && !raf) raf = requestAnimationFrame(loop); };
  const image = new Image(); image.src = source.replace(/assets\/planet\.js/, "data/planet.jpg"); image.decode().then(() => {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); const first = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, first); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    dye = first; spare = texture(W, H, gl.R16F, gl.RED, gl.HALF_FLOAT, null); bake(0, 1); gl.deleteTexture(first); spare = texture(W, H, gl.R16F, gl.RED, gl.HALF_FLOAT, null); ready = true; draw();
    if (!still) { const raw = new Int16Array(Uint8Array.from(atob(window.STORM.data), c => c.charCodeAt(0)).buffer), m = window.STORM.n, q = new Float32Array(N * M), at = (i, j) => raw[Math.max(0, Math.min(m / 2 - 1, j)) * m + (i + m) % m] / window.STORM.scale; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const x = (i + .5) * m / N - .5, y = (j + .5) * m / N - .5, I = Math.floor(x), J = Math.floor(y), s = x - I, t = y - J; q[j * N + i] = (at(I, J) * (1 - s) + at(I + 1, J) * s) * (1 - t) + (at(I, J + 1) * (1 - s) + at(I + 1, J + 1) * s) * t; } worker = new Worker(source); worker.onmessage = e => { asked = false; next = e.data; }; ask(q); }
    go();
  });
  canvas.addEventListener("pointermove", e => { const q = canvas.getBoundingClientRect(); aim = ((e.clientX - q.left) / q.width - .5) * .9; }); canvas.addEventListener("pointerleave", () => { aim = 0; });
  new ResizeObserver(draw).observe(canvas); new IntersectionObserver(([e]) => { seen = e.isIntersecting; before = performance.now(); if (seen) draw(); go(); }, { rootMargin: "80px" }).observe(canvas);
}
