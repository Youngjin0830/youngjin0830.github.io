// 연구 카드의 움직이는 그림 세 개입니다. 모두 화면에서 바로 계산하고 WebGL2로 그립니다. (물방울 카드는 drop.js)
{
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const program = (gl, vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n" + src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const at = {}; return { p, u: k => k in at ? at[k] : at[k] = gl.getUniformLocation(p, k) };
  };
  const FULL = "in vec2 p; out vec2 s; void main(){ s = p; gl_Position = vec4(p, 0, 1); }";
  const triangle = gl => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  // 크기 맞추기, 화면에 보일 때만 돌리기, 움직임 줄이기 설정, 느린 기기에서 해상도 낮추기를 한곳에서 처리합니다.
  function stage(canvas, gl, frame, warm = 0) {
    let seen = false, raf = 0, before = 0, fresh = true, sharp = 1, slow = 0;
    const draw = dt => {
      const d = Math.max(1.5, Math.min(devicePixelRatio || 1, 2)) * sharp, w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h); frame(dt, w, h, d);
    };
    const loop = now => { raf = 0; slow = Math.max(0, slow + (now - before > 30 && now - before < 400 ? 1 : -1)); if (slow > 24 && sharp > .5) { sharp *= .75; slow = 0; } draw(Math.min(.05, (now - before) / 1000)); before = now; go(); };
    const go = () => { if (seen && !still && !raf) raf = requestAnimationFrame(loop); };
    const show = () => { if (!seen) return; if (fresh) { fresh = false; for (let i = 0; i < (still ? warm : 0); i++) draw(1 / 30); } draw(0); go(); };
    new ResizeObserver(show).observe(canvas);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; before = performance.now(); show(); }, { rootMargin: "80px" }).observe(canvas);
  }

  // 1. 휘젓는 흐름 속의 Cahn–Hilliard: φ_t + ∇·(uφ) = Δ(φ³ - φ - ε²Δφ). 면을 드나드는 양으로 계산해 전체 양이 보존됩니다.
  function mix(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true });
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) return false;
    const X = 288, Y = 192; triangle(gl);
    const step = program(gl, FULL, `out vec4 o; uniform sampler2D f; uniform float t; uniform vec4 m; uniform vec2 v; const ivec2 n = ivec2(${X}, ${Y});
      float g(ivec2 c, int x, int y){ return texelFetch(f, (c + ivec2(x, y) + n) % n, 0).r; }
      // 흐름 함수 ψ에서 속도를 얻으므로 발산이 정확히 0입니다. 뒤의 항은 포인터가 휘젓는 소용돌이 한 쌍입니다.
      float psi(vec2 x){ const float k = 6.2831853; vec2 q = x / vec2(n);
        float a = 11. * sin(k * (q.x + .13 * sin(t * .11)) + 1.1 * sin(t * .07)) * cos(k * q.y + .09 * t) + 6.5 * sin(k * (2. * q.x - q.y) + .17 * t) + 5. * cos(k * (q.x + 2. * q.y) - .13 * t);
        vec2 d = x - m.xy; return a + (v.x * d.y - v.y * d.x) * exp(-dot(d, d) / 260.); }
      void main(){ ivec2 c = ivec2(gl_FragCoord.xy);
        float a = g(c,0,0), l = g(c,-1,0), r = g(c,1,0), b = g(c,0,-1), u = g(c,0,1), lb = g(c,-1,-1), rb = g(c,1,-1), lu = g(c,-1,1), ru = g(c,1,1), L = l + r + b + u - 4. * a;
        #define MU(q, S) ((q)*(q)*(q) - (q) - 1.15 * ((S) - 4. * (q)))
        float lap = MU(l, g(c,-2,0) + a + lb + lu) + MU(r, g(c,2,0) + a + rb + ru) + MU(b, g(c,0,-2) + a + lb + rb) + MU(u, g(c,0,2) + a + lu + ru) - 4. * (a*a*a - a - 1.15 * L);
        vec2 x = vec2(c); float p0 = psi(x), p1 = psi(x + vec2(1,0)), p2 = psi(x + vec2(0,1)), p3 = psi(x + 1.);
        float adv = .5 * ((p3 - p1) * (a + r) - (p2 - p0) * (l + a) - (p3 - p2) * (a + u) + (p1 - p0) * (b + a));
        o = vec4(a + .018 * (lap - adv), 0, 0, 1); }`);
    const paint = program(gl, FULL, `in vec2 s; out vec4 o; uniform sampler2D f; uniform vec2 view; const vec2 n = vec2(${X}, ${Y});
      float cub(vec2 x){ vec2 i = floor(x - .5), t = x - .5 - i; vec4 wx, wy; vec2 q = 1. - t;
        wx = vec4(q.x*q.x*q.x, 4. - 6.*t.x*t.x + 3.*t.x*t.x*t.x, 0, t.x*t.x*t.x) / 6.; wx.z = 1. - wx.x - wx.y - wx.w; wy = vec4(q.y*q.y*q.y, 4. - 6.*t.y*t.y + 3.*t.y*t.y*t.y, 0, t.y*t.y*t.y) / 6.; wy.z = 1. - wy.x - wy.y - wy.w;
        float a = 0.; for (int k = 0; k < 4; k++) for (int j = 0; j < 4; j++) a += wx[j] * wy[k] * texelFetch(f, (ivec2(i) + ivec2(j - 1, k - 1) + 2 * ivec2(n)) % ivec2(n), 0).r; return a; }
      void main(){ vec2 x = n * .5 + s * view; float a = cub(x), e = .9; vec2 d = vec2(cub(x + vec2(e,0)) - cub(x - vec2(e,0)), cub(x + vec2(0,e)) - cub(x - vec2(0,e)));
        float w = max(fwidth(a), 1e-4), k = smoothstep(-w, w, a), h = smoothstep(-.1, 1., a);
        // 방울의 가장자리를 둥글게 세워 도자기처럼 빛을 받게 합니다.
        vec3 N = normalize(vec3(-d * 1.15, .62 + .5 * h)), L = normalize(vec3(-.5, .75, .75)), H = normalize(L + vec3(0,0,1)); float D = max(dot(N, L), 0.);
        vec3 c = mix(vec3(.50,.58,.98), vec3(1.), smoothstep(.25, .92, D)) + pow(max(dot(N, H), 0.), 40.) * .3;
        float sh = smoothstep(-.15, .9, cub(x + vec2(-1.7, 2.6))) * (1. - k) * .32;
        o = vec4(c, 1) * k + vec4(.02, .03, .25, 1) * sh * (1. - k); }`);
    const noise = new Float32Array(X * Y); let sum = 0; for (let i = 0; i < X * Y; i++) sum += noise[i] = Math.random() * .3 - .15; for (let i = 0; i < X * Y; i++) noise[i] -= sum / (X * Y) + .06;
    const tex = [0, 1].map(() => { const t = gl.createTexture(), b = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, X, Y, 0, gl.RED, gl.FLOAT, noise); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, b }; });
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
    let time = 0, k = 0, owed = 0, born = 900, last = null, view = [1, 1]; const m = [0, 0], v = [0, 0];
    canvas.parentNode.addEventListener("pointermove", e => {
      const q = canvas.getBoundingClientRect(), x = X / 2 + ((e.clientX - q.left) / q.width * 2 - 1) * view[0], y = Y / 2 + (1 - (e.clientY - q.top) / q.height * 2) * view[1];
      if (last && e.timeStamp > last[2]) { const d = Math.min(40, e.timeStamp - last[2]) + 8; v[0] += (x - last[0]) / d * 1.2; v[1] += (y - last[1]) / d * 1.2; const l = Math.hypot(...v); if (l > 1.3) { v[0] *= 1.3 / l; v[1] *= 1.3 / l; } }
      last = [x, y, e.timeStamp]; m[0] = x; m[1] = y;
    });
    stage(canvas, gl, (dt, w, h) => {
      gl.useProgram(step.p); gl.viewport(0, 0, X, Y); gl.uniform2f(step.u("v"), ...v); gl.uniform4f(step.u("m"), ...m, 0, 0);
      owed = Math.min(owed + dt * 1500, 60); let n = Math.floor(owed); owed -= n; if (born > 0) { const q = Math.min(born, still ? 900 : 60); n += q; born -= q; }
      for (let i = 0; i < n; i++) { gl.uniform1f(step.u("t"), time); gl.bindFramebuffer(gl.FRAMEBUFFER, tex[1 - k].b); gl.bindTexture(gl.TEXTURE_2D, tex[k].t); gl.drawArrays(gl.TRIANGLES, 0, 3); k = 1 - k; time += .018; }
      v[0] *= Math.exp(-dt * 3); v[1] *= Math.exp(-dt * 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(paint.p); gl.bindTexture(gl.TEXTURE_2D, tex[k].t);
      const half = Math.min(118, 92 * w / h); view = [half, half * h / w]; gl.uniform2f(paint.u("view"), ...view); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }, 40);
    canvas.field = () => { const a = new Float32Array(X * Y * 4), f = new Float32Array(X * Y); gl.bindFramebuffer(gl.FRAMEBUFFER, tex[k].b); gl.readPixels(0, 0, X, Y, gl.RGBA, gl.FLOAT, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (let i = 0; i < f.length; i++) f[i] = a[4 * i]; return f; };
    return true;
  }

  // 2. 방울 속의 순환. 움직이는 둥근 방울 안쪽 흐름의 정확한 해(Hill 소용돌이, Hadamard–Rybczynski 흐름과 같은 꼴) 두 개를 겹쳐 입자를 실어 나릅니다.
  // u_ρ = kρz, u_z = k(1 - 2ρ² - z²): 발산이 0이고 구면을 뚫고 나가지 않습니다.
  function beads(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true }); if (!gl) return false;
    const N = innerWidth < 700 ? 2200 : 3400, pos = new Float32Array(3 * N), data = new Float32Array(5 * N), order = new Uint32Array(N), depth = new Float32Array(N);
    const A0 = [Math.sin(.5), Math.cos(.5), 0]; // 처음 색은 이 축에 대한 흐름 함수 ρ²(1 - r²)의 크기로 나눕니다.
    let s = 11; const rand = () => (s = s * 16807 % 2147483647) / 2147483647, kind = new Uint8Array(N), size = new Float32Array(N);
    for (let i = 0; i < N; i++) { let x, y, z; do { x = 2 * rand() - 1; y = 2 * rand() - 1; z = 2 * rand() - 1; } while (x * x + y * y + z * z > 1); pos.set([x, y, z], 3 * i); const q = x * A0[0] + y * A0[1] + z * A0[2], e = x * x + y * y + z * z, f = (e - q * q) * (1 - e) * 4; kind[i] = f > .56 ? 0 : f > .24 ? 1 : 2; size[i] = .013 + .026 * rand() ** 2.5; order[i] = i; }
    const dots = program(gl, `layout(location=0) in vec4 p; layout(location=1) in float k; uniform float asp, px; out float K, Z, R;
      void main(){ float w = 1. - p.z * .24; K = k; Z = p.z; R = p.w * px / w; gl_Position = vec4(p.x * .80 / asp, p.y * .80, -p.z * .5, w); gl_PointSize = 2. * R + 2.; }`, `
      in float K, Z, R; out vec4 o; void main(){ vec2 q = (gl_PointCoord * 2. - 1.) * (R + 1.) / R; q.y = -q.y; float l = length(q), a = clamp((1. - l) * R + .5, 0., 1.); if (a <= 0.) discard;
        vec3 N = vec3(q, sqrt(max(0., 1. - l * l))), L = normalize(vec3(-.5, .75, .7)), H = normalize(L + vec3(0,0,1)); float D = max(dot(N, L), 0.);
        vec3 b = K < .5 ? vec3(.10,.20,.95) : K < 1.5 ? vec3(.50,.66,1.) : vec3(.93,.95,1.);
        vec3 c = b * (.42 + .75 * D) + pow(max(dot(N, H), 0.), 50.) * .75; float f = smoothstep(-1.05, .75, Z);
        o = vec4(mix(vec3(.84,.875,.97), c, .10 + .90 * f), 1) * a; }`);
    const shell = program(gl, FULL, `in vec2 s; out vec4 o; uniform float asp; uniform int back; void main(){ vec2 x = vec2(s.x * asp, s.y) / .826; float l = length(x), px = fwidth(x.y), a = clamp((1. - l) / px + .5, 0., 1.);
        if (back == 1) { vec2 g = (x - vec2(.10, -1.075)) / vec2(.80, .075); float sh = exp(-dot(g, g) * 1.6) * .30; vec4 c = vec4(.03, .05, .22, 1) * sh; vec3 w = mix(vec3(.985,.99,1.), vec3(.80,.85,.97), smoothstep(-.7, .9, length(x - vec2(-.3, .38)) - .35)); o = mix(c, vec4(w, 1), a * .92); return; }
        vec3 N = vec3(x, sqrt(max(0., 1. - l * l))); float F = pow(1. - N.z, 2.6);
        vec3 r = reflect(vec3(0,0,-1), N); vec2 q = r.xy / (1.15 + r.z); 
        float box = smoothstep(.02, -.02, max(abs(q.x + .52 + .12 * q.y) - .17, abs(q.y - .50) - .23)) * (1. - .55 * smoothstep(.6, .3, q.y)), low = smoothstep(.10, -.10, max(abs(q.x - .52) - .10, abs(q.y + .50) - .16));
        float A = clamp(F * .62 + box * .62 + low * .22, 0., 1.); vec3 c = mix(vec3(.30,.42,1.), vec3(1.), clamp((box * .9 + low * .7) / max(A, .01), 0., 1.));
        o = vec4(c, 1) * A * a; }`);
    const quad = gl.createVertexArray(), cloud = gl.createVertexArray(); gl.bindVertexArray(quad); triangle(gl);
    gl.bindVertexArray(cloud); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let time = 0, spin = 0, push = 0, last = null; const axis = (a, b) => [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
    canvas.addEventListener("pointermove", e => { if (last !== null) push = Math.max(-5, Math.min(5, push + (e.clientX - last) * .02)); last = e.clientX; }); canvas.addEventListener("pointerleave", () => { last = null; });
    function move(h) {
      const A = axis(.5 + .12 * Math.sin(time * .21), time * .05), B = axis(1.45, 1 + time * .17), ka = .62, kb = .07 * Math.sin(time * .33), sw = .35;
      const flow = (x, y, z, o) => { const r2 = x * x + y * y + z * z; o[0] = o[1] = o[2] = 0;
        for (const [a, k] of [[A, ka], [B, kb]]) { const q = x * a[0] + y * a[1] + z * a[2], c = k * (1 - 2 * r2); // 벡터로 쓰면 u = k[(x·a)x + (1 - 2r²)a]
          o[0] += k * q * x + c * a[0]; o[1] += k * q * y + c * a[1]; o[2] += k * q * z + c * a[2]; }
        o[0] += sw * (A[1] * z - A[2] * y); o[1] += sw * (A[2] * x - A[0] * z); o[2] += sw * (A[0] * y - A[1] * x); };
      const u = [0, 0, 0];
      for (let i = 0; i < 3 * N; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2]; flow(x, y, z, u); flow(x + .5 * h * u[0], y + .5 * h * u[1], z + .5 * h * u[2], u); let a = x + h * u[0], b = y + h * u[1], c = z + h * u[2]; const l = a * a + b * b + c * c; if (l > 1) { const q = 1 / Math.sqrt(l); a *= q; b *= q; c *= q; } pos[i] = a; pos[i + 1] = b; pos[i + 2] = c; }
    }
    canvas.points = pos; canvas.advance = move;
    stage(canvas, gl, (dt, w, h) => {
      time += dt; move(dt * .8); spin += dt * (.12 + push); push *= Math.exp(-dt * 2.2);
      const c = Math.cos(spin), q = Math.sin(spin), ct = Math.cos(.22), st = Math.sin(.22), tmp = canvas.tmp ||= new Float32Array(3 * N);
      for (let i = 0; i < N; i++) { const x = .955 * pos[3 * i], y = .955 * pos[3 * i + 1], z = .955 * pos[3 * i + 2], X = c * x + q * z, Z = c * z - q * x; tmp[3 * i] = X; tmp[3 * i + 1] = ct * y - st * Z; tmp[3 * i + 2] = depth[i] = ct * Z + st * y; }
      order.sort((a, b) => depth[a] - depth[b]);
      for (let j = 0; j < N; j++) { const i = order[j]; data[5 * j] = tmp[3 * i]; data[5 * j + 1] = tmp[3 * i + 1]; data[5 * j + 2] = tmp[3 * i + 2]; data[5 * j + 3] = size[i]; data[5 * j + 4] = kind[i]; }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const asp = w / h;
      gl.useProgram(shell.p); gl.bindVertexArray(quad); gl.uniform1f(shell.u("asp"), asp); gl.uniform1i(shell.u("back"), 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(dots.p); gl.bindVertexArray(cloud); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.uniform1f(dots.u("asp"), asp); gl.uniform1f(dots.u("px"), h * .5 * .80); gl.drawArrays(gl.POINTS, 0, N);
      gl.useProgram(shell.p); gl.bindVertexArray(quad); gl.uniform1i(shell.u("back"), 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }, 60);
    return true;
  }

  // 3. 공간으로 퍼지는 감염병(SIRS): S_t = -βSI + KδR_K, I_t = βSI - γI + DΔI. 회복한 사람은 면역 단계 R_1..R_K(K = 8)를 차례로 지나 다시 감염될 수 있게 됩니다. 높이와 밝기는 감염자 수입니다.
  function wave(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true }); if (!gl) return false;
    const N = 128, n = N * N, K = 8, BETA = 1.6, GAMMA = .35, DELTA = .022 * K, D = .24, H = .1; let S = new Float32Array(n).fill(1), I = new Float32Array(n), J = new Float32Array(n); const R = new Float32Array(K * n);
    let clock = 0, next = 0, seed = 5; const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    function outbreak(x, y) { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = Math.round(x) + i, b = Math.round(y) + j; if (a > 0 && b > 0 && a < N - 1 && b < N - 1) { const c = a + N * b, q = Math.min(S[c], .3 * Math.exp(-(i * i + j * j) / 4)); S[c] -= q; I[c] += q; } } }
    function step() {
      clock += H;
      if (clock > next) { let best = -1, bx = 0, by = 0; for (let k = 0; k < 24; k++) { const x = 12 + rand() * (N - 24), y = 12 + rand() * (N - 24), c = Math.round(x) + N * Math.round(y); if (S[c] - 3 * I[c] > best) { best = S[c] - 3 * I[c]; bx = x; by = y; } } outbreak(bx, by); next = clock + 3 + 5 * rand(); }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const c = i + N * j, a = I[c], lap = (i ? I[c - 1] : a) + (i < N - 1 ? I[c + 1] : a) + (j ? I[c - N] : a) + (j < N - 1 ? I[c + N] : a) - 4 * a, inf = BETA * S[c] * a, rec = GAMMA * a; let pass = rec; for (let k = c * K, e = k + K; k < e; k++) { const go = DELTA * R[k]; R[k] += H * (pass - go); pass = go; }
        let q = a + H * (inf - rec + D * lap); S[c] += H * (pass - inf); if (q < 2e-3) { S[c] += q; q = 0; } J[c] = q;
      }
      [I, J] = [J, I];
    }
    canvas.model = { step, sum: () => { let a = 0, lo = 9, hi = 0, m = 0; for (let c = 0; c < n * K; c++) a += R[c]; for (let c = 0; c < n; c++) { a += S[c] + I[c]; lo = Math.min(lo, S[c], I[c]); hi = Math.max(hi, I[c]); m += I[c]; } return [a / n, lo, hi, m / n]; } };
    const VS = `layout(location=0) in vec2 g; layout(location=1) in float I; uniform mat3 R; uniform float asp, px, dot_; out float K, F; 
      void main(){ vec2 q = g * 2. - 1.; float e = smoothstep(1., .62, max(abs(q.x), abs(q.y))); vec3 X = R * vec3(q.x * 1.5, I * .82 * e - .30, q.y * 1.5); float w = 1. - X.z * .34; K = I; F = e * smoothstep(-2.1, .6, X.z);
        gl_Position = vec4(X.x * .64 / asp, X.y * .64 + .10 * w, -X.z * .3, w); gl_PointSize = dot_ * px * (.55 + 2.6 * sqrt(I)) / w; }`;
    const tone = `vec3 tone(float I){ return mix(mix(vec3(.22,.28,.78), vec3(.22,.36,1.), smoothstep(0., .12, I)), mix(vec3(.45,.66,1.), vec3(1.), smoothstep(.38, .62, I)), smoothstep(.12, .42, I)); }`;
    const dots = program(gl, VS, `in float K, F; out vec4 o; ${tone} void main(){ float l = length(gl_PointCoord * 2. - 1.); float a = smoothstep(1., .55, l) * F * (.95 + .8 * smoothstep(0., .35, K)); o = vec4(tone(K) * a, 0); }`);
    const glow = program(gl, VS, `in float K, F; out vec4 o; ${tone} void main(){ float l = length(gl_PointCoord * 2. - 1.); float a = pow(max(0., 1. - l), 2.) * F * smoothstep(.10, .55, K) * .055; o = vec4(vec3(.22,.38,1.) * a, 0); }`);
    const lines = program(gl, VS, `in float K, F; out vec4 o; ${tone} void main(){ o = vec4(tone(K) * F * (.16 + .55 * smoothstep(.02, .4, K)), 0); }`);
    const grid = new Float32Array(2 * n), index = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { grid[2 * (i + N * j)] = i / (N - 1); grid[2 * (i + N * j) + 1] = j / (N - 1); if (i < N - 1 && j % 2 === 0) index.push(i + N * j, i + 1 + N * j); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, I, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    let owed = 0, yaw = .6, first = true, turn = null; const view = m => { const [c, s, a, b] = [Math.cos(yaw), Math.sin(yaw), Math.cos(.80), Math.sin(.80)]; return [c, b * s, -a * s, 0, a, b, s, -b * c, a * c]; };
    canvas.style.cursor = "pointer"; canvas.addEventListener("click", e => { // 누른 곳에서 새 유행이 시작됩니다.
      const q = canvas.getBoundingClientRect(), asp = q.width / q.height, X = ((e.clientX - q.left) / q.width * 2 - 1) * asp / .64, Y = (1 - (e.clientY - q.top) / q.height * 2 - .10) / .64, M = view();
      // 바닥(y = -.30)과 만나는 점을 찾습니다: 화면 좌표 = (R x) / w, w = 1 - .34 z
      let a = 0, b = 0; for (let k = 0; k < 30; k++) { const f = [0, 1].map(d => { const x = M[d] * a - .30 * M[3 + d] + M[6 + d] * b, w = 1 - .34 * (M[2] * a - .30 * M[5] + M[8] * b); return x - (d ? Y : X) * w; }), A = M[0] + X * .34 * M[2], B = M[6] + X * .34 * M[8], C = M[1] + Y * .34 * M[2], E = M[7] + Y * .34 * M[8], det = A * E - B * C; a -= (f[0] * E - B * f[1]) / det; b -= (A * f[1] - C * f[0]) / det; }
      const x = (a / 1.5 + 1) / 2 * (N - 1), y = (b / 1.5 + 1) / 2 * (N - 1); if (x > 2 && y > 2 && x < N - 3 && y < N - 3) outbreak(x, y);
    });
    stage(canvas, gl, (dt, w, h) => {
      if (first) { first = false; for (let i = 0; i < 900; i++) step(); }
      owed = Math.min(owed + dt * 100, 6); while (owed >= 1) { step(); owed--; } yaw += dt * .05;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, I); gl.clearColor(11 / 255, 13 / 255, 23 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); const M = view(), asp = w / h, px = h / 620;
      for (const [q, size] of [[lines, 1], [dots, 4.2], [glow, 42]]) { gl.useProgram(q.p); gl.uniformMatrix3fv(q.u("R"), false, M); gl.uniform1f(q.u("asp"), asp); gl.uniform1f(q.u("px"), px); gl.uniform1f(q.u("dot_"), size); if (q === lines) gl.drawElements(gl.LINES, index.length, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.POINTS, 0, n); }
    }, 10);
    return true;
  }

  const make = { mix, beads, wave };
  for (const canvas of document.querySelectorAll("canvas[data-figure]")) { let ok = false; try { ok = make[canvas.dataset.figure](canvas); } catch (e) { console.error(e); } if (!ok) canvas.closest("article").classList.add("plain"); }
}
