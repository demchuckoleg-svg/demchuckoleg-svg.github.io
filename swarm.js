'use strict'
// One swarm of particles, simulated on the graphics chip. It builds each game's object,
// then flies apart and lands as the pixels of that game's clip.
const $ = (q, e = document) => [...e.querySelectorAll(q)]
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const root = document.documentElement
const T = Math.PI * 2, R = Math.random

// ---------- clips ----------
const games = $('.game').map(el => {
  const { clip, shape, tall } = el.dataset
  const box = document.createElement('figure')
  box.className = 'clip' + (tall === undefined ? '' : ' tall')
  box.innerHTML = `<video muted loop playsinline preload="none" poster="media/${clip}.webp" src="media/${clip}.mp4" aria-label="Gameplay clip"></video>
<button type="button" aria-label="Pause clip"><svg class="pa" viewBox="0 0 18 18"><path d="M4 2h4v14H4zM10 2h4v14h-4z"/></svg><svg class="pl" viewBox="0 0 18 18"><path d="M4 1l12 8-12 8z"/></svg></button>`
  el.querySelector('.stage').append(box)
  const video = box.firstElementChild, button = box.lastElementChild
  const g = { el, box, video, shape, clip, poster: new Image(), stopped: calm, latched: false }
  g.poster.src = video.poster
  const label = () => { box.classList.toggle('off', g.stopped); button.setAttribute('aria-label', g.stopped ? 'Play clip' : 'Pause clip') }
  button.onclick = () => { g.stopped = !g.stopped; label(); g.stopped ? video.pause() : video.play().catch(() => {}) }
  label()
  return g
})
const near = new IntersectionObserver(es => es.forEach(e => {
  const g = games.find(g => g.el === e.target)
  if (e.isIntersecting) { g.video.preload = 'auto'; if (!g.stopped) g.video.play().catch(() => {}) } else g.video.pause()
}), { rootMargin: '30% 0px' })
games.forEach(g => near.observe(g.el))

// ---------- which part of the page we are in ----------
const parts = $('[data-bg]'), meta = document.querySelector('meta[name=theme-color]')
let part = null
function whereAmI() {
  const mid = innerHeight * .5
  const now = parts.find(e => { const r = e.getBoundingClientRect(); return r.top <= mid && r.bottom > mid }) || part || parts[0]
  if (now === part) return
  part = now
  root.style.setProperty('--bg', now.dataset.bg); root.style.setProperty('--ink', now.dataset.ink); meta.content = now.dataset.bg
  games.forEach(g => { if (g.el !== now) g.latched = false })
}

