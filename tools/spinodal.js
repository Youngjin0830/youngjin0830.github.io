// 첫 번째 연구 카드의 그림을 만듭니다: node tools/spinodal.js  →  assets/spinodal.svg
// Cahn–Hilliard 방정식 φ_t = Δ(φ³ - φ - Δφ)를 풀고, 가로 위치마다 다른 시각의 값을 이어 붙입니다(왼쪽이 초기, 오른쪽이 나중).
const W = 260, H = 150, DT = .02, T0 = 14, T1 = 2600, S = 4;
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const n = W * H, p = new Float64Array(n), mu = new Float64Array(n), out = new Float64Array(n).fill(NaN);
for (let i = 0; i < n; i++) p[i] = .2 * (rnd() - .5);
const L = new Int32Array(n), R = new Int32Array(n), U = new Int32Array(n), D = new Int32Array(n);
for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
  L[i] = x ? i - 1 : i + W - 1; R[i] = x < W - 1 ? i + 1 : i - W + 1; U[i] = y ? i - W : i + n - W; D[i] = y < H - 1 ? i + W : i - n + W;
}
const when = x => T0 * Math.pow(T1 / T0, Math.min(1, x / (W - 1)));
for (let t = 0, x = 0; x < W; t += DT) {
  for (let i = 0; i < n; i++) mu[i] = p[i] * p[i] * p[i] - p[i] - (p[L[i]] + p[R[i]] + p[U[i]] + p[D[i]] - 4 * p[i]);
  for (let i = 0; i < n; i++) p[i] += DT * (mu[L[i]] + mu[R[i]] + mu[U[i]] + mu[D[i]] - 4 * mu[i]);
  for (; x < W && t >= when(x); x++) for (let y = 0; y < H; y++) out[y * W + x] = p[y * W + x];
}
// φ = 0 등고선(marching squares). 바깥을 -1로 둘러 닫힌 곡선으로 만들고, 테두리는 화면 밖으로 잘라 냅니다.
const f = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? -1 : out[y * W + x], next = new Map();
const key = (x, y, v) => `${x},${y},${v}`, pos = {};
const h = (x, y) => { const k = key(x, y, 0), a = f(x, y), b = f(x + 1, y); pos[k] = [x + a / (a - b), y]; return k; };
const v = (x, y) => { const k = key(x, y, 1), a = f(x, y), b = f(x, y + 1); pos[k] = [x, y + a / (a - b)]; return k; };
for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
  const a = f(x, y) > 0, b = f(x + 1, y) > 0, c = f(x + 1, y + 1) > 0, d = f(x, y + 1) > 0, e = [];
  const T = () => h(x, y), B = () => h(x, y + 1), Lf = () => v(x, y), Rt = () => v(x + 1, y);
  switch (a | b << 1 | c << 2 | d << 3) {
    case 1: e.push([Lf(), T()]); break; case 2: e.push([T(), Rt()]); break; case 3: e.push([Lf(), Rt()]); break;
    case 4: e.push([Rt(), B()]); break; case 5: e.push([Lf(), T()], [Rt(), B()]); break; case 6: e.push([T(), B()]); break;
    case 7: e.push([Lf(), B()]); break; case 8: e.push([B(), Lf()]); break; case 9: e.push([B(), T()]); break;
    case 10: e.push([T(), Rt()], [B(), Lf()]); break; case 11: e.push([B(), Rt()]); break; case 12: e.push([Rt(), Lf()]); break;
    case 13: e.push([Rt(), T()]); break; case 14: e.push([T(), Lf()]); break;
  }
  for (const [s, t] of e) next.set(s, t);
}
let path = "";
while (next.size) {
  const start = next.keys().next().value, q = [];
  for (let k = start; next.has(k);) { q.push(pos[k]); const m = next.get(k); next.delete(k); k = m; }
  if (q.length < 8) continue;
  for (let r = 0; r < 7; r++) { const c = q.map(z => [...z]); q.forEach((z, i) => { const a = c.at(i - 1), b = c[(i + 1) % c.length]; z[0] = (a[0] + 2 * c[i][0] + b[0]) / 4; z[1] = (a[1] + 2 * c[i][1] + b[1]) / 4; }); }
  const g = q.filter((_, i) => i % 2 === 0), F = z => z.map(c => Math.round(c * S)), mid = i => F([(g[i][0] + g[(i + 1) % g.length][0]) / 2, (g[i][1] + g[(i + 1) % g.length][1]) / 2]);
  path += `M${mid(g.length - 1)}` + g.map((z, i) => `Q${F(z)} ${mid(i)}`).join("") + "Z";
}
const M = 3 * S;
require("fs").writeFileSync(__dirname + "/../assets/spinodal.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${M} ${M} ${W * S - 2 * M} ${H * S - 2 * M}"><path fill="#fff" fill-rule="evenodd" d="${path}"/></svg>\n`);
