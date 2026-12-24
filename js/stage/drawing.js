// Draws a frame with WebGL: the shadow, the guitar, the shoes, the hand, the pick and the strings.
// These are methods of the Stage: see the end of stage.js.

import { fretAt } from '../core/instruments.js';
import { getHand } from './hand.js';
import { PI, clamp, ease, mix, multiply, rgb, smooth, unit } from './math.js';
import { SHOE, TOP } from './places.js';

const NIGHT = { body: rgb('#101a33'), line: [1, 1, 1], ink: rgb('#050912'), floor: rgb('#0a1124') };

const PLAIN = { body: rgb('#121212'), floor: rgb('#0a0a0a'), inlay: rgb('#c9c9c9') }; // the same in black and white

const LIGHT = unit([-0.6, -0.34, 0.72]);

const SUN = [-LIGHT[0] / LIGHT[2], -LIGHT[1] / LIGHT[2]];

// where shadows are worked out: a square on the guitar's top
export const WINDOW = { x: -11, y: -21, w: 40, h: 40, px: 256 };

export const drawing = {
  /* ---------- drawing ---------- */

  // Colours for this moment, on the way from one theme to the next or into the dark.
  paint() {
    const c = this.col;
    const n = this.night;
    const out = {};
    const m = (a, b, t) => a.map((v, j) => mix(v, b[j], t));
    const dark = m(NIGHT.body, PLAIN.body, this.grey);
    out.body = m(c.body, dark, n);
    out.line = m(c.line, NIGHT.line, n);
    out.ink = c.ink;
    out.inlay = m(c.inlay, m(c.inlay, PLAIN.inlay, this.grey), n);
    out.sign = out.line[0] > 0.5 ? out.line : m(out.inlay, [1, 1, 1], this.grey); // whatever is written on something dark
    out.hole = c.hole.map((v) => v * mix(1, 0.42, n));
    out.floor = m(m(c.body, c.hole, c.line[0] > 0.5 ? 0.17 : 0.2), m(NIGHT.floor, PLAIN.floor, this.grey), n);
    return out;
  },

  flat(p, rect) {
    // four corners, for every program that draws a rectangle
    const gl = this.gl;
    const a = p.a('aP');
    if (rect) {
      gl.uniform4fv(p.u.uRect, rect);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(a);
  },

  tex(slot, t, at) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(at, slot);
  },

  // The soft shadow: the hand and the pick seen from the light, in a small picture, blurred.
  shadow(pose) {
    const gl = this.gl;
    const W = WINDOW;
    const m = new Float32Array(16);
    const sx = 2 / W.w;
    const sy = 2 / W.h;
    // where a point's shadow lands on the guitar's top
    m[0] = sx;
    m[5] = sy;
    m[8] = (-LIGHT[0] / LIGHT[2]) * sx;
    m[9] = (-LIGHT[1] / LIGHT[2]) * sy;
    m[10] = 0.01;
    m[15] = 1;
    m[12] = (-W.x + (LIGHT[0] / LIGHT[2]) * TOP) * sx - 1;
    m[13] = (-W.y + (LIGHT[1] / LIGHT[2]) * TOP) * sy - 1;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.viewport(0, 0, W.px, W.px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.soft[0].f);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.meshHand(this.pHandShade, pose, m);
    if (pose.pick && !pose.pick.under && this.mode !== 'gone') {
      gl.useProgram(this.pPickShade.p);
      this.meshPick(this.pPickShade, pose.pick, m);
    }
    gl.useProgram(this.pBlur.p);
    [
      [1, 0],
      [0, 1],
    ].forEach(function (d, i) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.soft[1 - i].f);
      this.tex(0, this.soft[i].t, this.pBlur.u.uPic);
      gl.uniform2f(this.pBlur.u.uGo, (d[0] * 1.15) / W.px, (d[1] * 1.15) / W.px);
      this.flat(this.pBlur);
    }, this);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },

  shadeOn(p, strength) {
    const gl = this.gl;
    const W = WINDOW;
    this.tex(0, this.soft[0].t, p.u.uShade);
    gl.uniform4f(p.u.uShadeAt, W.x, W.y, 1 / W.w, 1 / W.h);
    gl.uniform1f(p.u.uShadeOn, strength);
    gl.uniform2f(p.u.uSun, SUN[0], SUN[1]);
  },

  draw() {
    if (!this.now) {
      this.advance(0, this.e);
    }
    if (!this.gl) {
      return this.draw2d();
    }
    if (this.lost) {
      return;
    }
    const gl = this.gl;
    const c = this.paint();

    const cam = this.cam;
    const pose = this.now;
    const S_ = cam.S;
    const strength = mix(1, 0.62, clamp(this.lift, 0, 1));
    this.shadow(pose);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);

    const p = this.pBody;
    gl.useProgram(p.p);
    this.shadeOn(p, strength);
    const v3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    gl.uniform4f(p.u.uView, this.W / 2, this.H / 2, this.ox, this.oy);
    gl.uniform1f(p.u.uPx, 1 / this.dpr);
    gl.uniform3fv(p.u.uEye, cam.eye);
    gl.uniform3fv(p.u.uRay, v3(cam.e, -cam.D));
    gl.uniform3fv(p.u.uRayX, v3(cam.r, cam.flip / S_));
    gl.uniform3fv(p.u.uRayY, v3(cam.u, 1 / S_));
    const wood = this.wood;
    this.shape(p);
    gl.uniform1f(p.u.uR, wood.hole);
    gl.uniform3fv(p.u.uHoleCol, c.hole);
    gl.uniform3fv(p.u.uTop, c.body);
    gl.uniform3fv(p.u.uLine, c.line);
    gl.uniform3fv(p.u.uInlay, c.inlay);
    gl.uniform3fv(p.u.uInk, v3(c.ink, 0.55));
    gl.uniform3fv(p.u.uFloor, c.floor);
    const rs = [];
    const vs = [];
    for (let i = 0; i < 6; i++) {
      const q = this.str[i];
      rs.push(q ? q.s.r : 0);
      if (q) {
        vs.push(q.d, q.a, q.x, q.s.y);
      } else {
        vs.push(0, 0, 0, 99);
      }
    }
    gl.uniform1fv(p.u.uRad, rs);
    gl.uniform4fv(p.u.uVib, vs);
    gl.uniform2f(p.u.uEnds, wood.nut, wood.end);
    gl.uniform4f(p.u.uNeck, wood.neck, wood.end, wood.end - wood.nut, this.capoAt());
    gl.uniform4fv(p.u.uBridge, wood.bridge);
    gl.uniform4fv(
      p.u.uDots,
      wood.dots.map((f) => (fretAt(wood, f) + fretAt(wood, f - 1)) / 2),
    );
    const swing = this.mode === 'swing' && !(this.lead && this.e < -0.5);
    const pos = swing ? this.stepOf(Math.round(this.e)) : -9;
    const v = ease(this.view);
    const roll = PI * v;
    gl.uniform4fv(p.u.uPart, this.parts);
    gl.uniform1f(p.u.uNow, pos);
    gl.uniform1f(p.u.uPulse, swing ? 1 - smooth(0.2, 0.5, Math.abs(this.e - Math.round(this.e))) * 0.5 : 0);
    gl.uniform1f(p.u.uRing, +this.ring);
    gl.uniform2f(p.u.uTurn, Math.cos(roll), Math.sin(roll));
    gl.uniform1f(p.u.uGround, this.ground);
    gl.uniform1f(p.u.uGrey, this.grey);
    // the number stands beside the hand, never under it, and tall enough to look upright from this angle
    const tall = Math.max(0.5, cam.e[2]);
    gl.uniform4f(p.u.uNumAt, mix(-0.46, 0.4, v), 0.02, 0.52, this.numA || 0);
    gl.uniform1f(p.u.uPer, tall);
    gl.uniform3fv(p.u.uNumCol, c.sign);
    this.tex(2, this.num, p.u.uNum);
    this.flat(p);
    this.drawFoot(c);

    const pick = pose.pick;
    if (this.mode === 'drop' || this.mode === 'out') {
      if (pick.under) {
        this.drawPick(pick, pick.alpha);
        this.drawStrings(pose, c, strength, false);
        this.drawHand(pose);
      } else {
        this.drawStrings(pose, c, strength, false);
        this.drawHand(pose);
        this.drawPick(pick, pick.alpha);
      }
    } else if (this.mode === 'gone') {
      this.drawStrings(pose, c, strength, false);
      this.drawHand(pose);
    } else {
      this.drawHand(pose);
      if (pick) {
        this.drawPick(pick, 1);
      }
      this.drawStrings(pose, c, strength, true);
    }
  },

  // roof is how far down the top of the page reaches. Where the floor is short the shoes stand further under the guitar, and where there is hardly any there are none.
  // From the front there is always room for them: see placeInFront.
  floorSeen() {
    return this.ground * this.feet;
  },

  stand(f) {
    const f0 = this.floor[0];
    const x = f0.x - 1.2;
    const y = f0.y + SHOE[1];
    const a = this.onScreen([x, y, TOP]).y;
    const b = this.onScreen([x, y - 3, TOP]).y;
    const lack = this.view > 0.5 ? this.at1.under : clamp(((this.roof || 0) + 7 - a) / Math.max(1, (b - a) / 3), 0, 9);
    const room = lack < 6.6 ? 1 : 0;
    if (f === undefined) {
      this.feet = room;
      this.under = Math.min(6.6, lack);
    } else {
      this.feet += (room - this.feet) * f;
      this.under += (Math.min(6.6, lack) - this.under) * f;
    }
  },

  drawFoot(c) {
    if (!this.foot || this.ground < 0.01) {
      return;
    }
    const gl = this.gl;
    const p = this.pFoot;
    const on = this.floorSeen();
    if (on < 0.01) {
      return;
    }
    gl.useProgram(p.p);
    this.shape(p);
    this.tex(1, this.foot, p.u.uPic);
    gl.uniformMatrix4fv(p.u.uCam, false, this.cam.m);
    gl.uniform1f(p.u.uPx, 1 / (this.cam.S * this.dpr));
    gl.uniform1f(p.u.uGrey, this.grey);
    this.shoes().forEach((f) => {
      const lift = f.side > 0 ? this.tap : 0;
      [
        [
          1,
          f.x + 0.45 + lift * 0.8,
          f.y + 0.1,
          [c.ink[0] * 0.4, c.ink[1] * 0.4, c.ink[2] * 0.4, (0.46 - lift * 0.16) * on],
          1,
        ],
        [0, f.x, f.y, [0.02, 0.04, 0.1, 0.55 * this.night], 1 + lift * 0.05],
      ].forEach((o) => {
        gl.uniform1f(p.u.uKind, o[0]);
        gl.uniform1f(p.u.uOn, on);
        gl.uniform4f(p.u.uAt, o[1], o[2], TOP, f.turn);
        gl.uniform4f(p.u.uSize, SHOE[0] * f.side, SHOE[1], o[4], 0);
        gl.uniform4fv(p.u.uTint, o[3]);
        this.flat(p);
      });
    });
  },

  // Where the shoes are at this moment.
  shoes() {
    const v = ease(this.view);
    return this.floor.map((f) => ({ x: f.x - this.at1.aside * v, y: f.y - this.under, turn: f.turn, side: f.side }));
  },

  // The edge of the body, for every program that needs it. From the front the curve is a little flatter, so that the floor and the feet fit under it.
  rim() {
    const a = this.wood.rim;
    const b = this.wood.ahead;
    const v = ease(this.view);
    return a.map((k, i) => mix(k, b[i], v));
  },

  shape(p) {
    const r = this.rim();
    const gl = this.gl;
    gl.uniform4f(p.u.uRim, r[0], r[1], r[2], r[3]);
    gl.uniform3f(p.u.uRim2, r[4], r[5], r[6]);
  },

  // Where the capo sits: right behind its fret. Far away if there is none.
  capoAt() {
    return this.capo ? fretAt(this.wood, this.capo) - 0.55 : 99;
  },

  drawStrings(pose, c, strength, depth) {
    const gl = this.gl;
    const p = this.pStr;

    const cam = this.cam;
    const px = 1 / (cam.S * this.dpr);
    const up = cam.u;
    const ENDS = [this.wood.nut, this.wood.end];
    if (depth) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.depthFunc(gl.LEQUAL);
    } else {
      gl.disable(gl.DEPTH_TEST);
    }
    gl.useProgram(p.p);
    this.shadeOn(p, strength);
    gl.uniformMatrix4fv(p.u.uCam, false, cam.m);
    // the ends of what can be seen
    const l = this.over(-(this.cx + 8), 0).x;
    const r = this.over(this.W - this.cx + 8, 0).x;
    const lo = Math.max(ENDS[0] - 15, Math.min(l, r) * 1.6);
    const hi = Math.min(ENDS[1] + 0.4, Math.max(l, r) * 1.6);
    gl.uniform2fv(p.u.uEnds, [ENDS[0], ENDS[1]]);
    gl.uniform1f(p.u.uPx, px);
    gl.uniform1f(p.u.uCapo, this.capoAt());
    gl.uniform1f(p.u.uGrey, this.grey);
    gl.uniform3f(p.u.uGlow, 1, 0.95, 0.8);
    gl.uniform3fv(p.u.uUp, up);
    gl.uniform3fv(p.u.uLine, c.sign);
    for (let i = 0; i < this.str.length; i++) {
      const q = this.str[i];
      const rad = Math.max(px * 0.8, q.s.r);
      const pad = rad + q.a + Math.abs(q.d) + px * 3 + (q.mark > 0.02 ? 0.5 : 0);
      gl.uniform1f(p.u.uY, q.s.y);
      gl.uniform1f(p.u.uThick, rad);
      gl.uniform4f(p.u.uV, q.d, q.a, q.x, 0);
      gl.uniform1f(p.u.uKind, q.s.kind);
      gl.uniform1f(p.u.uFlash, q.flash);
      gl.uniform3f(p.u.uMark, this.markX, 1 + 0.35 * smooth(0.55, 1, q.mark), smooth(0.02, 0.3, q.mark));
      this.flat(p, [lo, -pad, hi, pad]);
    }
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
  },

  meshPick(p, k, cam) {
    const gl = this.gl;

    gl.uniformMatrix4fv(p.u.uCam, false, cam);
    gl.uniformMatrix3fv(p.u.uRot, false, k.m);
    gl.uniform3fv(p.u.uTip, k.tip);
    gl.uniform1f(p.u.uLen, k.L);
    gl.uniform1f(p.u.uBend, k.bend || 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
    const on = [
      ['aPos', 3, 0],
      ['aNor', 3, 12],
      ['aIn', 1, 24],
    ].filter((d) => {
      const a = p.a(d[0]);
      if (a < 0) {
        return false;
      }
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, d[1], gl.FLOAT, false, 28, d[2]);
      return true;
    });
    gl.drawElements(gl.TRIANGLES, this.corners, gl.UNSIGNED_SHORT, 0);
    on.forEach((d) => {
      gl.disableVertexAttribArray(p.a(d[0]));
    });
  },

  drawPick(k, alpha, cam) {
    const gl = this.gl;
    const p = this.pPick;
    const t = this.pick;
    const c = this.paint();
    cam = cam || this.cam;
    gl.useProgram(p.p);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(cam.flip > 0 ? gl.CW : gl.CCW);
    gl.uniformMatrix3fv(p.u.uSee, false, cam.see);
    gl.uniformMatrix3fv(p.u.uSeeRot, false, multiply(cam.see, k.m));
    gl.uniform1i(p.u.uMat, t.mat);
    gl.uniform1f(p.u.uAlpha, alpha);
    gl.uniform1f(p.u.uFlip, cam.flip);
    gl.uniform1f(p.u.uGrey, this.grey);
    gl.uniform3fv(p.u.uBody, c.body);
    gl.uniform1f(p.u.uDark, k.dark);
    gl.uniform3fv(p.u.uA, rgb(t.a));
    gl.uniform3fv(p.u.uB, rgb(t.b));
    gl.uniform3fv(p.u.uC, rgb(t.c));
    gl.uniform3fv(p.u.uFoil, rgb(t.foil));
    gl.uniform1f(p.u.uMarkOn, k.alone === false ? 0 : this.markOn || 0);
    gl.uniform1f(p.u.uNight, this.night);
    this.tex(1, this.mark, p.u.uMark);
    this.meshPick(p, k, cam.m);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
  },

  meshHand(p, pose, cam) {
    const gl = this.gl;

    const s = pose.shapes;
    const one = (i) => s[i] || s[0];
    const points = (i) => {
      const n = one(i)[0];
      return this.hb[n] || (this.hb[n] = this.buffer(gl.ARRAY_BUFFER, getHand().shape(n)));
    };
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u.uCam, false, cam);
    gl.uniform3f(p.u.uMix, s[0][1], s[1] ? s[1][1] : 0, s[2] ? s[2][1] : 0);
    gl.uniformMatrix3fv(p.u.uRot, false, pose.R);
    gl.uniform3fv(p.u.uAt, pose.at);
    gl.uniformMatrix3fv(p.u.uArm, false, pose.arm);
    const on = [
      ['aP0', 3, 0, points(0), 28],
      ['aN0', 4, 12, points(0), 28],
      ['aP1', 3, 0, points(1), 28],
      ['aN1', 4, 12, points(1), 28],
      ['aP2', 3, 0, points(2), 28],
      ['aN2', 4, 12, points(2), 28],
      ['aC', 4, 0, this.hc, 16],
    ].filter((d) => {
      const a = p.a(d[0]);
      if (a < 0) {
        return false;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, d[3]);
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, d[1], gl.FLOAT, false, d[4], d[2]);
      return true;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.hi);
    gl.drawElements(gl.TRIANGLES, this.handCorners, gl.UNSIGNED_SHORT, 0);
    on.forEach((d) => {
      gl.disableVertexAttribArray(p.a(d[0]));
    });
  },

  drawHand(pose) {
    const gl = this.gl;
    const p = this.pHand;
    const c = this.paint();
    const cam = this.cam;
    gl.useProgram(p.p);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(cam.flip > 0 ? gl.CCW : gl.CW);
    this.tex(1, this.skin, p.u.uSkin);
    gl.uniform3fv(p.u.uTone, this.tone);
    gl.uniform3fv(p.u.uEye, cam.eye);
    gl.uniform3fv(p.u.uLight, LIGHT);
    gl.uniform3fv(p.u.uBody, c.body);
    gl.uniform1f(p.u.uNight, this.night);
    gl.uniform1f(p.u.uGrey, this.grey);
    const cl = c.hole;
    const dark = this.col.line[0] < 0.5;
    gl.uniform3fv(
      p.u.uCloth,
      cl.map((v) => mix(v, 1, dark ? 0.3 : 0.16)),
    );
    gl.uniform3fv(
      p.u.uCuff,
      cl.map((v) => mix(v, 1, dark ? 0.55 : 0.42)),
    );
    this.meshHand(p, pose, cam.m);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
  },
};