// ---------- drawing the objects ----------
const SIZE = 320
// Paints flat art, then inflates it: distance from the outline becomes depth, and depth becomes light.
function puff(round, paint) {
  const k = document.createElement('canvas'); k.width = k.height = SIZE
  const g = k.getContext('2d', { willReadFrequently: true })
  g.scale(SIZE / 200, SIZE / 200); g.lineCap = g.lineJoin = 'round'
  paint((c, d) => { g.fillStyle = c; g.fill(new Path2D(d)) }, (c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)) },
    (c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, T); g.fill() })
  const px = g.getImageData(0, 0, SIZE, SIZE).data, n = SIZE * SIZE, d = new Float32Array(n), on = []
  for (let i = 0; i < n; i++) if (px[i * 4 + 3] > 140) { d[i] = 1e4; on.push(i) }
  const relax = (i, j, w) => { if (d[j] + w < d[i]) d[i] = d[j] + w }
  for (const i of on) { relax(i, i - 1, 1); relax(i, i - SIZE, 1); relax(i, i - SIZE - 1, 1.41); relax(i, i - SIZE + 1, 1.41) }
  for (let q = on.length; q--;) { const i = on[q]; relax(i, i + 1, 1); relax(i, i + SIZE, 1); relax(i, i + SIZE + 1, 1.41); relax(i, i + SIZE - 1, 1.41) }
  const top = round * SIZE / 200
  let h = d.map(v => { const u = Math.min(v / top, 1); return Math.sqrt(1 - (1 - u) * (1 - u)) * top })
  for (let pass = 0; pass < 3; pass++) { const s = h.slice(); for (const i of on) s[i] = (h[i] * 2 + h[i - 1] + h[i + 1] + h[i - SIZE] + h[i + SIZE]) / 6; h = s }
  return () => {
    const i = on[R() * on.length | 0], dx = h[i + 1] - h[i - 1], dy = h[i + SIZE] - h[i - SIZE], l = Math.hypot(dx, dy, 2)
    const lit = Math.max(0, (dx * .5 + dy * .62 + 1.2) / l), s = .5 + .62 * lit, w = Math.pow(lit, 14) * .5
    const c = o => Math.min(1, px[i * 4 + o] / 255 * s + w)
    return [(i % SIZE + R() - SIZE / 2) / (SIZE * .475), (SIZE / 2 - (i / SIZE | 0) - R()) / (SIZE * .475), h[i] / (SIZE * .475), c(0), c(1), c(2)]
  }
}
const ball = (() => {
  const mk = (x, y, r, c) => () => {
    const v = 1 - 2 * R(), q = Math.sqrt(1 - v * v), a = R() < .08 ? -R() * Math.PI : R() * Math.PI, nx = q * Math.cos(a), nz = q * Math.sin(a)
    const lit = Math.max(0, nx * -.5 + v * .62 + nz * .6), s = .34 + .8 * lit, w = Math.pow(lit, 18) * .8
    return [x + nx * r, y + v * r, nz * r, Math.min(1, c[0] * s + w), Math.min(1, c[1] * s + w), Math.min(1, c[2] * s + w)]
  }
  const a = mk(-.5, -.2, .48, [1, .34, .52]), b = mk(.52, .24, .44, [.2, .84, 1])
  return () => R() < .5 ? a() : b()
})()
const draw = {
  cupcake: puff(20, (fill, line, dot) => {
    fill('#ef9a5b', 'M46 110H154L137 186Q100 194 63 186Z')
    line('#c96f3c', 3.5, 'M66 118L76 184M83 118L88 187M100 118V188M117 118L112 187M134 118L124 184')
    line('#ffeef4', 34, 'M50 104H150'); line('#ff86b6', 32, 'M66 79H134'); line('#ffeef4', 27, 'M84 56H116')
    dot('#f02a52', 100, 32, 15); line('#3fae5c', 5, 'M102 19Q108 8 122 9')
    ;[[52, 100, '#2fb4f0'], [78, 109, '#ffc021'], [104, 101, '#8f5cf0'], [130, 109, '#2fc98a'], [150, 100, '#f0466f'], [74, 78, '#ffd23d'], [98, 84, '#3fc3f5'], [124, 76, '#ffffff'], [92, 55, '#8f5cf0'], [112, 59, '#2fc98a']].forEach(([x, y, c]) => dot(c, x, y, 4.6))
  }),
  sword: puff(9, (fill, line, dot) => {
    fill('#dfe9ff', 'M184 14L178 40L86 128L70 112L158 20Z'); fill('#86a8e8', 'M184 14L178 40L86 128L78 120Z')
    line('#5f86d8', 2.5, 'M80 118L168 32'); line('#ffc94a', 13, 'M52 98L102 148'); dot('#ff5d6e', 76, 122, 8)
    line('#b4503a', 12, 'M70 130L38 162'); line('#ffc94a', 3, 'M64 128L72 138M54 138L62 148M44 148L52 158'); dot('#ffc94a', 29, 171, 11)
  }),
  robot: ball,
  cat: puff(26, (fill, line, dot) => {
    fill('#ff9a3d', 'M42 18L80 48Q100 42 120 48L158 18L168 98Q166 164 100 166Q34 164 32 98Z')
    fill('#ff7f9f', 'M52 40L70 57L53 72ZM148 40L130 57L147 72Z'); line('#c9611c', 7, 'M100 47V70M84 50V65M116 50V65M40 112L56 114M40 126L56 124M160 112L144 114M160 126L144 124')
    fill('#ffe6cc', 'M100 112Q132 112 130 138Q124 158 100 158Q76 158 70 138Q68 112 100 112Z')
    dot('#4fe39a', 72, 94, 17); dot('#4fe39a', 128, 94, 17); fill('#0e1220', 'M72 78Q80 94 72 110Q64 94 72 78ZM128 78Q136 94 128 110Q120 94 128 78Z'); dot('#ffffff', 66, 87, 3.6); dot('#ffffff', 122, 87, 3.6)
    fill('#f0567f', 'M90 116H110L100 127Z'); line('#7a3410', 3, 'M100 128Q92 142 82 135M100 128Q108 142 118 135')
    line('#ffffff', 2.6, 'M62 124L12 114M62 132L10 136M138 124L188 114M138 132L190 136')
  }),
  orbs: ball,
}
// Cogfall's real robot, exported from the game: corners as int16 xyz, then baked colours,
// then how much of each triangle shows from the front, so few dots are wasted on his back.
const robot = fetch('media/robot.bin').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(buf => {
  const n = buf.byteLength * 3 / 28, p = new Int16Array(buf, 0, n * 3), c = new Uint8Array(buf, n * 6, n * 3), shows = new Uint8Array(buf, n * 9), sum = new Float32Array(n / 3)
  let total = 0
  for (let t = 0; t < sum.length; t++) {
    const o = t * 9, e = [0, 1, 2].map(k => (p[o + 3 + k] - p[o + k]) / 16383), f = [0, 1, 2].map(k => (p[o + 6 + k] - p[o + k]) / 16383)
    sum[t] = total += shows[t] * Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0])
  }
  draw.robot = () => {
    const want = R() * total; let lo = 0, hi = sum.length - 1
    while (lo < hi) { const m = lo + hi >> 1; sum[m] < want ? lo = m + 1 : hi = m }
    let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v }
    const o = lo * 9, at = (a, k) => a[o + k] * (1 - u - v) + a[o + 3 + k] * u + a[o + 6 + k] * v, grit = .94 + R() * .12
    return [at(p, 0) / 16383.5, at(p, 1) / 16383.5, at(p, 2) / 16383.5, ...[0, 1, 2].map(k => Math.min(1, at(c, k) / 255 * grit))]
  }
}).catch(() => {})
const ORDER = ['cupcake', 'orbs', 'sword', 'robot', 'cat']

