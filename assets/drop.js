// 3차원 물방울이 바람에 밀려 공(장애물)을 지나갑니다. 이 파일은 화면(렌더링)과 Web Worker(계산)에서 함께 씁니다.
// 비압축성 Navier–Stokes와 보존형 위상장 식 φ_t + ∇·(uφ) = γ∇·(ε∇φ - φ(1-φ)n)을 엇갈린 격자에서 풉니다. 표면장력은 σκ∇φ(κ = -∇·n)입니다.
// x 방향은 주기 경계, 나머지는 벽입니다. 화면 밖으로 나간 물은 tank에 모았다가 새 물방울로 다시 내보냅니다.
const DROP = { X: 96, Y: 34, Z: 34, VIEW: 52, ball: [28, 17, 17], r: 7.6 };
function droplet() {
  const { X, Y, Z, ball, r } = DROP, SX = X + 2, SY = Y + 2, SZ = Z + 2, sy = SX, sz = SX * SY, n = sz * SZ;
  const EPS = 1, GAMMA = .085, SIGMA = .14, NU = .03, WIND = .33, PUSH = .055, DRAG = .004, SWEEPS = 5, OMEGA = 1.7, BIG = 7.6;
  const F = () => new Float32Array(n);
  let f = F(), f2 = F(), u = F(), v = F(), w = F(), u2 = F(), v2 = F(), w2 = F();
  const p = F(), mu = F(), wt = F(), nx = F(), ny = F(), nz = F(), open = F(), ou = F(), ov = F(), ow = F(), deg = F(), D = [1, sy, sz];
  const at = (i, j, k) => i + sy * j + sz * k;
  for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 0; i < SX; i++) open[at(i, j, k)] = Math.hypot(i - .5 - ball[0], j - .5 - ball[1], k - .5 - ball[2]) > r ? 1 : 0;
  // ou[c]는 칸 c와 그 왼쪽 칸 사이의 면이 열려 있는지를 나타냅니다. v, w도 같습니다.
  for (let c = sz; c < n; c++) { ou[c] = open[c] * open[c - 1]; ov[c] = open[c] * open[c - sy]; ow[c] = open[c] * open[c - sz]; }
  const wrap = q => { for (let k = 0; k < SZ; k++) for (let j = 0; j < SY; j++) { const a = at(0, j, k); q[a] = q[a + X]; q[a + X + 1] = q[a + 1]; } };
  wrap(ou); wrap(ov); wrap(ow);
  for (let c = sz; c < n - sz; c++) deg[c] = open[c] ? ou[c] + ou[c + 1] + ov[c] + ov[c + sy] + ow[c] + ow[c + sz] : 0;
  // 공 안쪽 칸의 φ는 표면에 비친 바깥쪽 값으로 채웁니다. 계산할 때는 값을 줄여(.35) 물이 공에서 잘 떨어지게 하고, 그릴 때는 그대로 써서 경계를 매끈하게 합니다.
  const cell = [], from = [], part = [];
  for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) {
    const c = at(i, j, k), a = [i - .5 - ball[0], j - .5 - ball[1], k - .5 - ball[2]], l = Math.hypot(...a); if (open[c] || l < r - 4 || l < .1) continue;
    const m = Math.max(2 * r - l, r + 1.2) / l, x = a.map((q, d) => q * m + ball[d] + .5), o = x.map(Math.floor), t = x.map((q, d) => q - o[d]); let sum = 0; const w8 = [];
    for (let e = 0; e < 8; e++) { const g = at(o[0] + (e & 1), o[1] + (e >> 1 & 1), o[2] + (e >> 2)), w = (e & 1 ? t[0] : 1 - t[0]) * (e & 2 ? t[1] : 1 - t[1]) * (e & 4 ? t[2] : 1 - t[2]) * open[g]; w8.push([g, w]); sum += w; }
    if (sum < .05) continue; cell.push(c); for (const [g, w] of w8) { from.push(g); part.push(w / sum); }
  }
  const fill = wet => { for (let e = 0; e < cell.length; e++) { let a = 0; for (let q = 8 * e; q < 8 * e + 8; q++) a += part[q] * f[from[q]]; f[cell[e]] = a * wet; } };
  let tank = 0, steps = 0, seed = 7; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function emit(x, R, y, z) {
    let sum = 0;
    for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) {
      const s = Math.hypot(i - .5 - x, j - .5 - y, k - .5 - z) - R; if (s > 7) continue;
      const c = at(i, j, k); if (!open[c]) continue; const q = .5 - .5 * Math.tanh(s / (2 * EPS)), add = Math.max(0, q - f[c]); f[c] += add; sum += add;
    }
    return sum;
  }
  let next = [17, 17.6, BIG];
  const plan = () => { const a = rand() * 2 * Math.PI, d = 1 + 3 * rand(); next = [17 + d * Math.cos(a), 17 + d * Math.sin(a), 6.6 + 1.3 * rand()]; };
  let total = emit(8.5, BIG, 17.8, 16.6) + emit(60, 4.6, 15, 19); total += tank = 1700;
  const lim = (a, b) => a * b > 0 ? 2 * a * b / (a + b) : 0;
  function step() {
    steps++;
    // 화면 오른쪽 밖(69~76칸)에서 물을 거두고, 충분히 모이면 왼쪽 밖(86칸)에서 새 물방울을 내보냅니다.
    let busy = 0;
    for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 69; i <= X; i++) { const c = at(i, j, k); if (i <= 76) { const q = f[c] * .2; f[c] -= q; tank += q; } else busy += Math.abs(f[c]); }
    if (busy < 30 && tank > 4.19 * next[2] ** 3 * 1.12) { tank -= emit(86, next[2], next[0], next[1]); plan(); }
    fill(.35); wrap(f);
    for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) {
      const c = at(i, j, k), gx = f[c + 1] - f[c - 1], gy = f[c + sy] - f[c - sy], gz = f[c + sz] - f[c - sz], l = 1 / Math.sqrt(gx * gx + gy * gy + gz * gz + 1e-8);
      nx[c] = gx * l; ny[c] = gy * l; nz[c] = gz * l;
    }
    for (const q of [nx, ny, nz, u, v, w]) wrap(q);
    for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) {
      const c = at(i, j, k), a = f[c]; wt[c] = a * (1 - a) + 1e-9; if (a < .01 || a > .99) { mu[c] = 0; continue; }
      const q = .5 * SIGMA * (nx[c - 1] - nx[c + 1] + ny[c - sy] - ny[c + sy] + nz[c - sz] - nz[c + sz]); mu[c] = wt[c] * Math.max(-.8 * SIGMA, Math.min(.8 * SIGMA, q));
    }
    wrap(mu); wrap(wt);
    // 위상장: 단조로운 2차 이송과 경계면을 선명하게 유지하는 흐름. 면마다 주고받으므로 물의 양이 보존됩니다.
    f2.set(f);
    const N = [nx, ny, nz], V = [u, v, w], O = [ou, ov, ow];
    for (let d = 0; d < 3; d++) {
      const s = D[d], q = N[d], U = V[d], o = O[d];
      for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) {
        const c = at(i, j, k); if (!o[c]) continue; const b = c - s, A = f[b], B = f[c]; if (A < 1e-5 && B < 1e-5) continue;
        const vel = U[c], m = .5 * (A + B), up = vel > 0 ? A + .5 * (1 - vel) * lim(B - A, A - (i === 1 && !d ? f[b + X - 1] : b - s >= 0 ? f[b - s] : A)) : B - .5 * (1 + vel) * lim(B - A, (i === X && !d ? f[2 + sy * j + sz * k - 1] : c + s < n ? f[c + s] : B) - B);
        const flux = vel * up - GAMMA * (EPS * (B - A) - m * (1 - m) * .5 * (q[b] + q[c]));
        f2[c] += flux; if (!d && i === 1) f2[b + X] -= flux; else f2[b] -= flux;
      }
    }
    // 속도: 1차 풍상 이송, 점성, 표면장력, 바람(물에 더 세게 작용)
    for (let d = 0; d < 3; d++) {
      const q = V[d], out = [u2, v2, w2][d], o = O[d], s = D[d];
      for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) {
        const c = at(i, j, k); if (!o[c]) { out[c] = 0; continue; }
        const b = c - s, a = q[c];
        const U = d === 0 ? a : .25 * (u[c] + u[c + 1] + u[b] + u[b + 1]), W = d === 1 ? a : .25 * (v[c] + v[c + sy] + v[b] + v[b + sy]), T = d === 2 ? a : .25 * (w[c] + w[c + sz] + w[b] + w[b + sz]);
        const l = q[c - 1], r = q[c + 1], g = d !== 1 && j === 1 ? a : q[c - sy], h = d !== 1 && j === Y ? a : q[c + sy], e = d !== 2 && k === 1 ? a : q[c - sz], t = d !== 2 && k === Z ? a : q[c + sz];
        const m = .5 * (f[b] + f[c]);
        let z = a - (U > 0 ? U * (a - l) : U * (r - a)) - (W > 0 ? W * (a - g) : W * (h - a)) - (T > 0 ? T * (a - e) : T * (t - a)) + NU * (l + r + g + h + e + t - 6 * a) + (mu[b] + mu[c]) / (wt[b] + wt[c] + 1e-9) * (f[c] - f[b]) - DRAG * a;
        if (!d) z += PUSH * (.25 + .75 * m) * (WIND - a);
        out[c] = z < -.9 ? -.9 : z > .9 ? .9 : z;
      }
    }
    [u, u2] = [u2, u]; [v, v2] = [v2, v]; [w, w2] = [w2, w]; [f, f2] = [f2, f];
    // 0과 1을 벗어난 만큼은 tank로 돌려, 물의 양을 지키면서 값을 안정하게 둡니다.
    for (let c = 0; c < n; c++) { if (!open[c]) continue; const a = f[c]; if (a < 0) { tank += a; f[c] = 0; } else if (a > 1) { tank += a - 1; f[c] = 1; } }
    project(SWEEPS);
  }
  function project(sweeps) {
    wrap(u);
    for (let s = 0; s < 2 * sweeps; s++) {
      for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) {
        const row = sy * j + sz * k; p[row] = p[row + X]; p[row + X + 1] = p[row + 1];
        for (let i = 1 + (j + k + s & 1); i <= X; i += 2) {
          const c = row + i; if (!deg[c]) continue;
          const div = u[c + 1] - u[c] + v[c + sy] - v[c] + w[c + sz] - w[c];
          p[c] += OMEGA * ((ou[c] * p[c - 1] + ou[c + 1] * p[c + 1] + ov[c] * p[c - sy] + ov[c + sy] * p[c + sy] + ow[c] * p[c - sz] + ow[c + sz] * p[c + sz] - div) / deg[c] - p[c]);
        }
      }
    }
    wrap(p);
    let mean = 0; for (let c = 0; c < n; c++) mean += p[c] * open[c]; mean /= n;
    for (let c = sz; c < n - sz; c++) { if (ou[c]) u[c] -= p[c] - p[c - 1]; if (ov[c]) v[c] -= p[c] - p[c - sy]; if (ow[c]) w[c] -= p[c] - p[c - sz]; }
    for (let c = 0; c < n; c++) if (open[c]) p[c] -= mean;
  }
  for (let c = 0; c < n; c++) u[c] = WIND * ou[c];
  project(150);
  // 화면에 보낼 때만, 공 표면 근처의 값을 이웃과 평균해 격자 자국을 지웁니다. 계산에 쓰는 f는 바뀌지 않습니다.
  const view = F(), now = () => f;
  const skin = []; for (let k = 2; k < Z; k++) for (let j = 2; j < Y; j++) for (let i = 2; i < X; i++) if (Math.abs(Math.hypot(i - .5 - ball[0], j - .5 - ball[1], k - .5 - ball[2]) - r) < 2.6) skin.push(at(i, j, k));
  const soft = new Float32Array(skin.length);
  function pack(out) {
    fill(1); const f = view; f.set(now());
    for (let s = 0; s < 3; s++) { for (let e = 0; e < skin.length; e++) { const c = skin[e]; soft[e] = .25 * f[c] + .125 * (f[c - 1] + f[c + 1] + f[c - sy] + f[c + sy] + f[c - sz] + f[c + sz]); } for (let e = 0; e < skin.length; e++) f[skin[e]] = soft[e]; }
    let q = 0; for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) { const a = f[at(i, j, k)]; out[q++] = a <= 0 ? 0 : a >= 1 ? 255 : a * 255 + .5; } return out; }
  return { step, pack, get state() { let s = 0, hi = -9, lo = 9, vm = 0, dv = 0; for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) { const c = at(i, j, k), a = f[c]; s += a * open[c]; hi = Math.max(hi, a); lo = Math.min(lo, a); vm = Math.max(vm, Math.abs(u[c]), Math.abs(v[c]), Math.abs(w[c])); if (open[c]) dv = Math.max(dv, Math.abs((i < X ? u[c + 1] : u[c + 1 - X]) - u[c] + v[c + sy] - v[c] + w[c + sz] - w[c])); } return { err: (s + tank) / total - 1, hi, lo, vm, dv, tank }; } };
}
if (typeof module !== "undefined") module.exports = { droplet, DROP };
else if (typeof document === "undefined") { // Web Worker: 요청을 받을 때마다 한 단계 계산해 돌려줍니다.
  const sim = droplet(); for (let i = 0; i < 40; i++) sim.step();
  onmessage = e => { for (let i = 0; i < e.data.steps; i++) sim.step(); const out = sim.pack(e.data.buffer || new Uint8Array(DROP.X * DROP.Y * DROP.Z)); postMessage(out, [out.buffer]); };
} else {
  const source = document.currentScript.src;
  for (const canvas of document.querySelectorAll("canvas.surface:not([data-figure])")) show(canvas, source);
}
function show(canvas, source) {
  const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true }); if (!gl) return;
  const { X, Y, Z } = DROP, RATE = 34, size = X * Y * Z;
  const VS = `#version 300 es
  in vec2 p; out vec2 s; void main(){ s = p; gl_Position = vec4(p, 0, 1); }`;
  // 화소마다 광선을 쏘아 φ = 1/2인 면(물방울의 표면)과 공을 찾습니다. 시선은 평행하게 둡니다.
  const FS = `#version 300 es
  precision highp float; precision highp sampler3D; in vec2 s; out vec4 o; uniform sampler3D f; uniform vec2 half_; uniform vec3 n, b, e1, e2, e3; uniform float r;
  float phi(vec3 x){ return texture(f, x / n).r; }
  float cubic(vec3 q){ vec3 x = q - .5, i = floor(x), t = x - i, a = 1. - t, w0 = a*a*a/6., w1 = (4. - 6.*t*t + 3.*t*t*t)/6., w3 = t*t*t/6., w2 = 1. - w0 - w1 - w3,
    g0 = w0 + w1, g1 = w2 + w3, l = (i - .5 + w1/g0)/n, h = (i + 1.5 + w3/g1)/n;
    #define T(x,y,z) texture(f, vec3(x,y,z)).r
    return g0.z*(g0.y*(g0.x*T(l.x,l.y,l.z) + g1.x*T(h.x,l.y,l.z)) + g1.y*(g0.x*T(l.x,h.y,l.z) + g1.x*T(h.x,h.y,l.z)))
         + g1.z*(g0.y*(g0.x*T(l.x,l.y,h.z) + g1.x*T(h.x,l.y,h.z)) + g1.y*(g0.x*T(l.x,h.y,h.z) + g1.x*T(h.x,h.y,h.z))); }
  vec3 normal(vec3 x){ const vec2 h = vec2(.9, 0); return -normalize(vec3(cubic(x+h.xyy) - cubic(x-h.xyy), cubic(x+h.yxy) - cubic(x-h.yxy), cubic(x+h.yyx) - cubic(x-h.yyx)) + 1e-6); }
  // 촬영장 조명: 위쪽의 큰 조명판, 옆의 긴 조명, 아래의 푸른 반사. 방향은 화면 기준입니다.
  float panel(vec2 q, vec2 c, vec2 h, float e){ vec2 d = abs(q - c) - h; return smoothstep(e, -e, max(d.x, d.y)); }
  vec3 env(vec3 w){ vec3 d = vec3(dot(w, e1), dot(w, e2), dot(w, e3)); vec2 q = d.xy / (1.2 + d.z);
    vec3 c = mix(vec3(.30,.36,.62), vec3(.86,.89,.97), smoothstep(-.75, .55, d.y)); c = mix(c, vec3(.10,.13,.36), .75 * smoothstep(.30, .0, abs(d.y + .12)) * smoothstep(.95, .2, abs(d.z)));
    c += vec3(1.5) * panel(q, vec2(-.42, .52), vec2(.24, .17), .03) + vec3(.9,.95,1.1) * panel(q, vec2(.72, .15), vec2(.05, .42), .03) + vec3(.10,.18,.6) * smoothstep(-.3, -1., d.y); return c; }
  vec3 back(vec3 w){ float y = dot(w, e2), x = dot(w, e1); return mix(vec3(.945,.953,.973), mix(vec3(.35,.45,.86), vec3(1.0), smoothstep(-.75, .75, y - .35 * x)), smoothstep(.12, .6, length(vec2(x, y)))); }
  float hitBall(vec3 a, vec3 d){ vec3 m = a - b; float k = dot(m, d), h = k * k - dot(m, m) + r * r; if (h < 0.) return 1e5; k = -k - sqrt(h); return k > .01 ? k : 1e5; }
  vec3 water = vec3(.112, .064, .008);
  // 크롬 공: 조명과 물방울이 비칩니다.
  vec3 chrome(vec3 x, vec3 d){
    vec3 N = normalize(x - b), R = reflect(d, N), c = env(R); float t = .8, m = 0., close = 0.;
    for (int i = 0; i < 26; i++) { float v = phi(x + R * t); if (v > .5) { m = 1.; break; } close = max(close, v); t += v < .01 ? 1.7 : .8; if (abs(x.y + R.y * t - n.y * .5) > n.y * .5 || abs(x.z + R.z * t - n.z * .5) > n.z * .5) break; }
    if (m > 0.) { vec3 M = normal(x + R * t); float F = .06 + .94 * pow(1. - max(dot(M, -R), 0.), 4.); c = mix(mix(vec3(.05,.10,.62), vec3(.25,.42,1.), .5 + .5 * dot(M, e2)), env(reflect(R, M)), F); }
    float ao = 0.; for (int i = 1; i <= 4; i++) ao += phi(x + N * float(i) * 1.3) / float(i + 1);
    c = mix(c, vec3(.05,.09,.5), clamp(ao * .55, 0., .6)); return c * vec3(.94,.96,1.) ; }
  void main(){
    vec3 mid = vec3(31., n.yz * .5), at = mid + e1 * s.x * half_.x + e2 * (s.y * half_.y + 1.2), d = -e3;
    vec3 t0 = (vec3(0, .5, .5) - at) / d, t1 = (vec3(0, n.y - .5, n.z - .5) - at) / d;
    float near = max(min(t0.y, t1.y), min(t0.z, t1.z)), far = min(max(t0.y, t1.y), max(t0.z, t1.z)), px = fwidth(s.y * half_.y);
    vec3 m = at - b; float k = dot(m, d), q = length(m - d * k), inside = r * r - q * q, ts = inside > 0. ? -k - sqrt(inside) : 1e5, ball = clamp((r - q) / px + .5, 0., 1.);
    vec4 c = vec4(0);
    // 바닥 그림자: 바닥의 점에서 위로 물의 두께를 더합니다.
    float tf = (-1.5 - at.y) / d.y; vec3 g = at + d * tf; float thick = 0.; for (int i = 0; i < 9; i++) thick += texture(f, (vec3(g.x, 2. + float(i) * 3.6, g.z) + vec3(sin(float(i) * 2.4), 0, cos(float(i) * 2.4)) * 1.8) / n).r;
    vec2 gb = (g.xz - b.xz) / r; float edge = smoothstep(-6., 5., g.z) * smoothstep(n.z + 8., n.z - 4., g.z);
    c = vec4(.05,.09,.45,1) * edge * clamp(thick * .034 + .26 * exp(-dot(gb, gb) * 1.1), 0., .42);
    if (ball > 0.) c = mix(c, vec4(clamp(chrome(at + d * (inside > 0. ? ts : -k), d), 0., 1.), 1), ball);
    float t = near, last = near, top = 0., tt = near, v = 0.; bool hit = false; far = min(far, ts);
    for (int i = 0; i < 90 && near < far; i++) { v = phi(at + d * t); if (v > .25) v = cubic(at + d * t); if (v > top) { top = v; tt = t; } if (v > .5) { hit = true; break; } last = t; if (t >= far) break; t = min(t + (v < .01 ? 1.6 : .55), far); }
    float a = 1.;
    if (hit) { float lo = last, hi = t; for (int i = 0; i < 7; i++) { float h = .5 * (lo + hi); if (cubic(at + d * h) > .5) hi = h; else lo = h; } t = hi; } else { t = tt; a = top > .3 ? clamp((cubic(at + d * tt) - .5) / (.22 * px) + 1., 0., 1.) : 0.; }
    if (a > 0.) {
      vec3 x = at + d * t, N = normal(x); float V = max(dot(N, -d), 0.), F = .035 + .965 * pow(1. - V, 4.5);
      vec3 T = refract(d, N, 1. / 1.27), y = x, light = vec3(1); vec3 w = vec3(0); bool done = false;
      // 물속으로 꺾여 들어간 빛을 따라가, 공에 닿거나 반대쪽 면으로 나올 때까지 지나온 두께만큼 푸르게 합니다. 안쪽 전반사는 한 번까지 셉니다.
      for (int bounce = 0; bounce < 2 && !done; bounce++) {
        float u = bounce == 0 ? .9 : 1.2, wall = hitBall(y, T); bool out_ = false; float pu = 0.;
        for (int i = 0; i < 44; i++) { if (u > wall) break; if (phi(y + T * u) < .5) { out_ = true; break; } pu = u; u += .75; }
        if (!out_) { u = min(u, wall); light *= exp(-water * u); w = light * chrome(y + T * u, T); done = true; break; }
        for (int i = 0; i < 4; i++) { float h = .5 * (pu + u); if (phi(y + T * h) < .5) u = h; else pu = h; }
        y += T * u; light *= exp(-water * u); vec3 M = -normal(y), O = refract(T, M, 1.27);
        if (dot(O, O) > .1) { float z = hitBall(y, O); w = light * (z < 1e4 ? chrome(y + O * z, O) : back(O)); done = true; }
        else T = reflect(T, M);
      }
      if (!done) w = light * env(T) * .9;
      vec3 deep = vec3(.06,.12,.80); w = mix(w, deep, .10) + deep * .07;
      w = mix(w, env(reflect(d, N)), F);
      c = vec4(clamp(w, 0., 1.), 1) * a + c * (1. - a);
    }
    o = c; }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(prog, sh); }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, X, Y, Z);
  for (const [k, v] of [["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"], ["WRAP_S", "REPEAT"], ["WRAP_T", "CLAMP_TO_EDGE"], ["WRAP_R", "CLAMP_TO_EDGE"]]) gl.texParameteri(gl.TEXTURE_3D, gl["TEXTURE_" + k], gl[v]);
  const U = k => gl.getUniformLocation(prog, k), yaw = -.3, pitch = .34, [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  gl.uniform3f(U("n"), X, Y, Z); gl.uniform3f(U("b"), ...DROP.ball); gl.uniform1f(U("r"), DROP.r);
  gl.uniform3f(U("e1"), cy, 0, -sy); gl.uniform3f(U("e2"), -sp * sy, cp, -sp * cy); gl.uniform3f(U("e3"), cp * sy, sp, cp * cy);
  const half = U("half_"), still = matchMedia("(prefers-reduced-motion:reduce)").matches, mix = new Uint8Array(size), spare = [];
  let sharp = 1, slow = 0; // 느린 기기에서는 해상도를 낮춥니다.
  let a = null, b = null, next = null, asked = false, worker = null, phase = 0, before = 0, seen = false, raf = 0;
  const ask = steps => { if (asked) return; asked = true; const buffer = spare.pop(); worker.postMessage({ steps, buffer }, buffer ? [buffer.buffer] : []); };
  function start() {
    worker = new Worker(source); ask(still ? 60 : 1);
    worker.onmessage = e => { asked = false; if (!a) a = e.data; else if (!b) b = e.data; else next = e.data; if (still) return draw(); if (!next) ask(1); go(); };
  }
  function draw() {
    const d = Math.max(1.5, Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 2)) * sharp, w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (!w || !h || !a) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // 계산은 1초에 34단계이고, 그 사이는 앞뒤 결과를 섞어 부드럽게 보여 줍니다.
    let q = a; if (b) { const k = Math.round(Math.min(1, phase) * 256); for (let i = 0; i < size; i++) mix[i] = a[i] + ((b[i] - a[i]) * k >> 8); q = mix; }
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, X, Y, Z, gl.RED, gl.UNSIGNED_BYTE, q);
    const wide = DROP.VIEW / 2; gl.uniform2f(half, wide, wide * h / w); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const loop = now => {
    raf = 0; slow = Math.max(0, slow + (now - before > 30 && now - before < 400 ? 1 : -1)); if (slow > 24 && sharp > .5) { sharp *= .75; slow = 0; }
    phase += Math.min(50, now - before) / 1000 * RATE; before = now;
    if (phase >= 1 && next) { spare.push(a); a = b; b = next; next = null; phase = Math.min(phase - 1, 1); ask(1); }
    draw(); go();
  };
  const go = () => { if (seen && !still && b && !raf) raf = requestAnimationFrame(loop); };
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !worker) start(); draw(); go(); }, { rootMargin: "120px" }).observe(canvas);
}
