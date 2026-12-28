// 바람과 중력을 받아 움직이는 탄성 곡면과, 그 위를 누르며 지나는 공(장애물)입니다. 네 모서리만 서로 다른 높이에 고정되어 안장 모양을 이룹니다.
// 곡면은 N×N 점으로 나누고, 이웃 점 사이의 길이를 유지하는 구속 조건을 작은 시간 간격마다 한 번씩 풉니다(XPBD).
// 바람의 힘은 곡면에 수직인 상대 속도에 비례합니다: F = c·A·(n·(w - v))·n. 공 안으로 들어간 점은 표면으로 밀어냅니다.
function sheet(N = 52, W = 6.35, H = 6.35) {
  const n = N * N, x = new Float64Array(3 * n), p = new Float64Array(3 * n), v = new Float64Array(3 * n), f = new Float64Array(3 * n), fixed = new Uint8Array(n);
  const dx = W / (N - 1), dy = H / (N - 1), GRAV = 5, AIR = 2.4, DAMP = .3, R = .95, C = 3.05, TILT = .85, GAP = .06, SUB = 8;
  const ball = { x: 0, y: 2, z: 0, r: R, vx: 0, vy: 0, vz: 0, aim: null };
  const I = [], J = [], L = [], S = [], link = (a, b, l, s) => { I.push(a); J.push(b); L.push(l); S.push(s); }, dg = Math.hypot(dx, dy);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, u = 2 * i / (N - 1) - 1, w = 2 * j / (N - 1) - 1;
    x[3 * k] = u * C; x[3 * k + 1] = -TILT * u * w; x[3 * k + 2] = w * C; if (i % (N - 1) === 0 && j % (N - 1) === 0) fixed[k] = 1;
    if (i + 1 < N) link(k, k + 1, dx, 2e-6); if (j + 1 < N) link(k, k + N, dy, 2e-6);
    if (i + 1 < N && j + 1 < N) { link(k, k + N + 1, dg, 2e-4); link(k + 1, k + N, dg, 2e-4); }
    if (i + 2 < N) link(k, k + 2, 2 * dx, 5e-4); if (j + 2 < N) link(k, k + 2 * N, 2 * dy, 5e-4);
  }
  const A = Int32Array.from(I, q => 3 * q), B = Int32Array.from(J, q => 3 * q), len = Float64Array.from(L), soft = Float64Array.from(S), m = A.length;
  let time = 0;
  function step(dt) {
    time += dt;
    // 바람: 아래에서 위로 받치는 흐름이 천천히 세졌다 약해지고, 물결처럼 곡면을 따라 지나갑니다.
    const gust = 2.2 + 1.5 * Math.sin(time * .55) + .8 * Math.sin(time * 1.27 + 1), side = 1.5 * Math.sin(time * .37 + .5);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = 3 * (j * N + i), l = k - (i ? 3 : 0), r = k + (i < N - 1 ? 3 : 0), t = k - (j ? 3 * N : 0), b = k + (j < N - 1 ? 3 * N : 0);
      const ax = x[r] - x[l], ay = x[r + 1] - x[l + 1], az = x[r + 2] - x[l + 2], bx = x[t] - x[b], by = x[t + 1] - x[b + 1], bz = x[t + 2] - x[b + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const q = Math.hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q;
      const wave = 2.6 * Math.sin(1.25 * x[k] - 2.3 * time + .6 * x[k + 2]) + 1.7 * Math.sin(1.5 * x[k + 2] + 2.9 * time - .5 * x[k]);
      const s = AIR * (nx * (side - v[k]) + ny * (gust + wave - v[k + 1]) + nz * (.3 * wave - v[k + 2]));
      f[k] = s * nx; f[k + 1] = s * ny - GRAV; f[k + 2] = s * nz;
    }
    // 공은 천천히 떠다니고, 포인터를 올리면 그쪽으로 따라갑니다.
    const g = ball.aim || [1.5 * Math.sin(time * .47), 1.4 * Math.sin(time * .71 + 1)], ty = -TILT * g[0] * g[1] / (C * C) + R - .75 + .35 * Math.sin(time * .9);
    const h = dt / SUB, damp = Math.exp(-DAMP * h);
    for (let c = 0; c < SUB; c++) {
      for (const [a, va, to] of [["x", "vx", g[0]], ["y", "vy", ty], ["z", "vz", g[1]]]) { ball[va] += h * (9 * (to - ball[a]) - 6 * ball[va]); ball[va] = Math.max(-5, Math.min(5, ball[va])); ball[a] += h * ball[va]; }
      for (let k = 0; k < n; k++) for (let d = 3 * k; d < 3 * k + 3; d++) { p[d] = x[d]; if (!fixed[k]) { v[d] = (v[d] + h * f[d]) * damp; x[d] += h * v[d]; } }
      for (let e = 0; e < m; e++) {
        const a = A[e], b = B[e], wa = fixed[a / 3] ? 0 : 1, wb = fixed[b / 3] ? 0 : 1; if (!(wa + wb)) continue;
        const X = x[b] - x[a], Y = x[b + 1] - x[a + 1], Z = x[b + 2] - x[a + 2], l = Math.sqrt(X * X + Y * Y + Z * Z) || 1e-9;
        const s = (l - len[e]) / (l * (wa + wb + soft[e] / (h * h)));
        x[a] += wa * s * X; x[a + 1] += wa * s * Y; x[a + 2] += wa * s * Z; x[b] -= wb * s * X; x[b + 1] -= wb * s * Y; x[b + 2] -= wb * s * Z;
      }
      const lim = R + GAP;
      for (let k = 0; k < 3 * n; k += 3) {
        if (fixed[k / 3]) continue;
        const X = x[k] - ball.x, Y = x[k + 1] - ball.y, Z = x[k + 2] - ball.z, q = X * X + Y * Y + Z * Z; if (q >= lim * lim) continue;
        const l = Math.sqrt(q) || 1e-9, s = lim / l; x[k] = ball.x + X * s; x[k + 1] = ball.y + Y * s; x[k + 2] = ball.z + Z * s;
      }
      for (let d = 0; d < 3 * n; d++) v[d] = (x[d] - p[d]) / h;
    }
  }
  return { N, x, v, ball, step, links: { A, B, len, soft }, get time() { return time; } };
}
if (typeof module !== "undefined") module.exports = sheet;
else for (const canvas of document.querySelectorAll("canvas.surface")) {
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true }); if (!gl) break;
  const sim = sheet(), N = sim.N, Q = 3, F = (N - 1) * Q + 1, fine = new Float32Array(F * F * 6), mid = new Float32Array(N * F * 3);
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 q; uniform mat3 R; uniform float asp, r; uniform vec3 c; out vec3 N, X;
  void main(){ X = R * (p*r + c); N = R * q; float w = 1. - X.z * .055; gl_Position = vec4(X.x * .246 / asp, (X.y + .62) * .246, -X.z * .12, w); }`;
  const FS = `#version 300 es
  precision highp float; in vec3 N, X; out vec4 o; uniform vec3 b; uniform float rad, white;
  void main(){
    vec3 V = normalize(vec3(-X.xy * .055, 1.)), M = normalize(N); if (white < .5 && dot(M, V) < 0.) M = -M;
    vec3 L = normalize(vec3(-.55, .7, .65)), H = normalize(L + V); float d = max(dot(M, L), 0.), nv = max(dot(M, V), 0.), h = max(dot(M, H), 0.);
    if (white > .5) {
      vec3 c = mix(vec3(.60,.65,.84), vec3(1.), .12 + .88 * smoothstep(-.25, .9, dot(M, L))) + pow(h, 90.) * .4 - pow(1. - nv, 3.) * vec3(.16,.13,.03);
      o = vec4(c, 1); return; }
    // 공이 곡면에 드리우는 그림자와, 가까운 곳이 어두워지는 효과
    vec3 e = b - X; float t = dot(e, L), s = sqrt(max(dot(e, e) - t * t, 0.)), sh = t > 0. ? 1. - smoothstep(rad * .72, rad * 1.25, s) : 0.;
    float k = length(e), ao = max(dot(M, e / k), 0.) * rad * rad / (k * k);
    float lit = d * (1. - .75 * sh);
    vec3 c = mix(vec3(.04,.06,.40), vec3(.21,.31,.98), .18 + .82 * lit) * (1. - .5 * ao);
    c += (pow(h, 14.) * .16 + pow(h, 70.) * .30) * (1. - sh) * vec3(.85,.9,1.) + pow(1. - nv, 3.) * vec3(.14,.20,.42);
    o = vec4(c, 1); }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(prog, sh); }
  gl.linkProgram(prog); gl.useProgram(prog); gl.enable(gl.DEPTH_TEST);
  const U = Object.fromEntries(["R", "asp", "r", "c", "b", "rad", "white"].map(k => [k, gl.getUniformLocation(prog, k)]));
  function mesh(cols, rows, data) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(), index = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i; index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); }
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, 12 * l); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW);
    return { vao, buf, count: index.length };
  }
  const globe = []; for (let j = 0; j <= 64; j++) for (let i = 0; i <= 96; i++) { const a = j / 64 * Math.PI, c = i / 96 * 2 * Math.PI, q = [Math.sin(a) * Math.cos(c), Math.cos(a), Math.sin(a) * Math.sin(c)]; globe.push(...q, ...q); }
  const cloth = mesh(F, F, fine), sphere = mesh(97, 65, new Float32Array(globe));
  // 계산 격자를 Catmull–Rom 곡선으로 세 배 촘촘하게 이어, 주름과 테두리를 매끈하게 그립니다.
  const cr = [0, 1, 2].map(k => { const t = k / Q; return [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (t * t * t - t * t) / 2]; });
  function smooth(src, dst, lines, sStep, sLine, dStep, dLine) {
    for (let l = 0; l < lines; l++) for (let i = 0; i < F; i++) {
      const k = Math.min(N - 2, i / Q | 0), w = i === F - 1 ? [0, 0, 1, 0] : cr[i - k * Q], o = l * sLine, a = o + Math.max(0, k - 1) * sStep, b = o + k * sStep, c = b + sStep, d = o + Math.min(N - 1, k + 2) * sStep, z = l * dLine + i * dStep;
      for (let q = 0; q < 3; q++) dst[z + q] = w[0] * src[a + q] + w[1] * src[b + q] + w[2] * src[c + q] + w[3] * src[d + q];
    }
  }
  function refine() {
    smooth(sim.x, mid, N, 3, 3 * N, 3, 3 * F); smooth(mid, fine, F, 3 * F, 3, 6 * F, 6);
    for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) {
      const k = 6 * (j * F + i), l = k - (i ? 6 : 0), r = k + (i < F - 1 ? 6 : 0), t = k - (j ? 6 * F : 0), b = k + (j < F - 1 ? 6 * F : 0);
      const ax = fine[r] - fine[l], ay = fine[r + 1] - fine[l + 1], az = fine[r + 2] - fine[l + 2], bx = fine[t] - fine[b], by = fine[t + 1] - fine[b + 1], bz = fine[t + 2] - fine[b + 2];
      fine[k + 3] = ay * bz - az * by; fine[k + 4] = az * bx - ax * bz; fine[k + 5] = ax * by - ay * bx;
    }
  }
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches, YAW = -.62, PITCH = .62;
  let before = 0, late = 0, seen = false, raf = 0, warm = false;
  const [ca, sa, cb, sb] = [Math.cos(YAW), Math.sin(YAW), Math.cos(PITCH), Math.sin(PITCH)], R = [ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca];
  const turn = (x, y, z) => [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z];
  function draw() {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (!w || !h || !seen) return;
    if (!warm) { warm = true; for (let i = 0; i < (still ? 200 : 60); i++) sim.step(1 / 60); }
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const b = sim.ball; refine();
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(U.R, false, R); gl.uniform1f(U.asp, w / h); gl.uniform3f(U.b, ...turn(b.x, b.y, b.z)); gl.uniform1f(U.rad, b.r);
    gl.bindVertexArray(cloth.vao); gl.bindBuffer(gl.ARRAY_BUFFER, cloth.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fine);
    gl.uniform3f(U.c, 0, 0, 0); gl.uniform1f(U.r, 1); gl.uniform1f(U.white, 0); gl.drawElements(gl.TRIANGLES, cloth.count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(sphere.vao); gl.uniform3f(U.c, b.x, b.y, b.z); gl.uniform1f(U.r, b.r); gl.uniform1f(U.white, 1); gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_INT, 0);
  }
  const loop = now => { raf = 0; late = Math.min(late + (now - before) / 1000, 2 / 60 + .001); before = now; let some = false; while (late >= 1 / 60 - .001) { sim.step(1 / 60); late -= 1 / 60; some = true; } if (some) draw(); go(); };
  const go = () => { if (seen && !still && !raf) raf = requestAnimationFrame(loop); };
  canvas.addEventListener("pointermove", e => { const q = canvas.getBoundingClientRect(), s = 1 / .246, X = ((e.clientX - q.left) / q.width * 2 - 1) * s * q.width / q.height, Y = (1 - (e.clientY - q.top) / q.height * 2) * s - .62; const S = -Y * cb / sb, lim = a => Math.max(-1.9, Math.min(1.9, a)); sim.ball.aim = [lim(R[0] * X + R[1] * Y + R[2] * S), lim(R[6] * X + R[7] * Y + R[8] * S)]; });
  for (const k of ["pointerleave", "pointercancel"]) canvas.addEventListener(k, () => { sim.ball.aim = null; });
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; draw(); go(); }).observe(canvas);
}