// ---------- shaders ----------
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`
const COMMON = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D base,tA,tB;uniform vec4 rA,rB,cA[5],cB[5],clear[7];uniform float mA,mB,since,time,asp;uniform vec3 pose[5];
vec3 flow(vec3 p,float t){vec3 a=vec3(sin(p.y*2.3+t)+cos(p.z*1.9-t*.7),sin(p.z*2.1+t*.8)+cos(p.x*2.5+t*.6),sin(p.x*1.8-t)+cos(p.y*2.2+t*.9));
 p=p.zxy*2.7+a*.4;return a+.55*vec3(sin(p.y*2.3-t)+cos(p.z*2.1+t),sin(p.z*1.9+t)+cos(p.x*2.2-t),sin(p.x*2.4+t)+cos(p.y*2.+t));}
float gone(vec4 b){return since-b.z*.45-b.x*.35;}
float ease(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
vec3 ground(vec4 b){float row=floor(b.y*56.)/56.,d=pow(row,.62);float x=(b.x*2.-1.)*asp*1.12,q=x*(1.+d*1.6);
 float y=mix(-1.06,-.5,d)+(.075*sin(q*1.9+time*.45+row*7.)+.05*sin(q*3.7-time*.62+row*15.)+.02*sin(q*9.+time))*(1.05-d*.8);return vec3(x,y,-.9);}
vec3 place(float m,sampler2D t,vec4 r,vec4 c[5],vec4 b,ivec2 at){
 if(m<.5){vec4 o=texelFetch(t,at,0);int i=int(o.w+.5);vec3 s=pose[i],p=o.xyz;float k=cos(s.x),n=sin(s.x);p=vec3(p.x*k+p.z*n,p.y,p.z*k-p.x*n);
  k=cos(s.y);n=sin(s.y);p=vec3(p.x*k-p.y*n,p.x*n+p.y*k,p.z);vec4 q=c[i];k=cos(q.w);n=sin(q.w);p=vec3(p.x,p.y*k-p.z*n,p.y*n+p.z*k);p=p*q.z+vec3(q.x,q.y+s.z*q.z,0);
  if(b.w>1.5){vec3 f=flow(p*1.6+b.z*5.,time*.35);p+=f*q.z*(.05+.3*b.z*b.z);p.z-=1.4;}return p;}
 if(b.w>1.5){float u=fract(b.x+time*.012*(b.z>.5?1.:-1.))*(r.z+r.w)*2.;vec2 h=r.zw,p=u<h.x?vec2(-h.x+2.*u,h.y):u<h.x+h.y?vec2(h.x,h.y-2.*(u-h.x)):u<2.*h.x+h.y?vec2(h.x-2.*(u-h.x-h.y),-h.y):vec2(-h.x,-h.y+2.*(u-2.*h.x-h.y));
  vec3 f=flow(vec3(p*1.7,b.z*3.),time*.5);return vec3(r.xy+p*(1.+.02*b.y)+f.xy*(.012+.07*b.y*b.y),.1);}
 return vec3(r.x+(b.x*2.-1.)*r.z,r.y+(b.y*2.-1.)*r.w,0);}
`
const SIM = COMMON + `
uniform sampler2D pos,vel;uniform float dt,turb,snap;uniform vec4 mouse,wind,bang;layout(location=0) out vec4 oP;layout(location=1) out vec4 oV;
void main(){ivec2 at=ivec2(gl_FragCoord.xy);vec4 b=texelFetch(base,at,0);vec3 p=texelFetch(pos,at,0).xyz,v=texelFetch(vel,at,0).xyz;
 bool land=b.w>.5&&b.w<1.5;float s=land?9.:gone(b);vec3 g=land?ground(b):s>0.?place(mB,tB,rB,cB,b,at):place(mA,tA,rA,cA,b,at);
 if(snap>.5){oP=vec4(g,1);oV=vec4(0);return;}
 float grip=s>0.?mix(5.,110.,ease(s*.85)):110.,damp=2.*sqrt(grip)*mix(.55,.95,ease(s));
 vec3 a=(g-p)*grip-v*damp;
 float loose=s>0.?exp(-s*2.6)*turb:0.;a+=flow(p*1.5+b.z,time*.8)*loose*7.;a.xy+=vec2(-(p.y-g.y),p.x-g.x)*loose*9.;
 vec2 d=p.xy-mouse.xy;float l=length(d)+1e-4,f=mouse.z*exp(-l*l*34.);a.xy+=(d/l*13.+mouse.w*vec2(-d.y,d.x)/l*9.+wind.xy*16.)*f*(.35+b.z);a.z+=f*14.*(b.z-.3);
 a.y+=wind.z*(.2+b.z)*(land?.35:1.);
 v+=a*dt;if(bang.z>0.){vec2 e=p.xy-bang.xy;float r=length(e)+1e-3;v+=vec3(e/r,b.z-.5)*bang.z*exp(-r*r*9.)*(1.+3.*b.z);}
 if(land||s<.9)for(int i=0;i<7;i++){vec4 r=clear[i];if(r.z<=0.)continue;vec2 q=p.xy-r.xy,k=abs(q)-r.zw;float m=max(k.x,k.y);if(m<.05){float w=(.05-m)*(land?16.:9.);if(k.x>k.y&&!land)v.x+=sign(q.x)*w*dt*8.;else v.y+=(land?-1.:sign(q.y))*min(w,3.)*dt*8.;}}
 v=clamp(v,-9.,9.);p+=v*dt;oP=vec4(p,1);oV=vec4(v,1);}`
