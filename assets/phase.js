// 보존형 Allen–Cahn 방정식과 비압축 Navier–Stokes 방정식을 결합한 두 유체 계산, WebGL2 표시.
//   φ_t + ∇·(uφ) = M[ -F'(φ)/ε² + Δφ + β(t)√(2F(φ)) ],   F(φ) = (φ²-1)²/4
//   u_t + (u·∇)u = -∇p + νΔu + σμ∇φ + f - ru,   ∇·u = 0,   μ = F'(φ)/ε² - Δφ
// h = Δt = 1, 엇갈린 격자(MAC), 투영법. 좌우는 벽(φ는 Neumann, u·n = 0), 위아래는 주기 경계.
// 화면 아래에는 보이지 않는 HIDDEN줄이 더 있습니다. 중력이 켜지면 빠져나간 유체를 여기서 모아(tank) 같은 양의 새 방울로 위에서 다시 내립니다.
// f는 파란 유체에만 걸리는 중력입니다. 처음에는 0이고, 첫 화면을 클릭할 때마다 켜지고 꺼집니다. 글자는 장애물(mask)입니다. 글자 둘레에서 u·n = 0이고, 그 안은 φ = -1로 유지합니다.
{
  const canvas = document.getElementById("phase"), hero = document.getElementById("hero");
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const E2 = 1.7, M = .14, NU = .12, SIGMA = .5, DRAG = .004, G = .004, SWAY = .35, OMEGA = 1.75, SWEEPS = 8, HIDDEN = 44;
  let W, H, V, tank, phi, next, mu, mask, ou, ov, u, v, un, vn, pr, div, mass, steps, narrow;
  let playing = !still, visible = true, raf = 0;
  let forced = false, gain = 0; // 외력의 켜짐 여부와 현재 세기(0~1)


  // 첫 화면의 글자를 PAD만큼 부풀려 격자에 그려 장애물로 씁니다. ou, ov는 유체가 지날 수 있는 격자 면(1)과 벽(0)입니다.
  const PAD = 18, pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  function obstacles() {
    pen.canvas.width = W; pen.canvas.height = V;
    pen.setTransform(W / hero.clientWidth, 0, 0, V / hero.clientHeight, 0, 0);
    pen.lineWidth = 2 * PAD; pen.lineJoin = "round";
    const base = hero.getBoundingClientRect(), range = document.createRange();
    for (const root of [hero.querySelector("div"), document.querySelector("#nav .brand")]) {
      if (!root) continue;
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node; (node = walk.nextNode());) {
        const s = getComputedStyle(node.parentElement);
        pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        for (let i = 0; i < node.length; i++) {
          const ch = node.data[i];
          if (!ch.trim()) continue;
          range.setStart(node, i); range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect(), m = pen.measureText(ch);
          if (!r.width) continue;
          const x = r.left - base.left, y = r.top - base.top + (r.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
          pen.strokeText(ch, x, y); pen.fillText(ch, x, y);
        }
      }
    }
    const a = pen.getImageData(0, 0, W, V).data;
    for (let i = 0; i < W * V; i++) mask[i] = a[4 * i + 3] / 255;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      ou[i] = x && mask[i] < .5 && mask[i - 1] < .5 ? 1 : 0;
      ov[i] = mask[i] < .5 && mask[y ? i - W : i + W * (H - 1)] < .5 ? 1 : 0;
    }
  }

  // 반응·확산 한 스텝. β는 전체 φ의 합을 목표값(mass)으로 유지합니다.
  function react(m) {
    let num = 0, den = 0, sum = 0;
    for (let i = 0; i < phi.length; i++) { const p = phi[i], g = 1 - p * p; num += p * g; den += g; sum += p; }
    const beta = (-num / E2 + (mass - sum)) / (den + 1e-6);
    for (let y = 0, i = 0; y < H; y++) {
      const up = y ? -W : W * (H - 1), dn = y < H - 1 ? W : -W * (H - 1);
      for (let x = 0; x < W; x++, i++) {
        const p = phi[i], g = 1 - p * p;
        const lap = phi[i + up] + phi[i + dn] + phi[x ? i - 1 : i] + phi[x < W - 1 ? i + 1 : i] - 4 * p;
        const c = -p * g / E2 - lap;
        mu[i] = c > .3 ? .3 : c < -.3 ? -.3 : c; // 급격한 경계에서 표면장력이 튀지 않게 제한
        const q = p + m * (beta * g - c) - .1 * mask[i] * (p + 1);
        next[i] = q > 1 ? 1 : q < -1 ? -1 : q;
      }
    }
    [phi, next] = [next, phi];
  }

  // 유량 형태의 이류. van Leer 제한자를 써서 φ의 합을 보존하고 진동을 막습니다.
  const limited = (a, b, c, vel) => { // a: 상류의 상류, b: 상류, c: 하류
    const d = c - b, e = b - a;
    return b + (d * e > 0 ? (1 - Math.abs(vel)) * d * e / (d + e) : 0);
  };
  function advect(dt) {
    for (const X of [true, false]) {
      const vel = X ? u : v, n = W * H;
      next.set(phi);
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        const c = vel[i] * dt;
        if (!c) continue;
        let b, a, d; // b: 앞 칸, a: 그 앞 칸, d: 다음 칸
        if (X) { b = i - 1; a = x > 1 ? i - 2 : b; d = x < W - 1 ? i + 1 : i; }
        else { b = y ? i - W : i - W + n; a = y > 1 ? i - 2 * W : i - 2 * W + n; d = y < H - 1 ? i + W : i + W - n; }
        const f = c * (c > 0 ? limited(phi[a], phi[b], phi[i], c) : limited(phi[d], phi[i], phi[b], c));
        next[i] += f; next[b] -= f;
      }
      // 방향별로 나눠 풀 때 생기는 1차원 압축을 보정합니다.
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        const out = X ? (x < W - 1 ? vel[i + 1] : 0) : vel[y < H - 1 ? i + W : i + W - n];
        next[i] += phi[i] * dt * (out - vel[i]);
      }
      [phi, next] = [next, phi];
    }
  }

  function sample(a, x, y) {
    x = x < 0 ? 0 : x > W - 1.001 ? W - 1.001 : x; y = y < 0 ? y + H : y >= H ? y - H : y;
    const X = x | 0, Y = y | 0, s = x - X, t = y - Y, i = Y * W + X, j = Y < H - 1 ? i + W : X;
    return (1 - t) * ((1 - s) * a[i] + s * a[i + 1]) + t * ((1 - s) * a[j] + s * a[j + 1]);
  }

  function flow() {
    gain += Math.max(-.03, Math.min(.03, (forced ? 1 : 0) - gain)); // 약 0.5초에 걸쳐 켜지고 꺼짐
    // 중력의 방향은 좌우로 천천히 기울어져, 방울이 한 줄로만 흐르지 않게 합니다.
    const gy = gain * G * (narrow ? 1.3 : 1), gx = gy * SWAY * Math.sin(steps * .009);
    // 1. 속도의 이류(semi-Lagrangian), 점성, 표면장력, 외력
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const dn = y < H - 1 ? i + W : x, up = y ? i - W : i + W * (H - 1), rt = x < W - 1 ? i + 1 : i, lf = x ? i - 1 : i;
      if (ou[i]) {
        const a = u[i], b = (v[i] + v[lf] + v[dn] + v[dn - 1]) / 4;
        const lap = (x < W - 1 ? u[rt] : 0) + u[lf] + u[up] + u[dn] - 4 * a;
        un[i] = (sample(u, x - a, y - b) + NU * lap + SIGMA * (mu[i] + mu[lf]) / 2 * (phi[i] - phi[lf]) + gx * (2 + phi[i] + phi[lf]) / 4) * (1 - DRAG);
      } else un[i] = 0;
      if (ov[i]) {
        const b = v[i], a = (u[i] + u[up] + (x < W - 1 ? u[rt] + u[up + 1] : 0)) / 4;
        const lap = v[dn] + v[up] + v[lf] + v[rt] - 4 * b;
        vn[i] = (sample(v, x - a, y - b) + NU * lap + SIGMA * (mu[i] + mu[up]) / 2 * (phi[i] - phi[up]) + gy * (2 + phi[i] + phi[up]) / 4) * (1 - DRAG);
      } else vn[i] = 0;
    }
    [u, un] = [un, u]; [v, vn] = [vn, v];
    project();
  }

  // 2. 압력 Poisson 방정식(red-black SOR, 직전 압력에서 시작)을 풀어 ∇·u = 0으로 투영
  function project() {
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++)
      div[i] = (x < W - 1 ? u[i + 1] : 0) - u[i] + v[y < H - 1 ? i + W : x] - v[i];
    for (let k = 0; k < SWEEPS * 2; k++) for (let y = 0; y < H; y++) for (let x = (y + k) & 1; x < W; x += 2) {
      const i = y * W + x;
      let s = -div[i], n = 0;
      if (ou[i]) { s += pr[i - 1]; n++; } if (x < W - 1 && ou[i + 1]) { s += pr[i + 1]; n++; }
      const up = y ? i - W : i + W * (H - 1), dn = y < H - 1 ? i + W : x;
      if (ov[i]) { s += pr[up]; n++; } if (ov[dn]) { s += pr[dn]; n++; }
      if (n) pr[i] += OMEGA * (s / n - pr[i]);
    }
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { if (ou[i]) u[i] -= pr[i] - pr[i - 1]; if (ov[i]) v[i] -= pr[i] - pr[y ? i - W : i + W * (H - 1)]; }
  }

  function rain() {
    if (!gain) return;
    for (let i = W * (V + 3); i < W * (V + 13); i++) { const d = .2 * gain * (phi[i] + 1); phi[i] -= d; mass -= d; tank += d; }
    // 보이지 않는 구간의 빈자리에 크고 납작한 방울을 만들어, 뭉친 채로 위에서 내려오게 합니다.
    for (let k = 0; k < 3; k++) {
      const b = narrow ? 6 + 5 * Math.random() : 7 + 6 * Math.random(), a = b * (1.2 + .6 * Math.random());
      const x0 = a + 2 + Math.random() * (W - 2 * a - 4), y0 = V + 28;
      if (tank < 6.6 * a * b + (narrow ? .25 * (mass + W * H + tank) : 0)) continue;
      let free = true;
      for (let y = y0 - 10; free && y <= y0 + 13; y += 4) for (let x = Math.max(0, Math.floor(x0 - a - 4)); x < Math.min(W, x0 + a + 4); x++) if (phi[W * y + x] > -.8) { free = false; break; }
      if (!free) continue;
      for (let y = V + 14; y < H; y++) for (let x = Math.max(0, Math.floor(x0 - a - 5)); x < Math.min(W, x0 + a + 5); x++) {
        const i = y * W + x, q = Math.tanh(b * (1 - Math.hypot((x - x0) / a, (y - y0) / b)) / 1.8);
        if (q > phi[i]) { mass += q - phi[i]; tank -= q - phi[i]; phi[i] = q; }
      }
    }
  }

  function step() {
    flow();
    let top = 0;
    for (let i = 0; i < u.length; i++) { const a = Math.abs(u[i]), b = Math.abs(v[i]); if (a > top) top = a; if (b > top) top = b; }
    const n = Math.min(6, Math.ceil(top / .45)) || 1;
    for (let k = 0; k < n; k++) advect(1 / n);
    rain();
    react(M);
    steps++;
  }

  function seed() {
    const make = () => new Float32Array(W * H);
    [phi, next, mu, mask, ou, ov, u, v, un, vn, pr, div] = Array.from({ length: 12 }, make);
    const waves = Array.from({ length: 26 }, () => { const a = Math.random() * 6.283, k = .13 + Math.random() * .13; return [k * Math.cos(a), k * Math.sin(a), Math.random() * 6.283]; });
    steps = 0; tank = 0; obstacles();
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const m = mask[i];
      let n = 0; for (const w of waves) n += Math.sin(w[0] * x + w[1] * y + w[2]);
      phi[i] = Math.tanh(n * .32 - .45) * (1 - m) - m;
    }
    mass = phi.reduce((a, b) => a + b, 0);
    for (let i = 0; i < 120; i++) react(.16);
    mass = phi.reduce((a, b) => a + b, 0);
  }

  const VS = `#version 300 es
  in vec2 p; out vec2 uv; void main(){ uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0, 1); }`;
  const FS = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D f; uniform vec2 n; uniform float r; // r: 화면에 보이는 줄의 비율
  float s(vec2 u){ // 3차 B-스플라인 보간
    vec2 x = u * n - .5, i = floor(x), t = x - i, a = 1. - t;
    vec2 w0 = a*a*a/6., w1 = (4. - 6.*t*t + 3.*t*t*t)/6., w3 = t*t*t/6., w2 = 1. - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1/g0)/n, h1 = (i + 1.5 + w3/g1)/n;
    return g0.y*(g0.x*texture(f,h0).r + g1.x*texture(f,vec2(h1.x,h0.y)).r) + g1.y*(g0.x*texture(f,vec2(h0.x,h1.y)).r + g1.x*texture(f,h1).r);
  }
  void main(){
    vec2 e = 1./n, q = vec2(uv.x, uv.y * r); float v = s(q);
    vec2 g = vec2(s(q+vec2(e.x,0)) - s(q-vec2(e.x,0)), s(q+vec2(0,e.y)) - s(q-vec2(0,e.y)));
    float a = smoothstep(-fwidth(v), fwidth(v), v);
    vec3 N = normalize(vec3(-g * 1.5, .62)), L = normalize(vec3(-.55, -.75, .62));
    float d = max(dot(N, L), 0.), spec = pow(max(dot(reflect(-L, N), vec3(0,0,1)), 0.), 26.);
    vec3 body = mix(vec3(.30,.45,1.), vec3(.075,.10,.66), smoothstep(0., 1.05, uv.y + .25*(uv.x-.6)));
    vec3 c = body * (.52 + .78*d) + vec3(.55,.78,1.) * pow(1. - N.z, 2.) * max(-dot(normalize(g + 1e-5), normalize(vec2(.55,.75))), 0.) * .5 + spec * .75;
    float sh = smoothstep(-1., .9, s(q - e * vec2(2.4, 4.6)));
    vec3 ground = mix(vec3(1), vec3(.80,.835,.95), sh * .75);
    o = vec4(mix(ground, c, a), 1);
  }`;

  function fit() {
    const w = hero.clientWidth, h = hero.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (!w || !h) return;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const isNarrow = w <= 700, cell = isNarrow ? 3.4 : Math.max(4.6, w / 300);
    const nw = Math.round(w / cell), nh = 2 * Math.round(h / cell / 2); // 주기 경계의 red-black 순서 때문에 짝수
    const changed = !phi || narrow !== isNarrow || Math.abs(nw - W) > W * .08 || Math.abs(nh - V) > V * .2;
    if (changed) { narrow = isNarrow; W = nw; V = nh; H = V + HIDDEN; seed(); if (still) for (let i = 0; i < 300; i++) react(.16); }
    else obstacles();
  }

  let nUniform, rUniform;
  function setup() {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program, sh);
    }
    gl.bindAttribLocation(program, 0, "p"); gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    nUniform = gl.getUniformLocation(program, "n"); rUniform = gl.getUniformLocation(program, "r");
  }
  function draw() {
    if (!phi) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, W, H, 0, gl.RED, gl.FLOAT, phi);
    gl.uniform2f(nUniform, W, H); gl.uniform1f(rUniform, V / H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let drawn = 0;
  function frame(now) {
    raf = 0;
    if (now - drawn > 14) { drawn = now; if (phi) step(); draw(); }
    run();
  }
  const run = () => { if (playing && visible && !raf) raf = requestAnimationFrame(frame); };

  if (gl) {
    setup(); fit(); draw(); run();
    document.fonts.ready.then(() => { if (!phi) return; if (steps < 120) seed(); else obstacles(); draw(); });
    new ResizeObserver(() => { fit(); draw(); }).observe(hero);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(hero);
    // 커서는 방울을 만들지 않고, 지나간 방향으로 유체를 밉니다.
    let last = null, press = null, known = false;
    const hint = document.getElementById("hint");
    try { known = localStorage.getItem("hint") === "done"; } catch {}
    if (hint && playing && !known) hint.hidden = false;
    // 클릭(또는 탭)하면 외력을 켜고 끕니다. 끌어서 휘저은 경우는 클릭으로 치지 않습니다.
    hero.addEventListener("pointerdown", ev => { press = [ev.clientX, ev.clientY]; });
    hero.addEventListener("click", ev => {
      if (!playing || press && Math.hypot(ev.clientX - press[0], ev.clientY - press[1]) > 8) return;
      forced = !forced;
      if (hint && !hint.classList.contains("gone")) { // 한 번 클릭한 방문자에게는 다음부터 보이지 않습니다.
        hint.classList.add("gone");
        try { localStorage.setItem("hint", "done"); } catch {}
      }
    });
    hero.addEventListener("pointerleave", () => { last = null; });
    hero.addEventListener("pointermove", ev => {
      const r = hero.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, y = (ev.clientY - r.top) / r.height * V, now = ev.timeStamp;
      const from = last; last = { x, y, now };
      if (!playing || !from || now - from.now > 120) return;
      const dt = Math.max(1, (now - from.now) / 16.7), lim = q => Math.max(-1.1, Math.min(1.1, q / dt));
      const px = lim(x - from.x), py = lim(y - from.y), R = 10;
      for (let j = Math.max(0, y - 2 * R | 0); j < Math.min(H, y + 2 * R); j++) for (let i = Math.max(1, x - 2 * R | 0); i < Math.min(W, x + 2 * R); i++) {
        const k = j * W + i, w = .22 * Math.exp(-((i - x) ** 2 + (j - y) ** 2) / (R * R)) * (1 - mask[k]);
        u[k] += (px - u[k]) * w; v[k] += (py - v[k]) * w;
      }
    });
  } else {
    canvas.remove();
  }
}
