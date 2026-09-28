/* Noir Film engine — post-processing: separable-blur bloom, grade, ink edges, chromatic aberration,
   gate weave, flicker, film grain, dust and scratches. WebGL1 with a Canvas2D fallback. */
(function () {
  'use strict';
  const NF = window.NF;

  const VS = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main(){ v_uv = a_pos*0.5+0.5; gl_Position = vec4(a_pos,0.0,1.0); }`;

  const PREC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

  // scene texture is uploaded with FLIP_Y so v_uv matches image orientation
  const FS_BRIGHT = PREC + `
uniform sampler2D u_tex; uniform float u_thresh; uniform float u_exposure;
varying vec2 v_uv;
void main(){
  vec3 c = texture2D(u_tex, v_uv).rgb * u_exposure;
  float l = max(max(c.r,c.g),c.b);
  float k = smoothstep(u_thresh, u_thresh + 0.3, l);
  gl_FragColor = vec4(c*k, 1.0);
}`;

  const FS_BLUR = PREC + `
uniform sampler2D u_tex; uniform vec2 u_dir;
varying vec2 v_uv;
void main(){
  vec3 s = texture2D(u_tex, v_uv).rgb * 0.2270270270;
  s += texture2D(u_tex, v_uv + u_dir*1.3846153846).rgb * 0.3162162162;
  s += texture2D(u_tex, v_uv - u_dir*1.3846153846).rgb * 0.3162162162;
  s += texture2D(u_tex, v_uv + u_dir*3.2307692308).rgb * 0.0702702703;
  s += texture2D(u_tex, v_uv - u_dir*3.2307692308).rgb * 0.0702702703;
  gl_FragColor = vec4(s, 1.0);
}`;

  const FS_FINAL = PREC + `
uniform sampler2D u_tex; uniform sampler2D u_bloom; uniform sampler2D u_bloom2;
uniform vec2 u_res;
uniform float u_time, u_grain, u_vign, u_bloomAmt, u_sat, u_contrast, u_ca, u_flicker, u_fade, u_flash, u_ink, u_scratch, u_exposure;
uniform vec3 u_lift, u_gamma, u_gain, u_stint, u_htint;
uniform vec2 u_weave;
varying vec2 v_uv;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float luma(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
void main(){
  vec2 uv = v_uv + u_weave;
  vec2 d = uv - 0.5;
  float r2 = dot(d,d);
  vec2 off = d * r2 * u_ca;
  vec3 col;
  col.r = texture2D(u_tex, uv + off).r;
  col.g = texture2D(u_tex, uv).g;
  col.b = texture2D(u_tex, uv - off).b;
  col *= u_exposure;
  if (u_ink > 0.0) {
    vec2 px = 1.0/u_res;
    float l1 = luma(texture2D(u_tex, uv+vec2(px.x,0.0)).rgb);
    float l2 = luma(texture2D(u_tex, uv-vec2(px.x,0.0)).rgb);
    float l3 = luma(texture2D(u_tex, uv+vec2(0.0,px.y)).rgb);
    float l4 = luma(texture2D(u_tex, uv-vec2(0.0,px.y)).rgb);
    float e = abs(l1-l2)+abs(l3-l4);
    col *= 1.0 - clamp((e-0.05)*u_ink*4.0, 0.0, 0.5);
  }
  vec3 bl = texture2D(u_bloom, uv).rgb*0.65 + texture2D(u_bloom2, uv).rgb*0.55;
  col += bl * u_bloomAmt;
  // grade
  col = max(col*u_gain + u_lift*(1.0-col), 0.0);
  col = pow(col, 1.0/u_gamma);
  col = (col-0.5)*u_contrast+0.5;
  float l = luma(col);
  col = mix(vec3(l), col, u_sat);
  col += u_stint*(1.0-smoothstep(0.0,0.55,l)) + u_htint*smoothstep(0.45,1.0,l);
  // vignette
  float vv = length(d*vec2(1.0,0.78))*1.32;
  float vig = 1.0 - smoothstep(0.38, 1.05, vv);
  col *= mix(1.0, vig, u_vign);
  // film grain at 24 fps cadence, two octaves
  float fr = floor(u_time*24.0);
  vec2 p = floor(uv*u_res);
  float g = hash12(p + fr*vec2(37.13, 17.71)) - 0.5;
  g = g*0.65 + (hash12(floor(p*0.5) + fr*vec2(11.3, 5.7)) - 0.5)*0.55;
  col += g * u_grain * (0.45 + 0.55*(1.0 - abs(l-0.4)*1.5));
  // scratches and dust
  if (u_scratch > 0.0) {
    float sx = hash12(vec2(fr*0.37, 3.1));
    float on = step(0.88, hash12(vec2(fr*0.11, 7.7)));
    float line = exp(-abs(uv.x - sx)*u_res.x*0.9) * on;
    col += vec3(line*0.08*u_scratch);
    float asp = u_res.x/u_res.y;
    for (int k=0;k<3;k++){
      float fk = float(k);
      vec2 dp = vec2(hash12(vec2(fr, fk*5.3)), hash12(vec2(fk*2.1+1.0, fr)));
      float dd = length((uv-dp)*vec2(asp,1.0));
      float sz = 0.0012 + 0.0025*hash12(vec2(fr, fk+3.0));
      float speck = smoothstep(sz, sz*0.3, dd) * step(0.6, hash12(vec2(fr*1.3, fk)));
      col = mix(col, vec3(hash12(vec2(fk,fr))>0.5?0.8:0.02), speck*0.55*u_scratch);
    }
  }
  col *= u_flicker;
  col = mix(col, vec3(1.0,0.97,0.9), clamp(u_flash,0.0,1.0));
  col *= (1.0-u_fade);
  gl_FragColor = vec4(clamp(col,0.0,1.0), 1.0);
}`;

  const DEFAULT_GRADE = {
    grain: 0.07,
    vign: 0.85,
    bloom: 0.9,
    thresh: 0.5,
    sat: 0.8,
    contrast: 1.12,
    ca: 0.01,
    ink: 0.3,
    scratch: 0.6,
    exposure: 1.0,
    lift: [0.012, 0.014, 0.022],
    gamma: [1.0, 1.0, 1.02],
    gain: [1.0, 0.98, 0.95],
    stint: [0.0, 0.004, 0.018],
    htint: [0.02, 0.01, -0.01],
  };
  NF.DEFAULT_GRADE = DEFAULT_GRADE;

  class Post {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = null;
      try {
        this.gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true, alpha: false });
      } catch (e) {
        this.gl = null;
      }
      if (this.gl) {
        try {
          this._init();
        } catch (e) {
          console.warn('WebGL post disabled:', e);
          this.gl = null;
        }
      }
      if (!this.gl) this.c2 = canvas.getContext('2d');
    }
    _prog(fs) {
      const gl = this.gl;
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'a_pos');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        u[info.name] = gl.getUniformLocation(p, info.name);
      }
      return { p, u };
    }
    _tex(w, h) {
      const gl = this.gl;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      return t;
    }
    _fbo(w, h) {
      const gl = this.gl;
      const tex = this._tex(w, h);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { fb, tex, w, h };
    }
    _init() {
      const gl = this.gl;
      this.pBright = this._prog(FS_BRIGHT);
      this.pBlur = this._prog(FS_BLUR);
      this.pFinal = this._prog(FS_FINAL);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.sceneTex = this._tex(0, 0);
      this.fw = 0;
    }
    _ensure(w, h) {
      if (this.fw === w && this.fh === h) return;
      this.fw = w;
      this.fh = h;
      const w4 = Math.max(8, Math.round(w / 4)), h4 = Math.max(8, Math.round(h / 4));
      const w8 = Math.max(4, Math.round(w / 10)), h8 = Math.max(4, Math.round(h / 10));
      this.A = this._fbo(w4, h4);
      this.B = this._fbo(w4, h4);
      this.C = this._fbo(w8, h8);
      this.D = this._fbo(w8, h8);
    }
    get webgl() {
      return !!this.gl;
    }
    _pass(prog, target, setup) {
      const gl = this.gl;
      gl.useProgram(prog.p);
      if (target) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
        gl.viewport(0, 0, target.w, target.h);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      }
      setup(prog.u);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    _bind(unit, tex, loc) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(loc, unit);
    }
    render(src, g, fx) {
      g = Object.assign({}, DEFAULT_GRADE, g || {});
      const cv = this.canvas;
      if (cv.width !== src.width || cv.height !== src.height) {
        cv.width = src.width;
        cv.height = src.height;
      }
      if (!this.gl) return this._render2d(src, g, fx);
      const gl = this.gl;
      this._ensure(cv.width, cv.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      // bright pass → A
      this._pass(this.pBright, this.A, (u) => {
        this._bind(0, this.sceneTex, u.u_tex);
        gl.uniform1f(u.u_thresh, g.thresh);
        gl.uniform1f(u.u_exposure, g.exposure);
      });
      // blur A → B → A
      const blur = (from, to, dx, dy) =>
        this._pass(this.pBlur, to, (u) => {
          this._bind(0, from.tex, u.u_tex);
          gl.uniform2f(u.u_dir, dx / from.w, dy / from.h);
        });
      blur(this.A, this.B, 1, 0);
      blur(this.B, this.A, 0, 1);
      // wider bloom at lower res: A → C, blur C ↔ D
      this._pass(this.pBlur, this.C, (u) => {
        this._bind(0, this.A.tex, u.u_tex);
        gl.uniform2f(u.u_dir, 1 / this.A.w, 0);
      });
      blur(this.C, this.D, 0, 1.5);
      blur(this.D, this.C, 1.5, 0);
      blur(this.C, this.D, 0, 1.5);
      // final composite
      this._pass(this.pFinal, null, (u) => {
        this._bind(0, this.sceneTex, u.u_tex);
        this._bind(1, this.A.tex, u.u_bloom);
        this._bind(2, this.D.tex, u.u_bloom2);
        gl.uniform2f(u.u_res, cv.width, cv.height);
        gl.uniform1f(u.u_time, fx.time || 0);
        gl.uniform1f(u.u_grain, fx.reduced ? g.grain * 0.5 : g.grain);
        gl.uniform1f(u.u_vign, g.vign);
        gl.uniform1f(u.u_bloomAmt, g.bloom);
        gl.uniform1f(u.u_sat, g.sat);
        gl.uniform1f(u.u_contrast, g.contrast);
        gl.uniform1f(u.u_ca, g.ca);
        gl.uniform1f(u.u_flicker, fx.flicker == null ? 1 : fx.flicker);
        gl.uniform1f(u.u_fade, fx.fade || 0);
        gl.uniform1f(u.u_flash, fx.flash || 0);
        gl.uniform1f(u.u_ink, g.ink);
        gl.uniform1f(u.u_scratch, fx.reduced ? 0 : g.scratch);
        gl.uniform1f(u.u_exposure, g.exposure);
        gl.uniform3fv(u.u_lift, g.lift);
        gl.uniform3fv(u.u_gamma, g.gamma);
        gl.uniform3fv(u.u_gain, g.gain);
        gl.uniform3fv(u.u_stint, g.stint);
        gl.uniform3fv(u.u_htint, g.htint);
        const wv = fx.weave || [0, 0];
        gl.uniform2f(u.u_weave, wv[0], wv[1]);
      });
    }
    _render2d(src, g, fx) {
      const cv = this.canvas;
      const c = this.c2;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'copy';
      c.drawImage(src, 0, 0);
      c.globalCompositeOperation = 'source-over';
      const w = cv.width, h = cv.height;
      const vg = c.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.62);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(0,0,0,${0.75 * g.vign})`);
      c.fillStyle = vg;
      c.fillRect(0, 0, w, h);
      const gr = NF.tex('grit');
      c.globalAlpha = 0.45;
      c.globalCompositeOperation = 'overlay';
      const fr = Math.floor((fx.time || 0) * 24);
      const ox = Math.floor(NF.hash(fr) * 256), oy = Math.floor(NF.hash(fr + 99) * 256);
      c.fillStyle = c.createPattern(gr, 'repeat');
      c.translate(-ox, -oy);
      c.fillRect(ox, oy, w, h);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      if (fx.flash) {
        c.fillStyle = `rgba(255,248,230,${NF.clamp(fx.flash)})`;
        c.fillRect(0, 0, w, h);
      }
      const dark = 1 - (fx.flicker == null ? 1 : fx.flicker) + (fx.fade || 0);
      if (dark > 0) {
        c.fillStyle = `rgba(0,0,0,${NF.clamp(dark)})`;
        c.fillRect(0, 0, w, h);
      }
    }
  }
  NF.Post = Post;
})();
