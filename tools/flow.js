// 자동차 둘레의 비압축성 Navier–Stokes 흐름을 풀고 시간 평균한 뒤, 차체를 스치는 유선을 뽑습니다: node tools/flow.js  →  data/flow.js
// 좌우 대칭이라 절반(y > 0)만 풉니다. 왼쪽에서 속도 1로 들어오고, 바닥은 차와 함께 움직이는 도로(공기와 같은 속도)로 둡니다.
const CAR = require("../assets/car.js"), fs = require("fs");
const h = +process.env.H || .06, X0 = -2.4, X = Math.round(10.2 / h), Y = Math.round(2.4 / h), Z = Math.round(2.9 / h), STEPS = +process.env.STEPS || 1300, DT = .32, NU = .012;
const sy = X + 2, sz = sy * (Y + 2), n = sz * (Z + 2), at = (i, j, k) => i + sy * j + sz * k, F = () => new Float32Array(n);
let u = F(), v = F(), w = F(), u2 = F(), v2 = F(), w2 = F(); const p = F(), open = F(), ou = F(), ov = F(), ow = F(), inv = F(), U = F(), V = F(), W = F();
for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 0; i <= X + 1; i++) open[at(i, j, k)] = CAR.inside(X0 + (i - .5) * h, (j - .5) * h, (k - .5) * h) ? 0 : 1;
for (let c = sz; c < n; c++) { ou[c] = open[c] * open[c - 1]; ov[c] = open[c] * open[c - sy]; ow[c] = open[c] * open[c - sz]; }
for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X + 1; i++) u[at(i, j, k)] = ou[at(i, j, k)];
for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) { const c = at(i, j, k), d = (i > 1 ? ou[c] : 0) + ou[c + 1] + ov[c] + ov[c + sy] + ow[c] + ow[c + sz]; inv[c] = open[c] && d ? 1 / d : 0; }
function project(sweeps) {
  for (let s = 0; s < 2 * sweeps; s++) for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1 + (j + k + s & 1); i <= X; i += 2) {
    const c = at(i, j, k); if (!inv[c]) continue;
    p[c] += 1.75 * (((i > 1 ? ou[c] * p[c - 1] : 0) + ou[c + 1] * p[c + 1] + ov[c] * p[c - sy] + ov[c + sy] * p[c + sy] + ow[c] * p[c - sz] + ow[c + sz] * p[c + sz] - (u[c + 1] - u[c] + v[c + sy] - v[c] + w[c + sz] - w[c])) * inv[c] - p[c]);
  }
  for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X + 1; i++) { const c = at(i, j, k); if (i > 1 && ou[c]) u[c] -= p[c] - p[c - 1]; if (i <= X) { if (ov[c]) v[c] -= p[c] - p[c - sy]; if (ow[c]) w[c] -= p[c] - p[c - sz]; } }
}
project(300);
const t0 = Date.now(); let count = 0;
for (let s = 0; s < STEPS; s++) {
  const V3 = [u, v, w], O = [ou, ov, ow], out = [u2, v2, w2], D = [1, sy, sz];
  for (let d = 0; d < 3; d++) {
    const q = V3[d], o = O[d], r = out[d], g = D[d];
    for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = d ? 1 : 2; i <= X; i++) {
      const c = at(i, j, k); if (!o[c]) { r[c] = 0; continue; } const b = c - g, a = q[c];
      const A = d === 0 ? a : .25 * (u[c] + u[c + 1] + u[b] + u[b + 1]), B = d === 1 ? a : .25 * (v[c] + v[c + sy] + v[b] + v[b + sy]), C = d === 2 ? a : .25 * (w[c] + w[c + sz] + w[b] + w[b + sz]);
      const l = i === 1 && d ? 0 : q[c - 1], R = i === X && d ? a : q[c + 1], y0 = j === 1 && d !== 1 ? a : q[c - sy], y1 = j === Y && d !== 1 ? a : q[c + sy], z0 = k === 1 && d !== 2 ? a : q[c - sz], z1 = k === Z && d !== 2 ? a : q[c + sz];
      // 중심 차분에 풍상 성분을 35% 섞어 안정하게 합니다.
      const up = .35 * .5, adv = A * .5 * (R - l) - up * Math.abs(A) * (R - 2 * a + l) + B * .5 * (y1 - y0) - up * Math.abs(B) * (y1 - 2 * a + y0) + C * .5 * (z1 - z0) - up * Math.abs(C) * (z1 - 2 * a + z0);
      r[c] = a + DT * (NU * (l + R + y0 + y1 + z0 + z1 - 6 * a) - adv);
    }
  }
  for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) { u2[at(1, j, k)] = 1; u2[at(X + 1, j, k)] = Math.max(0, u2[at(X, j, k)]); }
  [u, u2] = [u2, u]; [v, v2] = [v2, v]; [w, w2] = [w2, w]; project(14);
  if (s >= STEPS * .55) { count++; for (let c = 0; c < n; c++) { U[c] += u[c]; V[c] += v[c]; W[c] += w[c]; } }
}
for (let c = 0; c < n; c++) { U[c] /= count; V[c] /= count; W[c] /= count; }
let div = 0, top = 0; for (let k = 1; k <= Z; k++) for (let j = 1; j <= Y; j++) for (let i = 1; i <= X; i++) { const c = at(i, j, k); if (open[c]) { div = Math.max(div, Math.abs(U[c + 1] - U[c] + V[c + sy] - V[c] + W[c + sz] - W[c])); top = Math.max(top, U[c]); } }
console.log(`${X}×${Y}×${Z}`, "s", (Date.now() - t0) / 1000, "max div", div.toFixed(4), "max u", top.toFixed(2));
const lin = (q, x, y, z) => { x = Math.max(1, Math.min(X, x)); y = Math.max(0, Math.min(Y, y)); z = Math.max(1, Math.min(Z, z)); const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k; let s = 0; for (let e = 0; e < 8; e++) { const J = Math.max(1, j + (e >> 1 & 1)); s += q[at(i + (e & 1), J, k + (e >> 2))] * (e & 1 ? a : 1 - a) * (e & 2 ? b : 1 - b) * (e & 4 ? c : 1 - c); } return s; };
const vel = (x, y, z) => { const a = (x - X0) / h, m = Math.abs(y) / h, c = z / h, vy = (() => { const jj = m + 1, j = Math.floor(jj), f = jj - j; const g = q => q < 1 ? 0 : lin(V, a + .5, q, c + .5); return g(j) * (1 - f) + g(Math.min(Y, j + 1)) * f; })(); return [lin(U, a + 1, m + .5, c + .5), y < 0 ? -vy : vy, lin(W, a + .5, m + .5, c + 1)]; };
// 차체에서 조금 떨어진 점들에서 앞뒤로 유선을 따라갑니다.
function trace(x, y, z, dir) {
  const out = []; for (let s = 0; s < 1600 && x > X0 + .05 && x < X0 + X * h - .15 && z > .02; s++) {
    const a = vel(x, y, z), l = Math.hypot(...a); if (l < .04) return null; const q = .5 * .02 * dir / l, b = vel(x + q * a[0], y + q * a[1], z + q * a[2]), m = Math.hypot(...b) || 1, e = .02 * dir / m; x += e * b[0]; y += e * b[1]; z += e * b[2];
    if (CAR.inside(x, y, z, .02)) return null; out.push([x, y, z, Math.hypot(...vel(x, y, z))]);
  } return out;
}
const lines = [], N = 200, add = (x, y, z) => { if (CAR.inside(x, y, z, .025)) return; const a = trace(x, y, z, -1), b = trace(x, y, z, 1); if (!a || !b || a.length + b.length < 420) return; const all = [...a.reverse(), ...b]; if (lines.some(q => { const m = q.mid; return Math.hypot(m[1] - y, m[2] - z) < .045 && Math.abs(m[0] - x) < .1; })) return; lines.push({ all, mid: [x, y, z] }); };
for (const [x, gap] of [[2.3, .05], [2.3, .17], [1.0, .06], [2.3, .34]]) for (let q = 0; q <= 15; q++) { const a = Math.PI * (.02 + .48 * q / 15), y0 = Math.cos(a) * 1.9, z0 = .28 + Math.sin(a) * 1.9; let s = 1; while (s > 0 && !CAR.inside(x, y0 * s, .28 + (z0 - .28) * s, gap)) s -= .004; add(x, y0 * (s + .004), .28 + (z0 - .28) * (s + .004)); }
const data = new Int16Array(lines.length * N * 4); lines.forEach(({ all }, l) => { const T = [0]; for (let i = 1; i < all.length; i++) T.push(T[i - 1] + .02 * 2 / (all[i][3] + all[i - 1][3])); for (let i = 0; i < N; i++) { const e = i / (N - 1) * (all.length - 1), a = Math.floor(e), b = Math.min(all.length - 1, a + 1), f = e - a; const g = d => all[a][d] * (1 - f) + all[b][d] * f; data.set([g(0) * 3000, g(1) * 3000, g(2) * 3000, (T[a] * (1 - f) + T[b] * f) * 900], 4 * (l * N + i)); } });
console.log("lines", lines.length, "longest time", Math.max(...Array.from(data).filter((_, i) => i % 4 === 3)) / 900);
fs.writeFileSync(process.env.OUT || __dirname + "/../data/flow.js", `// tools/flow.js가 만든 파일입니다.\nwindow.FLOW = { lines: ${lines.length}, n: ${N}, data: "${Buffer.from(data.buffer).toString("base64")}" };\n`);