const DRAW = COMMON.replace('precision highp sampler2D;', 'precision highp sampler2D;uniform sampler2D pos,vel,kA,kB,film;') + `
uniform ivec2 dim;uniform vec4 ink,crop;uniform float dots,filmDot,hide;out vec4 col;
void main(){ivec2 at=ivec2(gl_VertexID%dim.x,gl_VertexID/dim.x);vec4 b=texelFetch(base,at,0);vec3 p=texelFetch(pos,at,0).xyz,v=texelFetch(vel,at,0).xyz;
 bool land=b.w>.5&&b.w<1.5;float s=gone(b),k=ease(s*1.3),speed=length(v.xy);
 vec3 shot=textureLod(film,crop.xy+vec2(b.x,1.-b.y)*crop.zw,0.).rgb;
 vec3 a=mA>.5?shot:texelFetch(kA,at,0).rgb,c=mB>.5?shot:texelFetch(kB,at,0).rgb;vec3 rgb=mix(a,c,k);
 float m=mix(mA,mB,k),alpha=1.,size=mix(dots,filmDot,m);
 if(land){float crest=smoothstep(-.02,.09,p.y-mix(-1.06,-.5,pow(floor(b.y*56.)/56.,.62)));rgb=mix(ink.rgb,(mB>.5?texelFetch(kA,at,0).rgb:texelFetch(kB,at,0).rgb),.25+.35*step(.75,b.z));alpha=mix(.24,.8,crest)*smoothstep(0.,.14,b.y+.05);alpha*=1.-.55*b.y;size=dots*(1.15-.35*b.y);}
 else if(b.w>1.5){alpha=.85;size*=.55+.9*b.z*b.z;}
 else if(m>.5)alpha*=1.-hide;
 rgb+=min(speed*.05,.16);size*=1.+min(speed*.12,.5);
 for(int i=0;i<7;i++){vec4 r=clear[i];if(r.z<=0.)continue;vec2 q=max(abs(p.xy-r.xy)-r.zw,0.);alpha*=smoothstep(0.,.07,length(q));}
 col=vec4(rgb,alpha);gl_PointSize=size*(1.+.25*p.z);gl_Position=alpha<.02?vec4(2,2,2,1):vec4(p.x/asp,p.y,land?.95:clamp(-p.z*.4,-.9,.9),1);}`
