// 매듭 곡면 위에서 Cahn–Hilliard 방정식 φ_t = Δ_S(φ³ - φ - ε²Δ_Sφ)를 풉니다: node tools/surface.js  →  data/surface.js
// Δ_S는 곡면의 Laplace–Beltrami 연산자입니다. 계량이 대각인 좌표(회전이 가장 적은 틀)에서 유한체적으로 이산화합니다.
const knot = require("../assets/surface.js"), M = 64, n0 = 400, g = knot(n0), n = n0, TWO = 2 * Math.PI;
const hs = g.h, ht = g.r * TWO / M, unit = ht; // 길이는 ht 단위(ε = 1)
const size = n * M, L = new Float64Array(size), w = i => g.turn * i / n; // frame은 이미 -turn·i/n만큼 돌아가 있음
for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const q = g.normal(i, j / M * TWO + w(i)); L[i * M + j] = 1 - g.r * (g.K[i][0] * q[0] + g.K[i][1] * q[1] + g.K[i][2] * q[2]); }
const shift = Math.round(g.turn / TWO * M), wrap = j => ((j % M) + M) % M;
const S = new Int32Array(size), Nn = new Int32Array(size), E = new Int32Array(size), O = new Int32Array(size);
for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const k = i * M + j; E[k] = i * M + wrap(j + 1); O[k] = i * M + wrap(j - 1); Nn[k] = i < n - 1 ? k + M : wrap(j + shift); S[k] = i ? k - M : (n - 1) * M + wrap(j - shift); }
const As = new Float64Array(size), At = new Float64Array(size), V = new Float64Array(size), rs = (unit / hs) ** 2, rt = (unit / ht) ** 2;
for (let k = 0; k < size; k++) { As[k] = rs * 2 / (L[k] + L[Nn[k]]); At[k] = rt * (L[k] + L[E[k]]) / 2; V[k] = 1 / L[k]; }
const lap = (a, out) => { for (let k = 0; k < size; k++) out[k] = V[k] * (As[k] * (a[Nn[k]] - a[k]) - As[S[k]] * (a[k] - a[S[k]]) + At[k] * (a[E[k]] - a[k]) - At[O[k]] * (a[k] - a[O[k]])); };
let top = 0, low = 9; for (let k = 0; k < size; k++) { top = Math.max(top, V[k] * (As[k] + As[S[k]] + At[k] + At[O[k]])); low = Math.min(low, L[k]); }
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
let p = Float64Array.from({ length: size }, () => .1 * (rnd() - .5)); const mu = new Float64Array(size), d = new Float64Array(size), DT = .4 / (top * top), T = 170;
const total = () => p.reduce((s, q, k) => s + q * L[k], 0), m0 = total();
for (let t = 0; t < T; t += DT) { lap(p, mu); for (let k = 0; k < size; k++) mu[k] = p[k] ** 3 - p[k] - mu[k]; lap(mu, d); for (let k = 0; k < size; k++) p[k] += DT * d[k]; }
console.log({ ratio: hs / ht, minStretch: low, dt: DT, turn: g.turn, shift, massDrift: total() - m0, max: Math.max(...p) });
const out = Buffer.alloc(size); // 비튼 틀의 각으로 옮겨 이음매 없이 이어지게 합니다.
for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const a = j - shift * i / n, b = Math.floor(a), s = a - b, q = (1 - s) * p[i * M + wrap(b)] + s * p[i * M + wrap(b + 1)]; out[i * M + j] = Math.max(0, Math.min(255, Math.round(127.5 + 105 * q))); }
if (!p.every(Number.isFinite)) throw new Error("발산했습니다. DT를 줄이세요.");
require("fs").writeFileSync(__dirname + "/../data/surface.js", `// tools/surface.js가 만든 파일입니다.\nwindow.SURFACE = { n: ${n}, m: ${M}, phi: "${out.toString("base64")}" };\n`);
