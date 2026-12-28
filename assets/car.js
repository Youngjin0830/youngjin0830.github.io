// 자동차 둘레의 공기 흐름. 차체는 곡선으로 정의한 매끈한 곡면이고, 흐름은 tools/flow.js가 Navier–Stokes를 풀어 data/flow.js에 저장한 유선입니다.
// 좌표(m): x는 앞(0)에서 뒤(4.5), y는 옆, z는 위.
const CAR = (() => {
  // 점들을 지나는, 출렁이지 않는 3차 곡선
  const curve = pts => {
    const X = pts.map(p => p[0]), Y = pts.map(p => p[1]), n = X.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
    return x => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, a = t * t, b = a * t; return Y[i] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + t) + Y[i + 1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a); };
  };
  const L = 4.5, WHEEL = { x: [.88, 3.62], y: .80, r: .345, w: .25 };
  const top = curve([[0, .50], [.10, .60], [.35, .70], [.8, .80], [1.3, .875], [1.8, .905], [2.6, .92], [3.3, .97], [3.8, 1.0], [4.2, .985], [4.4, .93], [4.5, .84]]);
  const low = curve([[0, .30], [.12, .20], [.5, .155], [2.2, .15], [3.9, .17], [4.3, .25], [4.5, .40]]);
  const wide = curve([[0, .66], [.10, .78], [.3, .865], [.75, .94], [1.2, .945], [1.9, .90], [2.5, .90], [3.1, .945], [3.65, .975], [4.1, .93], [4.38, .85], [4.5, .74]]);
  const roof = curve([[1.10, .80], [1.45, 1.0], [1.9, 1.215], [2.25, 1.315], [2.6, 1.335], [3.0, 1.29], [3.5, 1.165], [4.0, 1.02], [4.25, .93]]);
  const glass = curve([[1.10, .52], [1.4, .66], [1.9, .745], [2.6, .765], [3.3, .72], [3.9, .60], [4.25, .46]]);
  const pw = (v, e) => Math.sign(v) * Math.abs(v) ** e, cap = x => { const e = Math.min(x, L - x) / .07; return e >= 1 ? 1 : Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)); };
  // 차체의 옆구리: 어깨선에서 가장 넓고 위아래로 좁아집니다.
  const waist = z => 1 - .16 * Math.max(0, (z - .66) / .34) ** 2 - .10 * Math.max(0, (.55 - z) / .4) ** 2;
  function body(s, a) { const x = L * s, k = cap(x), t = top(x), b = low(x), m = .5 * (t + b), h = .5 * (t - b), z = m + h * pw(Math.sin(a), .62) * (.25 + .75 * k); const crown = 1; return [x, wide(x) * pw(Math.cos(a), .42) * waist(z) * (.72 + .28 * k) * crown, z]; }
  function cabin(s, a) { const x = 1.10 + 3.15 * s, r = roof(x), base = Math.min(r, top(x)) - .12, h = r - base, q = pw(Math.sin(a), .72); return [x, glass(x) * pw(Math.cos(a), .60) * (1 - .24 * q * Math.min(1, h / .4)), base + h * q]; }
  function inside(x, y, z, e = 0) { // 계산 격자에서 차 안쪽인지 판단
    y = Math.abs(y); if (x > -e && x < L + e) {
      const t = top(x) + e, b = low(x) - e, m = .5 * (t + b), h = .5 * (t - b), c = (z - m) / h; if (Math.abs(c) < 1) { const sn = Math.abs(c) ** (1 / .62), cs = Math.sqrt(Math.max(0, 1 - sn * sn)); if (y < (wide(x) * waist(z) * (.72 + .28 * cap(Math.max(0, Math.min(L, x))))) * cs ** .42 + e) return true; }
      if (x > 1.1 && x < 4.25) { const r = roof(x), base = Math.min(r, top(x)) - .12, c = (z - base) / (r + e - base); if (c > 0 && c < 1) { const sn = c ** (1 / .72), cs = Math.sqrt(1 - sn * sn); if (y < glass(x) * cs ** .6 * (1 - .24 * c) + e) return true; } }
    }
    return WHEEL.x.some(w => Math.hypot(x - w, z - WHEEL.r) < WHEEL.r + e && Math.abs(y - WHEEL.y) < WHEEL.w / 2 + e);
  }
  return { L, WHEEL, body, cabin, inside, top, roof };
})();
if (typeof module !== "undefined") module.exports = CAR;
else for (const canvas of document.querySelectorAll("canvas.surface")) {
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true }); if (!gl || !window.FLOW) break;
  const HEAD = "#version 300 es\nprecision highp float; precision highp int;\n";
  const make = (vs, fs) => { const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(type); gl.shaderSource(q, HEAD + src); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, u: k => at[k] ??= gl.getUniformLocation(p, k) }; };
  const VIEW = `uniform mat3 R; uniform float asp, zoom; uniform vec2 shift; const vec3 MID = vec3(2.25, 0, .62);
    vec4 place(vec3 x){ vec3 q = R * (x - MID); float w = 1. - q.z * .075; return vec4((q.x * zoom + shift.x * w) / asp, q.y * zoom + shift.y * w, -q.z * .12, w); }`;
  // 촬영장 조명: 천장의 긴 조명판, 옆 조명, 어두운 띠. 차체와 유체에 함께 비칩니다. d는 (앞뒤, 옆, 위) 방향입니다.
  const LIGHT = `uniform vec3 eye; float box(vec2 q, vec2 c, vec2 h, float e){ vec2 d = abs(q - c) - h; return smoothstep(e, -e, max(d.x, d.y)); }
    vec3 env(vec3 d){ float z = d.z; vec3 c = mix(vec3(.42,.47,.62), vec3(.93,.95,1.), smoothstep(-.05, .75, z)); c = mix(c, vec3(.13,.15,.24), smoothstep(.20, .02, abs(z - .03)) * .85); c = mix(c, vec3(.62,.66,.80), smoothstep(-.08, -.5, z));
      vec2 q = d.xy / (abs(z) + .35); if (z > 0.) { c += 1.1 * box(q, vec2(0, .0), vec2(2.4, .20), .05) + .8 * box(q, vec2(0, 1.05), vec2(2.0, .12), .05) + .8 * box(q, vec2(0, -1.05), vec2(2.0, .12), .05); } return c; }`;
  const solid = make(`layout(location=0) in vec3 p; layout(location=1) in vec3 q; layout(location=2) in vec2 t; ${VIEW} uniform vec3 at; uniform float spin, big; out vec3 X, N; out vec2 T;
    void main(){ float c = cos(spin), s = sin(spin); mat3 S = mat3(c,0,-s, 0,1,0, s,0,c); X = S * p * big + at; N = S * q; T = t; gl_Position = place(X); }`, `
    in vec3 X, N; in vec2 T; out vec4 o; uniform int part;  ${LIGHT}
    float line(float a, float w){ float f = fwidth(a); return 1. - smoothstep(w, w + f * 1.5, abs(a)); }
    void main(){
      if (part == 3) { o = vec4(.012, .014, .025, 1); return; }
      vec3 V = normalize(eye - X), M = normalize(N); float y = abs(X.y); vec3 c;
      if (part == 0) { for (int i = 0; i < 2; i++) { vec2 d = X.xz - vec2(i == 0 ? ${CAR.WHEEL.x[0].toFixed(3)} : ${CAR.WHEEL.x[1].toFixed(3)}, .36); if (length(d) < .415 && y > .52) discard; } }
      if (gl_FrontFacing && part < 2) { o = vec4(.012, .014, .025, 1); return; }
      vec3 r = reflect(-V, M); float nv = max(dot(M, V), 0.), F = pow(1. - nv, 5.);
      vec3 e = env(r); float floor_ = smoothstep(.0, .55, X.z);
      if (part == 0) { // 차체: 진주빛 흰색 도장과 투명 코팅
        vec3 L = normalize(vec3(-.35, -.35, .9)); float D = .5 + .5 * dot(M, L);
        c = mix(vec3(.36,.40,.54), vec3(.95,.96,.99), smoothstep(.10, .95, D)) * mix(.62, 1., floor_); c = mix(c, e, .13 + .72 * F);
        for (int i = 0; i < 2; i++) { float d = length(X.xz - vec2(i == 0 ? ${CAR.WHEEL.x[0].toFixed(3)} : ${CAR.WHEEL.x[1].toFixed(3)}, .36)); if (y > .5) c *= mix(.55, 1., smoothstep(.415, .445, d)); }
        if (y > .60 && X.z > .27 && X.z < .86) { float seam = max(line(X.x - 1.62 - .10 * (X.z - .5), .003), line(X.x - 2.86 + .16 * (X.z - .5), .003)); c *= 1. - .6 * seam; c *= 1. - .45 * box(X.xz, vec2(2.62, .755), vec2(.085, .010), .004); }
        if (X.x > .3 && X.x < 1.15 && y < .75) c *= 1. - .45 * line(y - (.66 + .06 * X.x), .003) * smoothstep(.5, .6, M.z);
        float skirt = smoothstep(.245, .235, X.z); c = mix(c, vec3(.03,.035,.055) + e * .10, skirt);
        if (X.x < .42) { float zz = X.z - .575 - .10 * X.x; float lamp = box(vec2(y, zz), vec2(.64, .0), vec2(.19, .021), .004); c = mix(c, vec3(.05,.06,.1), box(vec2(y, zz), vec2(.64, 0.), vec2(.205, .036), .004)); c += lamp * vec3(1.3,1.4,1.6); float grille = box(vec2(y, X.z), vec2(.0, .355), vec2(.50, .055), .006) * step(X.x, .3); c = mix(c, vec3(.025,.03,.05) + e * .08, grille); c = mix(c, vec3(.9,.93,1.), .55 * box(vec2(y, X.z), vec2(0, .535), vec2(.40, .004), .002) * step(X.x, .2)); }
        if (X.x > 4.2) { float tail = box(vec2(y, X.z), vec2(.0, .79), vec2(.80, .018), .004) * step(4.25, X.x); c = mix(c, vec3(1.,.10,.16), tail); c = mix(c, vec3(.03,.035,.05) + e * .08, box(vec2(y, X.z), vec2(0, .40), vec2(.62, .07), .01) * step(4.35, X.x)); }
      } else if (part == 1) { // 유리: 어둡고 잘 비치는 곡면
        c = vec3(.020,.026,.050) + e * (.13 + .85 * F); float pillar = line(X.x - 2.72 + .22 * (X.z - .95), .022) * smoothstep(.8, .55, abs(M.z)); c = mix(c, vec3(.012,.014,.02) + e * .05, pillar);
        float edge = smoothstep(.028, .022, X.z - T.x); c = mix(c, vec3(.01), edge * .8);
      } else { // 바퀴: 타이어와 다섯 갈래 휠. T = (중심에서의 거리, 바깥면 여부)
        vec2 d = X.xz - vec2(X.x < 2.2 ? ${CAR.WHEEL.x[0].toFixed(3)} : ${CAR.WHEEL.x[1].toFixed(3)}, ${CAR.WHEEL.r}); float l = length(d), a = atan(d.y, d.x) + T.y; c = vec3(.028,.03,.042) + e * .035 + .05 * F;
        if (l < .262 && y > .8) { float s = abs(fract(a / 1.2566371 + .5) - .5) * 1.2566371 * l, f = fwidth(l) * 1.2; float spoke = 1. - smoothstep(.020 + .05 * l, .020 + .05 * l + f, abs(s - .034 * smoothstep(.05, .25, l))); float rim = smoothstep(.232 - f, .232 + f, l), hub = 1. - smoothstep(.052, .052 + f, l); float m = max(max(spoke, rim), hub); c = mix(vec3(.022,.026,.04), vec3(.58,.61,.70) * (.55 + .6 * max(M.z, 0.)) + .30 * e, m); c = mix(c, vec3(.12,.21,.85), (1. - smoothstep(.024, .024 + f, l))); }
      }
      o = vec4(clamp(c, 0., 1.), 1); }`);
  // 유체 줄기: 유선을 따라 실제 속도로 지나가는 물줄기입니다. 느린 곳에서는 굵어지고 빠른 곳에서는 가늘어집니다.
  const TUBE = 10, stream = make(`layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec2 ring; layout(location=4) in vec2 seed; ${VIEW} uniform float time; out vec3 X, N; out float K, A;
    float body(float t){ float P = 3.1 + 1.5 * fract(seed.x * 7.13), q = fract((t - time) / P + seed.x); float len = .62 + .22 * fract(seed.x * 3.7); q /= len; if (q >= 1.) return 0.; float head = sqrt(max(0., 1. - pow(max(0., q - .93) / .07, 2.))); return head * pow(smoothstep(0., .8, q), .7); }
    void main(){ vec3 p0 = a.xyz, p1 = b.xyz, p2 = c.xyz, T = normalize(p2 - p0 + 1e-5), S = normalize(cross(T, vec3(.02, .1, 1.))), B = cross(S, T);
      float dt = max(c.w - a.w, 1e-3), sp = length(p2 - p0) / dt, r = seed.y * clamp(pow(max(sp, .1), -.5), .75, 1.7), e0 = body(a.w), e1 = body(b.w), e2 = body(c.w); r *= e1 * smoothstep(-2.35, -1.5, p1.x) * smoothstep(7.5, 6.2, p1.x);
      vec3 d = S * ring.x + B * ring.y; X = p1 + d * r; float sl = clamp((e2 - e0) * seed.y / max(length(p2 - p0), .001), -1.5, 1.5); N = normalize(d - T * sl); K = sp; A = r; gl_Position = place(X); }`, `
    in vec3 X, N; in float K, A; out vec4 o; ${LIGHT} void main(){ vec3 V = normalize(eye - X), M = normalize(N); float nv = max(dot(M, V), 0.), F = .04 + .96 * pow(1. - nv, 4.); vec3 L = normalize(vec3(-.35, -.35, .9)); float D = .5 + .5 * dot(M, L);
      float k = smoothstep(.45, 1.22, K); vec3 b = mix(vec3(.07,.13,.72), mix(vec3(.13,.27,1.), vec3(.42,.78,1.), smoothstep(.5, 1., k)), smoothstep(0., .55, k));
      vec3 c = b * (.35 + .85 * D) + b * .35 * pow(1. - nv, 2.); c = mix(c, env(reflect(-V, M)), F * .75); vec3 H = normalize(L + V); c += pow(max(dot(M, H), 0.), 90.) * .8; o = vec4(clamp(c, 0., 1.), 1); }`);
  const floor_ = make(`layout(location=0) in vec2 p; ${VIEW} out vec2 X; void main(){ X = p; gl_Position = place(vec3(p, 0)); }`, `in vec2 X; out vec4 o; uniform float time; void main(){
      vec2 d = abs(X - vec2(2.25, 0)) - vec2(1.95, .62); float s = length(max(d, 0.)) + min(max(d.x, d.y), 0.); float sh = .62 * smoothstep(.62, -.35, s) + .22 * smoothstep(1.5, -.2, s);
      for (int i = 0; i < 4; i++) { vec2 w = (X - vec2(i < 2 ? .88 : 3.62, i % 2 == 0 ? .8 : -.8)) / vec2(.30, .17); sh += .28 * exp(-dot(w, w) * 1.2); }
      o = vec4(.05,.07,.22, 1) * min(sh, .86); }`);
  const attach = (data, sizes, stride) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); let off = 0; sizes.forEach((s, l) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, stride * 4, off * 4); off += s; }); };
  function mesh(data, sizes, index) { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); attach(data, sizes, sizes.reduce((a, b) => a + b)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW); return { vao, count: index.length }; }
  function patch(f, us, vs, extra, flip) { // 매개변수 곡면을 삼각형으로 나누고, 이웃 점에서 법선을 구합니다.
    const data = [], index = [], W = vs.length; us.forEach((u, i) => vs.forEach((v, j) => {
      const p = f(u, v), e = 2e-3, u0 = Math.max(1e-4, u - e), u1 = Math.min(1 - 1e-4, u + e), a = f(u1, v), b = f(u0, v), c = f(u, v + 6e-3), d = f(u, v - 6e-3), x = a.map((q, k) => q - b[k]), y = c.map((q, k) => q - d[k]);
      let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = Math.hypot(...n) || 1; n = n.map(q => -q / l); if (l < 1e-9) n = [u < .5 ? -1 : 1, 0, 0]; data.push(...p, ...n, ...extra(p)); if (i && j) { const q = i * W + j; index.push(q, q - W, q - 1, q - 1, q - W, q - W - 1); } }));
    return mesh(data, [3, 3, 2], index); }
  const range = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), ease = t => t < .06 ? .016 * (1 - Math.cos(t / .06 * Math.PI / 2)) : t > .94 ? 1 - .016 * (1 - Math.cos((1 - t) / .06 * Math.PI / 2)) : .016 + (t - .06) / .88 * .968;
  const shell = patch(CAR.body, range(260, ease), range(200, t => t * 2 * Math.PI), () => [0, 0]), canopy = patch(CAR.cabin, range(200, t => .0005 + .999 * t), range(140, t => t * Math.PI), p => [CAR.top(p[0]), 0]);
  const wheel = (() => { const { r, w } = CAR.WHEEL, h = w / 2, prof = [[0, h * .80], [.20, h * .86], [.225, h * .92], [.262, h * 1.0], [.31, h * 1.0], [r - .012, h * .86], [r, h * .55], [r, -h * .55], [r - .012, -h * .86], [.26, -h], [0, -h]], data = [], index = [], M = 72;
    const pts = []; prof.forEach((p, i) => { if (i) pts.push([p, prof[i - 1]]); }); let base = 0; for (const [p, q] of pts) { const nr = -(p[1] - q[1]), ny = p[0] - q[0], l = Math.hypot(nr, ny) || 1; for (let j = 0; j <= M; j++) { const a = j / M * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); for (const o of [q, p]) data.push(o[0] * c, o[1], o[0] * s, nr / l * c, ny / l, nr / l * s, 0, 0); if (j) { const e = base + 2 * j; index.push(e, e - 2, e + 1, e + 1, e - 2, e - 1); } } base += 2 * (M + 1); } return mesh(data, [3, 3, 2], index); })();
  const ground = mesh([-1.5, -3, 6, -3, -1.5, 3, 6, 3], [2], [0, 1, 2, 2, 1, 3]);
  const rivers = (() => { const { lines, n } = window.FLOW, raw = new Int16Array(Uint8Array.from(atob(window.FLOW.data), c => c.charCodeAt(0)).buffer), data = [], index = []; let base = 0, s = 3; const rand = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let l = 0; l < lines; l++) for (const side of [1, -1]) { const high = Math.max(...range(20, t => raw[4 * (l * n + Math.round(t * (n - 1))) + 2])) / 3000; if (rand() > (high > 1.1 ? .62 : .42)) continue; const seed = rand(), size = .010 + .013 * rand(), at = i => { const k = 4 * (l * n + Math.max(0, Math.min(n - 1, i))); return [raw[k] / 3000, side * raw[k + 1] / 3000, raw[k + 2] / 3000, raw[k + 3] / 900]; };
      for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i), c = at(i + 1); for (let j = 0; j <= TUBE; j++) { const q = j / TUBE * 2 * Math.PI; data.push(...a, ...b, ...c, Math.cos(q), Math.sin(q), seed, size); if (i && j) { const e = base + i * (TUBE + 1) + j, W = TUBE + 1; index.push(e, e - 1, e - W, e - W, e - 1, e - W - 1); } } } base += n * (TUBE + 1); }
    return mesh(data, [4, 4, 4, 2, 2], index); })();
  gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches; let time = 9, before = 0, seen = false, raf = 0, aim = 0, look = 0;
  function draw() {
    const d = Math.max(2, Math.min(devicePixelRatio || 1, 3)), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d); if (!w || !h) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // 카메라: 차의 앞 옆쪽 위에서 천천히 좌우로 움직이고, 포인터를 올리면 그쪽으로 돕니다.
    const yaw = -.52 + .16 * Math.sin(time * .16) + look, pit = .27, [c, s, a, b] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pit), Math.sin(pit)];
    const e1 = [c, s, 0], e3 = [s * a, -c * a, b], e2 = [-s * b, c * b, a], R = [e1[0], e2[0], e3[0], e1[1], e2[1], e3[1], e1[2], e2[2], e3[2]], eye = e3.map((q, i) => q * 13.3 + [2.25, 0, .62][i]), asp = w / h;
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const use = q => { gl.useProgram(q.p); gl.uniformMatrix3fv(q.u("R"), false, R); gl.uniform1f(q.u("asp"), asp); gl.uniform1f(q.u("zoom"), .405 * Math.min(1, asp / 1.4)); gl.uniform2f(q.u("shift"), -.02, -.04); gl.uniform3f(q.u("eye"), ...eye); gl.uniform1f(q.u("time"), time); };
    const put = m => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); };
    use(floor_); gl.enable(gl.BLEND); gl.depthMask(false); put(ground); gl.depthMask(true); gl.disable(gl.BLEND);
    use(solid); gl.uniform3f(solid.u("at"), 0, 0, 0); gl.uniform1f(solid.u("spin"), 0); gl.uniform1f(solid.u("big"), 1); gl.uniform1i(solid.u("part"), 0); put(shell); gl.uniform1i(solid.u("part"), 1); put(canopy);
    gl.uniform1i(solid.u("part"), 2); for (const x of CAR.WHEEL.x) for (const side of [1, -1]) { gl.uniform3f(solid.u("at"), x, side * (CAR.WHEEL.y + .015), CAR.WHEEL.r); gl.uniform1f(solid.u("spin"), side < 0 ? Math.PI : 0); put(wheel); }
    // 바퀴집 안쪽을 어둡게 막습니다.
    gl.uniform1i(solid.u("part"), 3); gl.uniform1f(solid.u("big"), 1.2); for (const x of CAR.WHEEL.x) for (const side of [1, -1]) { gl.uniform3f(solid.u("at"), x, side * .40, .35); put(wheel); }
    use(stream); put(rivers);
  }
  const loop = now => { raf = 0; const dt = Math.min(.05, (now - before) / 1000); before = now; time += dt; look += (aim - look) * (1 - Math.exp(-dt * 3)); draw(); go(); }, go = () => { if (seen && !still && !raf) raf = requestAnimationFrame(loop); };
  canvas.addEventListener("pointermove", e => { const q = canvas.getBoundingClientRect(); aim = ((e.clientX - q.left) / q.width - .5) * -1.1; }); canvas.addEventListener("pointerleave", () => { aim = 0; });
  new ResizeObserver(draw).observe(canvas); new IntersectionObserver(([e]) => { seen = e.isIntersecting; before = performance.now(); if (seen) draw(); go(); }, { rootMargin: "80px" }).observe(canvas);
}