const DOT = `#version 300 es
precision mediump float;in vec4 col;out vec4 o;void main(){vec2 d=gl_PointCoord-.5;if(dot(d,d)>.27)discard;o=vec4(min(col.rgb,1.)*col.a,col.a);}`

// ---------- setup ----------
const cv = document.getElementById('swarm')
const gl = cv.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' })
const full = gl && gl.getExtension('EXT_color_buffer_float'), half = gl && !full && gl.getExtension('EXT_color_buffer_half_float')
if (!full && !half) { root.classList.add('plain'); const tick = () => { whereAmI(); requestAnimationFrame(tick) }; tick() } else robot.then(start)

function start() {
  const small = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches
  const side = small ? 320 : 512, N = side * side
  const program = (v, f) => {
    const p = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o) }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n) }
    return { p, u }
  }
  const sim = program(VS, SIM), dots = program(DRAW, DOT)
  const texture = (fmt, type, data, filter = gl.NEAREST, w = side, h = side) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter)
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, gl.RGBA, type, data); return t
  }
  // u, v spread evenly however many particles are switched on; z random; w is the job: 0 body, 1 ground, 2 stray.
  const base = new Float32Array(N * 4)
  for (let i = 0; i < N; i++) { const r = R(); base.set([(i * .7548776662466927) % 1, (i * .5698402909980532) % 1, R(), r < .2 ? 1 : r < .27 ? 2 : 0], i * 4) }
  const baseTex = texture(gl.RGBA32F, gl.FLOAT, base)
  const build = pick => {
    const p = new Float32Array(N * 4), c = new Uint8Array(N * 4)
    for (let i = 0; i < N; i++) { const [k, v] = pick(i); p.set([v[0], v[1], v[2], k], i * 4); c.set([v[3] * 255, v[4] * 255, v[5] * 255, 255], i * 4) }
    return { p: texture(gl.RGBA16F, gl.FLOAT, p), c: texture(gl.RGBA8, gl.UNSIGNED_BYTE, c) }
  }
  const shapes = { shelf: build(i => { const k = i % 5; return [k, draw[ORDER[k]]()] }) }
  const shapeOf = n => shapes[n] || (shapes[n] = build(() => [0, draw[n]()]))
  const later = window.requestIdleCallback || (f => setTimeout(f, 200))
  ORDER.reduce((after, n) => () => later(() => { shapeOf(n); after() }), () => {})()

  const buffers = [0, 1].map(() => {
    const f = gl.createFramebuffer(), t = [0, 1].map(() => texture(full ? gl.RGBA32F : gl.RGBA16F, full ? gl.FLOAT : gl.HALF_FLOAT, null))
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
    return { f, t }
  })
  const film = texture(gl.RGBA8, gl.UNSIGNED_BYTE, new Uint8Array(4), gl.LINEAR, 1, 1)
  gl.bindVertexArray(gl.createVertexArray())

  // ---------- size and input ----------
  let W, H, D, asp
  const size = () => { D = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * D; cv.height = H * D; asp = W / H }
  size(); addEventListener('resize', size)
  const wx = x => (x / W * 2 - 1) * asp, wy = y => 1 - y / H * 2
  const mouse = { x: 9, y: 9, on: 0, vx: 0, vy: 0, to: 0 }, bang = [0, 0, 0]
  let wind = 0, lastY = scrollY
  addEventListener('pointermove', e => { const x = wx(e.clientX), y = wy(e.clientY); if (mouse.to) { mouse.vx += (x - mouse.x) * 3; mouse.vy += (y - mouse.y) * 3 } mouse.x = x; mouse.y = y; mouse.to = calm ? 0 : 1 }, { passive: true })
  const off = () => { mouse.to = 0 }
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') off() }); addEventListener('pointercancel', off); document.addEventListener('pointerleave', off)
  addEventListener('pointerdown', e => { if (!calm && !e.target.closest('a,button')) { bang[0] = wx(e.clientX); bang[1] = wy(e.clientY); bang[2] = 3.2 } })
  let word = '', summon = 0
  addEventListener('keydown', e => { word = (word + e.key).slice(-3).toLowerCase(); if (word === 'cat') summon = performance.now() + 5000 })
  // Pointing at a name on the shelf makes that object jump and spin.
  const pose = ORDER.map(() => ({ yaw: 0, hop: 0, spin: 0, v: 0, hot: false })), names = $('.shelf a')
  names.forEach((a, i) => { const go = () => { if (!pose[i].hot && !calm) { pose[i].hot = true; pose[i].v = 2.4; pose[i].spin += T } }, stop = () => { pose[i].hot = false }
    a.addEventListener('pointerenter', go); a.addEventListener('pointerleave', stop); a.addEventListener('focus', go); a.addEventListener('blur', stop) })

  // ---------- scenes ----------
  const rectOf = e => { const r = e.getBoundingClientRect(); return [wx(r.left + r.width / 2), wy(r.top + r.height / 2), r.width / H, r.height / H] }
  const scene = (key, shape, g) => ({ key, shape, g, film: !!g && key.startsWith('film') })
  // Never leave dots many screens away, or they take ages to fly back.
  const reach = y => Math.max(-2, Math.min(2, y))
  const TILT = .3 // the robot is seen a little from above, like in the game
  const locate = s => {
    const c = Array(20).fill(0)
    if (s.shape === 'shelf') names.forEach((a, i) => {
      const r = a.getBoundingClientRect(), b = a.firstElementChild.getBoundingClientRect(), h = b.top - r.top
      const k = Math.min(r.width * (W > 800 ? .61 : .66), h * .5) / H * 2 * (W > 800 ? 1 : .94)
      c.splice(i * 4, 4, wx(r.left + r.width / 2), reach(wy(b.top - 8) + k * (i === 3 ? 1.2 : 1.02)), k, i === 3 ? TILT : 0)
    })
    else if (s.g) { const r = rectOf(s.g.box), k = Math.min(r[2] * .98, r[3] * 1.32, .84); c.splice(0, 4, r[0], Math.max(-.4, Math.min(.5, r[1] + (W > 800 ? .06 : 0))), k, s.shape === 'robot' ? TILT : 0) }
    else { const k = Math.min(asp * .42, .62); c.splice(0, 4, W > 800 ? asp * .45 : 0, W > 800 ? .1 : .35, k, 0) }
    return c
  }
  let A = scene('shelf', 'shelf'), B = A, since = calm ? 9 : .0, snap = 1, filmOf = null
  const cut = s => { if (s.key === B.key) return; A = B; B = s; since = 0; if (calm) { since = 9; snap = 1 } }
  const choose = now => {
    if (summon > now) return scene('cat!', 'cat')
    const g = games.find(g => g.el === part)
    if (!g) return part && part.dataset.shape ? scene('end', part.dataset.shape) : scene('shelf', 'shelf')
    const r = g.el.getBoundingClientRect(), p = -r.top / Math.max(1, r.height - innerHeight)
    // Only scrolling turns the object into the clip, and scrolling back brings the object back.
    // Sections are 3 screens tall, so .4 is 0.8 of a screen of scrolling.
    g.latched = p > (g.latched ? .3 : .4)
    return g.latched ? scene('film ' + g.clip, g.shape, g) : scene(g.shape, g.shape, g)
  }

  // ---------- loop ----------
  let live = side, last = performance.now(), clock = 0, slow = 0, frames = 0, flip = 0, lean = 0, hide = 0
  const inkNow = [1, 1, 1]
  const bind = (P, list) => { gl.useProgram(P.p); list.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[n], i) }) }
  function frame(now) {
    requestAnimationFrame(frame)
    const real = (now - last) / 1000; last = now
    const dt = Math.min(Math.max(real, .001), 1 / 30); clock += calm ? 0 : dt; since += dt
    // Too slow for this device: halve the swarm rather than stutter.
    if (real < .2) { slow += real; if (++frames === 50) { if (slow / 50 > .024 && live > side / 8 && !window.__full) live >>= 1; slow = frames = 0 } }
    whereAmI(); cut(choose(now))
    const g = B.film && B.g, ready = g && since > 1.25
    for (const x of games) x.box.classList.toggle('on', x === g && !!ready)
    hide += ((g && since > 1.75 ? 1 : 0) - hide) * (g && since > 1.75 ? .12 : 1)
    // Feed the clip to the swarm while the swarm is what you see.
    const src = B.film ? B.g : A.film && since < 1.6 ? A.g : B.g || null
    if (src && hide < .95) {
      const v = src.video.readyState >= 2 ? src.video : src.poster.complete && src.poster.naturalWidth ? src.poster : null
      if (v && (B.film || A.film || filmOf !== src)) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, film); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v); filmOf = src }
    }
    // Poses: a slow sway, a lean toward the pointer, and a hop when a name is pointed at.
    lean += ((mouse.to ? mouse.x / asp * .5 : 0) - lean) * (1 - Math.pow(.02, dt))
    const poses = []
    pose.forEach((q, i) => { q.v -= 9 * dt; q.hop = Math.max(0, q.hop + q.v * dt); if (!q.hop) q.v = q.hot && !calm ? 1.5 : 0; q.yaw += (q.spin - q.yaw) * (1 - Math.pow(.015, dt)); poses.push(q.yaw + Math.sin(clock * .9 + i * 1.7) * .34 + lean, Math.sin(clock * 1.1 + i * 2.1) * .05, q.hop + Math.sin(clock * 1.5 + i * 1.3) * .025) })
    const blow = scrollY - lastY; lastY = scrollY; wind += (Math.max(-60, Math.min(60, blow)) * .16 - wind) * .2
    mouse.on += (mouse.to - mouse.on) * .15; mouse.vx *= .86; mouse.vy *= .86
    const near = s => { if (!s.film) return [0, 0, 1, 1]; const r = rectOf(s.g.box); r[1] = reach(r[1]); return r }
    if (snap) A = B // opened partway down the page: start here, not up at the shelf
    const rA = near(A), rB = near(B), cA = locate(A), cB = locate(B)
    const clear = []
    for (const e of $('[data-clear]')) { const r = e.getBoundingClientRect(); if (r.bottom > 0 && r.top < H && clear.length < 28) { const q = rectOf(e); clear.push(q[0], q[1], q[2] + .012, q[3] + .012) } }
    while (clear.length < 28) clear.push(0)
    const shared = P => {
      gl.uniform4fv(P.u.rA, rA); gl.uniform4fv(P.u.rB, rB); gl.uniform4fv(P.u.cA, cA); gl.uniform4fv(P.u.cB, cB); gl.uniform4fv(P.u.clear, clear)
      gl.uniform1f(P.u.mA, +A.film); gl.uniform1f(P.u.mB, +B.film); gl.uniform1f(P.u.since, since); gl.uniform1f(P.u.time, clock); gl.uniform1f(P.u.asp, asp); gl.uniform3fv(P.u.pose, poses)
    }
    const sA = shapeOf(A.shape), sB = shapeOf(B.shape)
    const from = buffers[flip], to = buffers[flip ^= 1]
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, side, live)
    bind(sim, [['base', baseTex], ['tA', sA.p], ['tB', sB.p], ['pos', from.t[0]], ['vel', from.t[1]]]); shared(sim)
    gl.uniform1f(sim.u.dt, dt); gl.uniform1f(sim.u.turb, 1); gl.uniform1f(sim.u.snap, snap)
    gl.uniform4f(sim.u.mouse, mouse.x, mouse.y, mouse.on, Math.min(2, Math.hypot(mouse.vx, mouse.vy))); gl.uniform4f(sim.u.wind, mouse.vx, mouse.vy, wind, 0); gl.uniform4f(sim.u.bang, bang[0], bang[1], bang[2], 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3); bang[2] = 0; if (snap) { snap = 0; if (!calm && B.shape === 'shelf') burstIn() }

    const ink = part.dataset.ink; for (let i = 0; i < 3; i++) inkNow[i] += (parseInt(ink.slice(1 + i * 2, 3 + i * 2), 16) / 255 - inkNow[i]) * .09
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
    bind(dots, [['base', baseTex], ['tA', sA.p], ['tB', sB.p], ['pos', to.t[0]], ['vel', to.t[1]], ['kA', sA.c], ['kB', sB.c], ['film', film]]); shared(dots)
    const n = side * live, body = n * .73
    const k = cB[2] * H / 2 * D, objDot = Math.sqrt(k * k * 1.7 * (B.shape === 'shelf' ? 5 : 1) / body) * (B.shape === 'shelf' ? 2.6 : B.shape === 'robot' ? 2.5 : 2.1)
    const F = B.film ? rB : A.film ? rA : [0, 0, .5, .5], filmDot = Math.sqrt(F[2] * F[3] * H * H * D * D / body) * 1.55
    let crop = [0, 0, 1, 1]
    if (filmOf) { const natural = (filmOf.poster.naturalWidth || 16) / (filmOf.poster.naturalHeight || 9), shown = F[2] / F[3]; crop = shown < natural ? [(1 - shown / natural) / 2, 0, shown / natural, 1] : [0, (1 - natural / shown) / 2, 1, natural / shown] }
    gl.uniform2i(dots.u.dim, side, live); gl.uniform4f(dots.u.ink, ...inkNow, 1); gl.uniform4fv(dots.u.crop, crop)
    gl.uniform1f(dots.u.dots, Math.max(1.1 * D, Math.min(objDot, 3 * D))); gl.uniform1f(dots.u.filmDot, Math.max(1, filmDot)); gl.uniform1f(dots.u.hide, hide)
    gl.drawArrays(gl.POINTS, 0, n)
  }
  // Opening: everything starts as one tight knot in the middle and is thrown onto the shelf.
  function burstIn() { bang[0] = 0; bang[1] = -.35; bang[2] = 5 }
  requestAnimationFrame(frame)
}
