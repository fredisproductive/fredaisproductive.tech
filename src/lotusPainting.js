export function startHeroPainting(cv, options = {}) {
  const paintSrc = options.paintSrc || '/assets/lotus.jpg';
  const getLightTheme = options.getLightTheme || (() => false);
  let lightTheme = getLightTheme();
  let running = true;
  let rafId = 0;
  let resizeTimer = 0;

  const gl = cv.getContext('webgl2', { antialias: false, alpha: true });
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!gl) {
    cv.style.display = 'none';
    return () => {};
  }

  const floatOK = !!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('OES_texture_float_linear');

  /* ================= SHADERS ================= */
  const VS = `#version 300 es
  out vec2 v;
  void main(){
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    v = p;
    gl_Position = vec4(p * 2. - 1., 0., 1.);
  }`;

  const NOISE = `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), u.x),
               mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
  }
  float lumv(vec3 c){ return dot(c, vec3(.299, .587, .114)); }`;

  // --- Water wave simulation ---
  const SIM = `#version 300 es
  precision highp float;
  uniform sampler2D uS;
  uniform vec2 uTx;
  uniform float uAsp;
  uniform vec4 uDrop[16];
  uniform int uN;
  uniform vec4 uSeg;
  uniform float uSegS, uSegR;
  in vec2 v; out vec4 o;

  float segd(vec2 p, vec2 a, vec2 b){
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0., 1.);
    return length(pa - ba * h);
  }

  void main(){
    vec4 c = texture(uS, v);
    float l = texture(uS, v - vec2(uTx.x, 0)).r;
    float r = texture(uS, v + vec2(uTx.x, 0)).r;
    float d = texture(uS, v - vec2(0, uTx.y)).r;
    float u = texture(uS, v + vec2(0, uTx.y)).r;
    float h = (l + r + d + u) * .5 - c.g;
    h *= .985;

    vec2 A = vec2(uAsp, 1.), q = v * A;
    for (int i = 0; i < 16; i++) {
      if (i >= uN) break;
      vec2 dp = q - uDrop[i].xy * A;
      float rr = uDrop[i].z;
      h += uDrop[i].w * exp(-dot(dp, dp) / (rr * rr));
    }
    if (uSegS != 0.) {
      float dd = segd(q, uSeg.xy * A, uSeg.zw * A);
      h += uSegS * exp(-dd * dd / (uSegR * uSegR));
    }
    o = vec4(clamp(h, -4., 4.), c.r, 0., 1.);
  }`;

  // --- Per-cell ASCII painting shading (adapted from nluca.space) ---
  const CELL = `#version 300 es
  precision highp float;
  uniform sampler2D uPaint, uMask, uH;
  uniform vec2 uGrid, uScr, uSimTx, uPar;
  uniform vec4 uCover, uCam;
  uniform float uT, uLod, uAsp, uIntro, uRain, uHasSim, uCellW, uXh;
  uniform vec3 uMouse;
  uniform vec4 uKoi[3];
  uniform vec4 uFish[18];
  uniform int uRampN, uDir0, uGl0, uWave;
  layout(location = 0) out vec4 o0;
  layout(location = 1) out vec4 o1;
  ${NOISE}

  // Pinhole camera looking down onto a pond plane
  vec2 toWorld(vec2 s){
    float Z = 1. / ((s.y + uCam.x) * uCam.y);
    return vec2((s.x - .5) * uAsp * uCam.y * Z, Z);
  }
  vec2 toScreen(vec2 w){
    return vec2(w.x / (w.y * uAsp * uCam.y) + .5, 1. / (w.y * uCam.y) - uCam.x);
  }
  vec2 toSim(vec2 w){
    return vec2((w.x + uXh) / (2. * uXh), (w.y - uCam.z) / (uCam.w - uCam.z));
  }
  float wN(vec2 P){
    return vn(P * 34. + vec2(uT * .5, -uT * .9)) * .6
         + vn(P * vec2(82., 70.) + vec2(-uT * 1.1, -uT * 1.6)) * .4;
  }

  void main(){
    vec2 cid = floor(gl_FragCoord.xy);
    vec2 cu = gl_FragCoord.xy / uGrid;
    vec2 s = vec2(cu.x, 1. - cu.y);
    vec2 pw = vec2(s.x * uAsp, s.y);
    vec2 P = toWorld(s);
    vec3 pos = vec3(P.x, 0., P.y);

    // Surface normal
    float h = 0., gx = 0., gz = 0.;
    if (uHasSim > .5) {
      vec2 su = toSim(P), o = uSimTx * 1.5;
      h = texture(uH, su).r;
      gx = texture(uH, su + vec2(o.x, 0)).r - texture(uH, su - vec2(o.x, 0)).r;
      gz = texture(uH, su + vec2(0, o.y)).r - texture(uH, su - vec2(0, o.y)).r;
    }
    float gust = .4 + .6 * smoothstep(.25, .9, vn(vec2(P.x * 2.2 - uT * .2, P.y * 1.4 - uT * .12)));
    gust *= 1. + uRain * .9;
    float e = .0015;
    vec2 mg = vec2(wN(P + vec2(e, 0)) - wN(P - vec2(e, 0)),
                   wN(P + vec2(0, e)) - wN(P - vec2(0, e))) / (2. * e);
    vec3 N = normalize(vec3(-gx * 2.7 - mg.x * .001 * gust, 1.,
                            -gz * 2.7 - mg.y * .001 * gust));
    float slope = length(vec2(gx, gz));

    // Refract painting lookup
    vec2 p0 = s * uCover.xy + uCover.zw + uPar;
    float inFrame = step(0., p0.x) * step(p0.x, 1.)
                  * step(0., p0.y) * step(p0.y, 1.);
    vec3 m = texture(uMask, p0).rgb;
    float fl  = clamp(m.r + m.g * 1.2, 0., 1.);
    float flo = m.g;
    float wil = m.b;
    float wat = (1. - fl) * (1. - wil * .6);

    vec2 Pr = P + N.xz * .045 * (wat * .9 + .1) - vec2(0., h * .004 * fl);
    vec2 p = toScreen(Pr) * uCover.xy + uCover.zw + uPar;
    p.x += wil * sin(p.y * 30. + uT * .85 + p.x * 5.) * .0021 * (.6 + gust);

    vec4 paint = textureLod(uPaint, p, uLod);
    vec3 col = paint.rgb;
    col = clamp(col + (col - textureLod(uPaint, p, uLod + 2.5).rgb) * .5, 0., 1.);

    // Subtle shadow fish (no koi in lotus)
    vec2 kp = P + N.xz * .02;
    for (int i = 0; i < 18; i++) {
      vec4 F = uFish[i];
      vec2 d = kp - F.xy;
      if (dot(d, d) > F.w * F.w * 4.) continue;
      float ca = cos(F.z), sa = sin(F.z);
      vec2 l = vec2(dot(d, vec2(ca, sa)), dot(d, vec2(-sa, ca))) / F.w;
      l.y += sin(l.x * 4. - uT * 9. - float(i)) * .08 * smoothstep(.3, -1., l.x);
      float w = .22 * smoothstep(-1.2, .1, l.x) * (1. - smoothstep(.6, 1., l.x) * .7) + .02;
      float body = smoothstep(.06, -.04, abs(l.y) - w) * step(-1.2, l.x) * step(l.x, 1.);
      float tail = smoothstep(.06, -.04, abs(l.y) - .26 * smoothstep(-1.05, -1.45, l.x))
                 * step(-1.5, l.x) * step(l.x, -1.);
      col = mix(col, col * vec3(.55, .58, .68), max(body, tail * .8) * .45 * (1. - fl));
    }

    // Lighting
    vec3 V = normalize(vec3(0., 1., 0.) - pos);
    vec3 sunL = normalize(vec3(-.18, .62, .5));
    vec3 lamp = vec3(uMouse.x, .14, uMouse.y);
    vec3 L = normalize(mix(sunL, normalize(lamp - pos), uMouse.z * .5));
    vec3 Hv = normalize(L + V);
    float nh = max(dot(N, Hv), 0.);
    float spec = (pow(nh, mix(200., 700., uMouse.z)) * .85 + pow(nh, 34.) * .04)
               * wat * (1. - uRain * .45);
    float dif = clamp((dot(N, L) - L.y) * 2.6 * wat, -1., 1.);
    col = dif < 0.
      ? mix(col, col * vec3(.8, .78, .9), -dif * .6)
      : mix(col, vec3(1., .97, .93), dif * .16);
    float fr = pow(1. - max(dot(N, V), 0.), 5.);
    col = mix(col, vec3(.96, .95, .95),
              clamp(fr * .3 + (1. - N.y) * .6, 0., .16) * wat);

    col *= .93 + .15 * vn(P * 4. + vec2(uT * .03, uT * .015));
    vec2 md = P - uMouse.xy;
    float pool = exp(-dot(md, md) * 240.) * uMouse.z;
    col = col * (1. + pool * .07) + vec3(1., .9, .76) * pool * .02;
    col = mix(col, col * vec3(.85, .88, .97), uRain * .35);

    float lu = lumv(col);
    col = mix(vec3(lu), col, 1.8);
    col = clamp(col, 0., 1.);
    float petal = smoothstep(.03, .16, col.r - max(col.g, col.b));
    col = mix(col, clamp(col * vec3(1.24, .88, .92) + vec3(.025, .005, .012), 0., 1.), petal);
    spec = max(spec, step(.998, hash(cid + floor(uT * 5.) * 1.37))
                    * wat * (1. - uRain) * .7 * gust);

    // Presence (dissolve at edges)
    vec2 ed = vec2(min(s.x, 1. - s.x) * uAsp, min(s.y, 1. - s.y));
    float pres = smoothstep(0., .05, min(ed.x, ed.y) + (vn(pw * 8.) - .5) * .08)
               * smoothstep(.07, .22, 1. - s.y + (vn(pw * 6. + 3.) - .5) * .06);
    float th = hash(cid * .913 + 7.) * .55 + length((s - .5) * vec2(uAsp, 1.)) * .45;
    pres *= smoothstep(th, th + .35, uIntro * 1.4)
          * smoothstep(.02, .2, paint.a) * inFrame;

    // Glyph selection
    float ink = pow(clamp((.82 - lumv(col)) / .6, 0., 1.), 1.1);
    ink = .42 + .58 * ink;
    ink = max(ink, .55 + flo * .3);
    ink *= mix(.3, 1., pres);
    ink += (hash(cid + floor(uT * 2.5) * 3.1) - .5) * .075 * (.4 + gust * .6) * wat;
    int idx = int(floor(clamp(ink, 0., .999) * float(uRampN)));

    // Direction glyphs from gradient
    vec2 dpx = vec2(uCellW / uScr.x * uCover.x, uCellW / uScr.y * uCover.y) * 1.3;
    float lod2 = max(uLod - 1., 0.);
    float lx = lumv(textureLod(uPaint, p + vec2(dpx.x, 0), lod2).rgb)
             - lumv(textureLod(uPaint, p - vec2(dpx.x, 0), lod2).rgb);
    float ly = lumv(textureLod(uPaint, p + vec2(0, dpx.y), lod2).rgb)
             - lumv(textureLod(uPaint, p - vec2(0, dpx.y), lod2).rgb);
    float gm = length(vec2(lx, ly));
    if (gm > .13 + hash(cid + 3.3) * .18 - wil * .09 && ink > .25 && flo < .3) {
      vec2 dir = vec2(-ly, lx);
      float ang = atan(-dir.y, dir.x);
      if (ang < 0.) ang += 3.14159265;
      int k = (ang < .3927 || ang >= 2.7489) ? 0
            : ang < 1.1781 ? 1
            : ang < 1.9635 ? 2 : 3;
      idx = uDir0 + k;
    }
    float wv = smoothstep(.05, .18, slope) * wat;
    if (wv > hash(cid * 2.3 + floor(uT * 9.)) * .9 + .1) {
      idx = uWave + (h > 0. ? 0 : 1);
      col = h > 0.
        ? mix(col, vec3(1., .97, .94), .2 * wv)
        : col * mix(vec3(1.), vec3(.82, .8, .92), .4 * wv);
    }
    if (spec > .45) {
      idx = uGl0 + (spec > .85 ? 1 : 0);
      col = mix(col, vec3(1., .985, .955), clamp(spec, 0., .8));
    }
    if (pres < hash(cid * 1.7 + 2.) * .9 + .05) idx = 0;

    o0 = vec4(col, (float(idx) + .5) / 255.);
    vec3 fc = mix(vec3(lumv(col)), col, 1.3);
    vec3 glow = fc * flo * (.1 + .05 * sin(uT * .9 + p.x * 25.))
              + vec3(1., .96, .9) * clamp(spec, 0., 1.) * .3
              + vec3(1., .88, .7) * pool * .05;
    o1 = vec4(glow * pres, pres);
  }`;

  // --- Final screen output: glyphs + bloom + paper + grain ---
  const OUT = `#version 300 es
  precision highp float;
  uniform sampler2D uC0, uC1, uAtlas;
  uniform vec2 uGrid, uCellPx, uScrPx;
  uniform float uAtlasN, uT, uRain, uAsp, uIntro, uGl0, uWash, uLightTheme;
  in vec2 v; out vec4 o;
  ${NOISE}

  void main(){
    vec2 fp = gl_FragCoord.xy;
    vec2 fd = vec2(fp.x, uScrPx.y - fp.y);
    vec2 cf = fd / uCellPx;
    ivec2 ci = ivec2(floor(cf));
    vec2 lc = clamp(fract(cf), .02, .98);
    ivec2 tc = ivec2(ci.x, int(uGrid.y) - 1 - ci.y);

    vec4 c0 = texelFetch(uC0, tc, 0);
    float cp = texelFetch(uC1, tc, 0).a;

    vec2 uvc = vec2(cf.x / uGrid.x, 1. - cf.y / uGrid.y);
    vec3 sm = texture(uC0, uvc).rgb;

    float idx = floor(c0.a * 255.);
    vec2 au = vec2((idx + lc.x) / uAtlasN, lc.y);
    float ga = textureGrad(uAtlas, au,
                           vec2(1. / (uCellPx.x * uAtlasN), 0.),
                           vec2(0., 1. / uCellPx.y)).r
             * smoothstep(.05, .7, cp);
    vec2 u = fp / uScrPx;
    float edge = 1. - smoothstep(.025, .22,
      min(min(u.x, 1. - u.x) * uAsp, min(u.y, 1. - u.y)));
    ga *= 1. - edge * .7;

    vec3 gcol = mix(c0.rgb, sm, .5);
    if (idx < uGl0) gcol *= .9;
    gcol = mix(gcol, gcol * .78, uLightTheme);
    float gLum = lumv(gcol);
    gcol = mix(vec3(gLum), gcol, mix(1., 1.8, uLightTheme));

    vec3 col = gcol * ga;

    // Bloom
    vec3 b = textureLod(uC1, uvc, 1.).rgb * .28
           + textureLod(uC1, uvc, 2.5).rgb * .2
           + textureLod(uC1, uvc, 4.).rgb * .14
           + textureLod(uC1, uvc, 5.5).rgb * .08;
    col = 1. - (1. - col) * (1. - clamp(b, 0., 1.));

    float alpha = clamp(ga + max(max(b.r, b.g), b.b), 0., 1.);
    o = vec4(col, alpha);
  }`;

  /* ================= HELPERS ================= */
  function sh(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s));
    }
    return s;
  }

  function prog(fs) {
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p));
    }
    const U = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i);
      const nm = a.name.replace('[0]', '');
      U[nm] = gl.getUniformLocation(p, a.name);
    }
    return { p, U };
  }

  const Psim  = prog(SIM);
  const Pcell = prog(CELL);
  const Pout  = prog(OUT);
  gl.bindVertexArray(gl.createVertexArray());

  function tex(w, h, ifmt, fmt, type, filt, data = null) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function imgTex(img) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  const load = src => new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

  /* ================= AUTO-GENERATE MASK FROM PHOTO =================
     For ink-wash lotuses:
     - red/pink petals → .g (float = "flower")
     - dark ink strokes / stems → .b (willow = "sway")
     - everything else (white paper & blue washes) → calm water
  */
  function makeMask(img) {
    const W = 512, H = Math.round(W * img.naturalHeight / img.naturalWidth);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H);
    const out = x.createImageData(W, H);

    for (let i = 0; i < d.data.length; i += 4) {
      const r = d.data[i] / 255, g = d.data[i+1] / 255, b = d.data[i+2] / 255;
      const lum = 0.299*r + 0.587*g + 0.114*b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);

      // Red / pink petals: red channel dominant and saturated
      const pink = Math.max(0, Math.min(1, (r - Math.max(g, b)) * 3.2));
      // Dark ink strokes / stems
      const ink = Math.max(0, Math.min(1, (0.45 - lum) * 2.4));
      // Blue wash — floats a bit more than paper, but less than petals
      const blueWash = Math.max(0, Math.min(1, (b - r) * 1.8)) * 0.35;

      const flower = Math.max(pink, blueWash * 0.8);
      const willow = ink * (1 - pink * 0.6);

      out.data[i]   = Math.round(flower * 255);   // R (flower-ness)
      out.data[i+1] = Math.round(flower * 255);   // G (float)
      out.data[i+2] = Math.round(willow * 255);   // B (sway/willow)
      out.data[i+3] = 255;
    }
    x.putImageData(out, 0, 0);
    return c;
  }

  /* ================= GLYPH ATLAS ================= */
  const RAMP_CAND = [' ', '.', ',', ':', ';', '~', '=', '+', '*', 'x', '%', '#', '&', '$', '@'];
  const DIRS = ['-', '/', '|', '\\'];
  const GLINTS = ['+', '*'];
  const WAVES = ['~', '-'];
  let atlasT, ATLAS_N, RAMP_N, DIR0, GL0, WAVE0;

  function buildAtlas() {
    const sh = 96, sw = Math.round(sh / 1.7), fsz = Math.round(sh * .8);
    const font = `800 ${fsz}px "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace`;
    const m = document.createElement('canvas');
    m.width = sw; m.height = sh;
    const mc = m.getContext('2d', { willReadFrequently: true });

    const dens = ch => {
      mc.fillStyle = '#000'; mc.fillRect(0, 0, sw, sh);
      mc.fillStyle = '#fff'; mc.font = font;
      mc.textAlign = 'center'; mc.textBaseline = 'middle';
      mc.fillText(ch, sw / 2, sh * .53);
      const d = mc.getImageData(0, 0, sw, sh).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s += d[i];
      return s;
    };

    const ramp = RAMP_CAND.map(c => [c, dens(c)])
      .sort((a, b) => a[1] - b[1]).map(a => a[0]);

    const all = [...ramp, ...DIRS, ...GLINTS, ...WAVES];
    RAMP_N = ramp.length;
    DIR0  = ramp.length;
    GL0   = ramp.length + DIRS.length;
    WAVE0 = GL0 + GLINTS.length;
    ATLAS_N = all.length;

    const a = document.createElement('canvas');
    a.width = sw * all.length;
    a.height = sh;
    const ac = a.getContext('2d');
    ac.fillStyle = '#000'; ac.fillRect(0, 0, a.width, a.height);
    ac.fillStyle = '#fff'; ac.font = font;
    ac.textAlign = 'center'; ac.textBaseline = 'middle';
    all.forEach((c, i) => ac.fillText(c, i * sw + sw / 2, sh * .53));

    atlasT = imgTex(a);
  }

  /* ================= STATE ================= */
  const Y0 = .8, KV = .25;
  let ZN = 2, ZF = 5, XH = 1;
  let W, H, dpr, simW, simH, simA, simB, fbA, fbB, c0, c1, fbC;
  let gridW = 0, gridH = 0;
  let paintT, maskT, PW = 1200, PH = 800;
  let cellW = 5, T = 0, last = 0, start = 0;
  let paintVis = 1, intro = 0;
  let mx = .5, my = .5, mOn = 0, mOnT = 0, pmx = null, pmy = null, segQ = null;
  let down = false, downT = 0, rain = 0;
  const drops = [];
  let ambT = 1;
  let school = [];
  const koi = [];

  const toW = (sx, sy) => {
    const Z = 1 / ((sy + Y0) * KV);
    return [(sx - .5) * (W / H) * KV * Z, Z];
  };
  const toUV = (X, Z) => [(X + XH) / (2 * XH), (Z - ZN) / (ZF - ZN)];
  const dropW = (X, Z, rW, str) => {
    const [u, v] = toUV(X, Z);
    drops.push([u, v, rW / (ZF - ZN), str]);
  };
  const drop = (sx, sy, rW, str) => {
    const [X, Z] = toW(sx, sy);
    dropW(X, Z, rW, str);
  };

  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = Math.max(1, cv.clientWidth || cv.parentElement?.clientWidth || innerWidth);
    H = Math.max(1, cv.clientHeight || cv.parentElement?.clientHeight || innerHeight);
    cv.width  = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const asp = W / H;
    ZN = 1 / ((1 + Y0) * KV);
    ZF = 1 / (Y0 * KV);
    XH = .5 * asp * KV * ZF;

    // Small school of shadow fish
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    school = Array.from({ length: 14 }, () => ({
      x: (r() - .5) * .3,
      z: ZN + (ZF - ZN) * (.45 + (r() - .5) * .2),
      vx: .1, vz: 0,
      ox: (r() - .5) * .14,
      oz: (r() - .5) * .1,
      s: .011 * (.8 + .4 * r())
    }));

    if (floatOK) {
      const tx = asp * KV * ZN / (W / 3.4);
      simW = Math.ceil(2 * XH / tx);
      simH = Math.ceil((ZF - ZN) / tx);
      const k = Math.sqrt(Math.min(1, 1.3e6 / (simW * simH)));
      simW = Math.max(64, Math.ceil(simW * k));
      simH = Math.max(64, Math.ceil(simH * k));
      [simA, simB] = [0, 1].map(() =>
        tex(simW, simH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR));
      [fbA, fbB] = [simA, simB].map(t => {
        const f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0,
                                gl.TEXTURE_2D, t, 0);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return f;
      });
    }
    cellW = Math.max(3.1, Math.min(4.0, W / 360));
    gridW = gridH = 0;
  }

  function ensureGrid(cols, rows) {
    if (cols === gridW && rows === gridH) return;
    gridW = cols; gridH = rows;
    if (!c0) {
      c0 = tex(cols, rows, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR);
      c1 = tex(cols, rows, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR);
      fbC = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbC);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0,
                              gl.TEXTURE_2D, c0, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1,
                              gl.TEXTURE_2D, c1, 0);
    } else {
      for (const t of [c0, c1]) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cols, rows, 0,
                      gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
    }
  }

  /* ================= INPUT ================= */
  const toS = e => {
    const rect = cv.getBoundingClientRect();
    return [
      (e.clientX - rect.left) / Math.max(rect.width, 1),
      (e.clientY - rect.top) / Math.max(rect.height, 1),
    ];
  };
  const overCanvas = e => {
    const [x, y] = toS(e);
    return x >= 0 && x <= 1 && y >= 0 && y <= 1;
  };

  const onPointerMove = e => {
    if (!overCanvas(e)) {
      mOnT = 0;
      return;
    }
    const [x, y] = toS(e);
    if (pmx !== null && T > 1) {
      segQ = segQ ? [segQ[0], segQ[1], x, y] : [pmx, pmy, x, y];
    }
    pmx = x; pmy = y; mx = x; my = y; mOnT = 1;
  };

  const onPointerDown = e => {
    if (!overCanvas(e)) return;
    const [x, y] = toS(e);
    mx = x; my = y; pmx = x; pmy = y; mOnT = 1;
    down = true; downT = T;
    drop(x, y, .016, -3.2);
  };

  const up = () => {
    down = false;
    pmx = pmy = null;
  };
  addEventListener('pointermove', onPointerMove);
  addEventListener('pointerdown', onPointerDown);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);

  /* ================= RENDER LOOP ================= */
  function frame(now) {
    if (!running) return;
    lightTheme = getLightTheme();
    const rdt = Math.min(.25, (now - last) / 1000 || .016);
    const dt = Math.min(.05, rdt);
    last = now;
    T += dt * (RM ? .35 : .55);

    // intro fade-in 0 → 1 over ~4s
    if (start) intro = Math.max(0, Math.min(1, (T / 4.0)));
    paintVis = intro;

    const cw = cellW, ch = cw * 1.7;
    const cols = Math.ceil(W / cw), rows = Math.ceil(H / ch);
    ensureGrid(cols, rows);
    mOn += (mOnT - mOn) * Math.min(1, dt * 3);

    const rt = down && T - downT > .35 ? 1 : 0;
    rain += (rt - rain) * Math.min(1, dt * (rt ? .9 : .6));

    // Fish motion
    const [MX, MZ] = toW(mx, my);
    {
      const cxs = Math.sin(T * .06) * XH * .4;
      const czs = ZN + (ZF - ZN) * (.48 + .2 * Math.sin(T * .085 + 1));
      const vmax = .13, vmin = .05;
      for (const f of school) {
        let ax = 0, az = 0, avx = 0, avz = 0, n = 0;
        for (const g of school) {
          if (g === f) continue;
          const dx = g.x - f.x, dz = g.z - f.z, d2 = dx * dx + dz * dz;
          if (d2 < .008) {
            n++; avx += g.vx; avz += g.vz;
            if (d2 < .0006) {
              const d = Math.sqrt(d2) + 1e-4;
              ax -= dx / d * .9; az -= dz / d * .9;
            }
          }
        }
        const tx = cxs + f.ox - f.x, tz = czs + f.oz - f.z;
        const td = Math.hypot(tx, tz) + 1e-4;
        ax += (tx / td * vmax - f.vx) * .8;
        az += (tz / td * vmax - f.vz) * .8;
        if (n) { ax += (avx / n - f.vx) * 1.3; az += (avz / n - f.vz) * 1.3; }

        const ex = f.x - MX, ez = f.z - MZ;
        const ed = Math.hypot(ex, ez) + 1e-4;
        let fast = 1;
        if (mOn > .5 && ed < .2) {
          const k = 1 - ed / .2;
          ax += ex / ed * 2.2 * k;
          az += ez / ed * 2.2 * k;
          fast = 2.4;
        }
        f.vx += ax * dt; f.vz += az * dt;
        const sp = Math.hypot(f.vx, f.vz) + 1e-6;
        const ns = Math.max(vmin, Math.min(vmax * fast, sp));
        f.vx *= ns / sp; f.vz *= ns / sp;
        f.x += f.vx * dt; f.z += f.vz * dt;
      }
    }

    // Ambient ripples + rain
    ambT -= dt;
    if (ambT < 0 && T > 1) {
      ambT = 1.2 + Math.random() * 2.2;
      drop(.08 + Math.random() * .84, .12 + Math.random() * .8, .006, -.55);
    }
    const nr = rain * 4 * dt * 60 / 4;
    for (let i = 0; i < nr; i++) {
      if (Math.random() < .6) {
        drop(Math.random(), .05 + Math.random() * .95, .0045, -.7 * rain);
      }
    }

    // 1) Water simulation
    if (floatOK) {
      gl.useProgram(Psim.p);
      gl.viewport(0, 0, simW, simH);
      gl.uniform2f(Psim.U.uTx, 1 / simW, 1 / simH);
      gl.uniform1f(Psim.U.uAsp, 2 * XH / (ZF - ZN));

      for (let step = 0; step < 1; step++) {
        const batch = step === 0 ? drops.splice(0, 16) : [];
        const arr = new Float32Array(64);
        batch.forEach((d, i) => arr.set(d, i * 4));
        gl.uniform4fv(Psim.U.uDrop, arr);
        gl.uniform1i(Psim.U.uN, batch.length);

        if (step === 0 && segQ) {
          const a0 = toW(segQ[0], segQ[1]);
          const a1 = toW(segQ[2], segQ[3]);
          const u0 = toUV(...a0), u1 = toUV(...a1);
          const sp = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]);
          gl.uniform4f(Psim.U.uSeg, u0[0], u0[1], u1[0], u1[1]);
          gl.uniform1f(Psim.U.uSegS, -Math.min(sp * 8, .35));
          gl.uniform1f(Psim.U.uSegR, .0095 / (ZF - ZN));
          segQ = null;
        } else {
          gl.uniform1f(Psim.U.uSegS, 0);
        }

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, simA);
        gl.uniform1i(Psim.U.uS, 0);

        gl.bindFramebuffer(gl.FRAMEBUFFER, fbB);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        [simA, simB] = [simB, simA];
        [fbA, fbB] = [fbB, fbA];
      }
    } else {
      drops.length = 0;
    }

    // 2) Per-cell painting
    const sa = W / H, pa = PW / PH, fit = .96;
    let cx, cy;
    if (sa < pa) { cx = 1 / fit; cy = pa / sa / fit; }
    else         { cx = sa / pa / fit; cy = 1 / fit; }
    const parX = (mx - .5) * -.008 * mOn;
    const parY = (my - .5) * -.006 * mOn;
    const ppx  = cy * PH / H;

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbC);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, cols, rows);
    gl.useProgram(Pcell.p);
    const U = Pcell.U;

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, paintT); gl.uniform1i(U.uPaint, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, maskT);  gl.uniform1i(U.uMask, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, floatOK ? simA : paintT); gl.uniform1i(U.uH, 2);

    gl.uniform2f(U.uGrid, cols, rows);
    gl.uniform2f(U.uScr, W, H);
    gl.uniform2f(U.uSimTx, floatOK ? 1 / simW : 0, floatOK ? 1 / simH : 0);
    gl.uniform2f(U.uPar, parX, parY);
    gl.uniform4f(U.uCover, cx, cy, .5 - cx / 2, .5 - cy / 2);
    gl.uniform1f(U.uT, T);
    gl.uniform1f(U.uLod, Math.max(0, Math.log2(Math.max(1, cw * ppx * .8))));
    gl.uniform1f(U.uAsp, sa);
    gl.uniform1f(U.uIntro, intro);
    gl.uniform1f(U.uRain, rain);
    gl.uniform1f(U.uHasSim, floatOK ? 1 : 0);
    gl.uniform1f(U.uCellW, cw);
    gl.uniform3f(U.uMouse, MX, MZ, mOn);
    gl.uniform4f(U.uCam, Y0, KV, ZN, ZF);
    gl.uniform1f(U.uXh, XH);

    const fd = new Float32Array(72);
    school.forEach((f, i) => fd.set([f.x, f.z, Math.atan2(f.vz, f.vx), f.s], i * 4));
    gl.uniform4fv(U.uFish, fd);

    gl.uniform1i(U.uRampN, RAMP_N);
    gl.uniform1i(U.uDir0, DIR0);
    gl.uniform1i(U.uGl0, GL0);
    gl.uniform1i(U.uWave, WAVE0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    for (const t of [c0, c1]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
    }

    // 3) Output pass
    gl.useProgram(Pout.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cv.width, cv.height);
    const O = Pout.U;

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c0); gl.uniform1i(O.uC0, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, c1); gl.uniform1i(O.uC1, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, atlasT); gl.uniform1i(O.uAtlas, 2);

    gl.uniform2f(O.uGrid, cols, rows);
    gl.uniform2f(O.uCellPx, cw * dpr, ch * dpr);
    gl.uniform2f(O.uScrPx, cv.width, cv.height);
    gl.uniform1f(O.uAtlasN, ATLAS_N);
    gl.uniform1f(O.uWash, 1);
    gl.uniform1f(O.uGl0, GL0);
    gl.uniform1f(O.uT, T);
    gl.uniform1f(O.uRain, rain);
    gl.uniform1f(O.uAsp, sa);
    gl.uniform1f(O.uIntro, intro);
    gl.uniform1f(O.uLightTheme, lightTheme ? 1 : 0);

    gl.drawArrays(gl.TRIANGLES, 0, 3);

    rafId = requestAnimationFrame(frame);
  }

  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  };
  addEventListener('resize', onResize);
  const resizeObserver = typeof ResizeObserver === 'function'
    ? new ResizeObserver(onResize)
    : null;
  resizeObserver?.observe(cv);

  /* ================= BOOT ================= */
  const fontReady = Promise.race([
    document.fonts
      ? Promise.all([document.fonts.load('800 40px "JetBrains Mono"')])
      : Promise.resolve(),
    new Promise(r => setTimeout(r, 2200))
  ]);

  const injectFont = () => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@800&display=swap';
    document.head.appendChild(l);
  };
  injectFont();

  Promise.all([load(paintSrc), fontReady]).then(([pi]) => {
    if (!running) return;
    PW = pi.naturalWidth || 1200;
    PH = pi.naturalHeight || 800;
    paintT = imgTex(pi);
    maskT  = imgTex(makeMask(pi));
    buildAtlas();
    resize();
    start = last = performance.now();
    if (RM) { T = 4; intro = 1; }
    rafId = requestAnimationFrame(frame);
  });

  return () => {
    running = false;
    cancelAnimationFrame(rafId);
    clearTimeout(resizeTimer);
    removeEventListener('resize', onResize);
    removeEventListener('pointermove', onPointerMove);
    removeEventListener('pointerdown', onPointerDown);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    resizeObserver?.disconnect();
  };
}