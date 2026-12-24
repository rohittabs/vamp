// A canvas shoe and the end of a trouser leg, from above, toe up, on a sheet of 200 by 480.
export function drawShoe(x, t) {
  const sole = '#fffaf0';
  const dark = t.hole;
  const tau = 7;
  const blend = (a, b, k) => {
    const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
    return `rgb(${[0, 1, 2].map((i) => Math.round(n(a, i) * (1 - k) + n(b, i) * k)).join(',')})`;
  };
  // a left shoe: round at the big toe, wide at the ball, narrow at the arch
  function shoe(d) {
    x.beginPath();
    x.moveTo(44 + d, 420);
    x.bezierCurveTo(42 + d, 330, 8 + d, 268, 9 + d, 168);
    x.bezierCurveTo(10 + d, 84, 50 + d * 0.7, 8 + d, 108, 8 + d);
    x.bezierCurveTo(162 - d * 0.7, 8 + d, 192 - d, 62, 191 - d, 132);
    x.bezierCurveTo(190 - d, 214, 158 - d, 262, 160 - d, 420);
    x.closePath();
  }
  x.lineCap = x.lineJoin = 'round';
  shoe(0);
  x.fillStyle = sole;
  x.fill();
  shoe(7);
  x.lineWidth = 4;
  x.strokeStyle = t.inlay;
  x.stroke();
  shoe(14);
  x.fillStyle = blend(dark, t.body, 0.1);
  x.fill();
  x.save();
  x.clip();
  x.fillStyle = 'rgba(0,0,0,.20)';
  x.beginPath();
  x.ellipse(20, 260, 34, 170, 0.06, 0, tau);
  x.fill();
  x.fillStyle = sole;
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(200, 0);
  x.lineTo(200, 74);
  x.quadraticCurveTo(104, 118, 0, 88);
  x.closePath();
  x.fill(); // the toe cap
  x.strokeStyle = 'rgba(0,0,0,.20)';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(200, 64);
  x.quadraticCurveTo(104, 107, 0, 78);
  x.stroke();
  x.restore();
  // the tongue, and the two sides with their eyelets
  x.fillStyle = blend(dark, t.body, 0.42);
  x.beginPath();
  x.moveTo(76, 146);
  x.quadraticCurveTo(103, 126, 130, 146);
  x.lineTo(136, 330);
  x.lineTo(70, 330);
  x.closePath();
  x.fill();
  const rows = [160, 194, 228, 262];
  const left = (i) => 64 + i * 0.8;
  const right = (i) => 142 - i * 0.8;
  rows.forEach((y, i) => {
    [left(i), right(i)].forEach((at) => {
      x.fillStyle = t.inlay;
      x.beginPath();
      x.arc(at, y, 7.5, 0, tau);
      x.fill();
    });
  });
  // the laces go from side to side and end in a bow
  function lace(draw) {
    [
      ['rgba(0,0,0,.26)', 13, 4],
      [sole, 10, 0],
    ].forEach((o) => {
      x.strokeStyle = o[0];
      x.lineWidth = o[1];
      x.save();
      x.translate(0, o[2]);
      x.beginPath();
      draw();
      x.stroke();
      x.restore();
    });
  }
  lace(() => {
    x.moveTo(left(0), rows[0]);
    x.lineTo(right(0), rows[0]);
  });
  [0, 1, 2].forEach((i) => {
    lace(() => {
      x.moveTo(left(i), rows[i]);
      x.lineTo(right(i + 1), rows[i + 1]);
    });
    lace(() => {
      x.moveTo(right(i), rows[i]);
      x.lineTo(left(i + 1), rows[i + 1]);
    });
  });
  lace(() => {
    x.moveTo(103, 282);
    x.bezierCurveTo(60, 226, 14, 262, 34, 290);
    x.bezierCurveTo(48, 306, 84, 296, 103, 282);
  });
  lace(() => {
    x.moveTo(103, 282);
    x.bezierCurveTo(146, 226, 192, 262, 172, 290);
    x.bezierCurveTo(158, 306, 122, 296, 103, 282);
  });
  lace(() => {
    x.moveTo(103, 282);
    x.quadraticCurveTo(84, 306, 58, 322);
  });
  lace(() => {
    x.moveTo(103, 282);
    x.quadraticCurveTo(122, 306, 148, 322);
  });
  x.fillStyle = sole;
  x.beginPath();
  x.ellipse(103, 283, 13, 10, 0, 0, tau);
  x.fill();
  // the trouser leg comes in from below, with a turn-up
  const cloth = blend(dark, t.body, 0.46);
  const fold = blend(dark, t.body, 0.66);
  x.fillStyle = cloth;
  x.fillRect(6, 372, 190, 108);
  x.fillStyle = 'rgba(0,0,0,.22)';
  x.beginPath();
  x.moveTo(8, 344);
  x.quadraticCurveTo(101, 318, 194, 344);
  x.lineTo(194, 380);
  x.lineTo(8, 380);
  x.closePath();
  x.fill();
  x.fillStyle = fold;
  x.beginPath();
  x.moveTo(4, 346);
  x.quadraticCurveTo(101, 324, 198, 346);
  x.lineTo(198, 404);
  x.quadraticCurveTo(101, 386, 4, 404);
  x.closePath();
  x.fill();
  x.strokeStyle = 'rgba(255,255,255,.75)';
  x.lineWidth = 3.5;
  x.setLineDash([12, 9]);
  x.beginPath();
  x.moveTo(8, 358);
  x.quadraticCurveTo(101, 337, 194, 358);
  x.stroke();
  x.setLineDash([]);
}
