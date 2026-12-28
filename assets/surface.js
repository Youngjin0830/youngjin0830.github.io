// 세잎 매듭 모양의 닫힌 관(곡면)과 그 위의 상분리 무늬를 WebGL2로 그립니다. 무늬는 tools/surface.js가 만든 data/surface.js에 있습니다.
// 중심선 C(s)를 호의 길이로 나누고, 회전이 가장 적은 틀(N, B)을 따라 반지름 r인 원을 붙입니다. 한 바퀴 뒤 남는 각(turn)은 고르게 나눕니다.
function knot(n, r = .64) {
  const at = t => [Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t), -1.35 * Math.sin(3 * t)];
  const sub = (a, b) => a.map((q, i) => q - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a); return a.map(q => q / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const m = 20000, len = [0]; for (let i = 1; i <= m; i++) len.push(len[i - 1] + Math.hypot(...sub(at(i / m * 2 * Math.PI), at((i - 1) / m * 2 * Math.PI))));
  const C = []; for (let i = 0, k = 0; i < n; i++) { while (len[k + 1] < len[m] * i / n) k++; C.push(at((k + (len[m] * i / n - len[k]) / (len[k + 1] - len[k])) / m * 2 * Math.PI)); }
  const h = len[m] / n, T = C.map((_, i) => unit(sub(C[(i + 1) % n], C[(i + n - 1) % n]))), move = (v, t) => unit(v.map((q, i) => q - dot(v, t) * t[i]));
  const N = [move([0, 0, 1], T[0])]; for (let i = 1; i < n; i++) N.push(move(N[i - 1], T[i]));
  const end = move(N[n - 1], T[0]), turn = Math.atan2(dot(end, cross(T[0], N[0])), dot(end, N[0]));
  const frame = C.map((c, i) => { const B = cross(T[i], N[i]), a = -turn * i / n, x = Math.cos(a), y = Math.sin(a); return [N[i].map((q, k) => x * q + y * B[k]), N[i].map((q, k) => -y * q + x * B[k])]; });
  const K = C.map((c, i) => c.map((q, k) => (C[(i + 1) % n][k] + C[(i + n - 1) % n][k] - 2 * q) / (h * h)));
  return { C, frame, K, h, r, turn, normal: (i, a) => frame[i][0].map((q, k) => Math.cos(a) * q + Math.sin(a) * frame[i][1][k]) };
}
if (typeof module !== "undefined") module.exports = knot;
else for (const canvas of document.querySelectorAll("canvas.surface")) {
  const gl = canvas.getContext("webgl2", { antialias: true, premultipliedAlpha: true }), P = window.SURFACE;
  if (!gl) break;
  const n = P.n, m = 56, g = knot(n), verts = [], index = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const q = g.normal(i % n, j / m * 2 * Math.PI), c = g.C[i % n]; verts.push(...c.map((z, k) => z + g.r * q[k]), ...q, j / m, i / n); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const VS = `#version 300 es
  layout(location=0) in vec3 p; layout(location=1) in vec3 q; layout(location=2) in vec2 t; uniform mat3 R; uniform float asp; out vec3 N; out vec3 X; out vec2 uv;
  void main(){ X = R * p; N = R * q; uv = t; float w = 1. - X.z * .055; gl_Position = vec4(X.x * .262 / asp, X.y * .262, -X.z * .12, w); }`;
  const FS = `#version 300 es
  precision highp float; in vec3 N; in vec3 X; in vec2 uv; out vec4 o; uniform sampler2D f; uniform vec2 n;
  float s(vec2 u){ vec2 x = u*n - .5, i = floor(x), t = x - i, a = 1. - t, w0 = a*a*a/6., w1 = (4. - 6.*t*t + 3.*t*t*t)/6., w3 = t*t*t/6., w2 = 1. - w0 - w1 - w3;
    vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1/g0)/n, h1 = (i + 1.5 + w3/g1)/n;
    return g0.y*(g0.x*texture(f,h0).r + g1.x*texture(f,vec2(h1.x,h0.y)).r) + g1.y*(g0.x*texture(f,vec2(h0.x,h1.y)).r + g1.x*texture(f,h1).r); }
  void main(){
    float v = s(uv) - .5, w = fwidth(v) * .8, a = smoothstep(-w, w, v);
    vec3 M = normalize(N), L = normalize(vec3(-.5, .75, .75)), H = normalize(L + vec3(0,0,1));
    float d = max(dot(M, L), 0.), rim = pow(1. - max(M.z, 0.), 2.5), sp = pow(max(dot(M, H), 0.), 60.), deep = smoothstep(-2.4, 2., X.z);
    vec3 blue = mix(vec3(.05,.07,.42), vec3(.20,.29,.96), .25 + .75*d), pale = mix(vec3(.62,.67,.83), vec3(1.), .15 + .85*d);
    vec3 c = mix(pale, blue, a) * mix(.72, 1., deep) + sp * .55 + rim * mix(vec3(-.12,-.10,-.04), vec3(.10,.16,.35), a);
    o = vec4(c, 1); }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(prog, sh); }
  gl.linkProgram(prog); gl.useProgram(prog); gl.enable(gl.DEPTH_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, k, off]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 32, off); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, P.m, n, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from(atob(P.phi), c => c.charCodeAt(0)));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const U = k => gl.getUniformLocation(prog, k), uR = U("R"), uAsp = U("asp"); gl.uniform2f(U("n"), P.m, n);
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let time = 0, before = 0, seen = false, raf = 0;
  function draw() {
    const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * d), h = Math.round(canvas.clientHeight * d);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // 매듭을 제자리에서 돌리면서 살짝 기울여, 앞뒤로 겹친 모양이 드러나게 합니다.
    const a = time * .22, b = -.55 + .22 * Math.sin(time * .31), c = .5 * Math.sin(time * .23 + .6);
    const [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
    gl.uniformMatrix3fv(uR, false, [cc * ca + sc * sb * sa, cb * sa, -sc * ca + cc * sb * sa, -cc * sa + sc * sb * ca, cb * ca, sc * sa + cc * sb * ca, sc * cb, -sb, cc * cb]);
    gl.uniform1f(uAsp, w / h); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0);
  }
  const loop = now => { raf = 0; time += Math.min(50, now - before) / 1000; before = now; draw(); go(); };
  const go = () => { if (seen && !still && !raf) raf = requestAnimationFrame(loop); };
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; draw(); go(); }).observe(canvas);
}
