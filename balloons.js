// Пять воздушных шариков: летают, лопаются от клика и перетаскиваются мышкой.
(function () {
  var layer = document.querySelector('.balloons');
  if (!layer) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { layer.remove(); return; }

  var hero = document.getElementById('top');
  var balls = Array.prototype.slice.call(layer.querySelectorAll('.balloon'));
  var W = window.innerWidth, H = window.innerHeight;
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var PAD = 10;
  var avoid = ['.hero__copy', '.hero__facts', '.hero__bar', '.bar'];
  var rectsAt = 0, rectsList = [];
  var drag = null;

  function getRects() {
    var now = performance.now();
    if (now - rectsAt < 160) return rectsList;
    var out = [];
    avoid.forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (r.bottom < -30 || r.top > H + 30 || r.right < -30 || r.left > W + 30) return;
      out.push({ l: r.left - 18, r: r.right + 18, t: r.top - 18, b: r.bottom + 18 });
    });
    document.querySelectorAll('a, button, summary').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6) return;
      if (r.bottom < -20 || r.top > H + 20 || r.right < -20 || r.left > W + 20) return;
      out.push({ l: r.left - 12, r: r.right + 12, t: r.top - 12, b: r.bottom + 12 });
    });
    rectsAt = now;
    rectsList = out;
    return out;
  }

  function blocked(x, y, b, rects) {
    for (var i = 0; i < rects.length; i++) {
      var r = rects[i];
      if (x < r.r && x + b.w > r.l && y < r.b && y + b.h > r.t) return true;
    }
    return false;
  }

  function clampX(b, x) { return Math.max(PAD, Math.min(W - b.w - PAD, x)); }
  function clampY(b, y) { return Math.max(0, Math.min(H - b.h, y)); }
  function transform(b) {
    return 'translate3d(' + b.x + 'px,' + b.y + 'px,0) rotate(' + b.rot + 'deg) scale(' + b.scale + ')';
  }

  function target(b, rects) {
    var bandW = W / balls.length;
    var x0 = b.band * bandW + PAD, x1 = (b.band + 1) * bandW - b.w - PAD;
    if (x1 < x0) { x0 = PAD; x1 = Math.max(PAD, W - b.w - PAD); }
    for (var i = 0; i < 40; i++) {
      var x = rnd(x0, x1), y = rnd(0, Math.max(1, H - b.h));
      if (!blocked(x, y, b, rects)) { b.tx = x; b.ty = y; b.speed = rnd(.14, .32); return; }
    }
    b.tx = rnd(x0, x1); b.ty = rnd(0, Math.max(1, H - b.h)); b.speed = rnd(.14, .32);
  }

  var items = balls.map(function (el, i) {
    return {
      el: el, w: el.offsetWidth || 44, h: el.offsetHeight || 56, band: i,
      x: 0, y: 0, tx: 0, ty: 0, speed: rnd(.16, .3), phase: rnd(0, Math.PI * 2),
      rot: rnd(-10, 10), spin: rnd(-.02, .02),
      scale: 0, mode: 'spawn', modeT: 0, dragging: false, holdUntil: 0
    };
  });

  var startRects = getRects();
  items.forEach(function (b) {
    b.x = W * ((b.band + .5) / balls.length) + rnd(-W * .08, W * .08);
    b.y = rnd(H * .08, H * .72);
    target(b, startRects);
    b.x = clampX(b, b.tx); b.y = clampY(b, b.ty);
    b.scale = 0; b.mode = 'spawn'; b.modeT = 0;
    b.el.style.transform = transform(b);
  });

  function pop(b) {
    if (b.mode !== 'free') return;
    burst(b);
    b.mode = 'pop'; b.modeT = 0;
  }

  function burst(b) {
    var ring = document.createElement('span');
    ring.className = 'balloon-burst';
    ring.style.left = (b.x + b.w / 2) + 'px';
    ring.style.top = (b.y + b.h / 2) + 'px';
    ring.style.setProperty('--s', b.w + 'px');
    ring.style.setProperty('--bc', b.el.style.getPropertyValue('--bc') || '#1f3fbf');
    layer.appendChild(ring);
    setTimeout(function () { ring.remove(); }, 500);
  }

  function respawn(b) {
    var oldX = b.x, oldY = b.y, rects = getRects();
    for (var i = 0; i < 24; i++) {
      target(b, rects);
      if (Math.hypot(b.tx - oldX, b.ty - oldY) > Math.min(W, H) * .28) break;
    }
    b.x = clampX(b, b.tx); b.y = clampY(b, b.ty);
    b.mode = 'spawn'; b.modeT = 0; b.scale = 0;
    b.rot = rnd(-10, 10); b.spin = rnd(-.02, .02);
  }

  function onDown(b, e) {
    if (b.mode !== 'free' || drag) return;
    e.preventDefault();
    b.dragging = true;
    b.holdUntil = 0;
    drag = { b: b, id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: b.x, oy: b.y, moved: false };
    b.el.setPointerCapture(e.pointerId);
    b.el.classList.add('is-drag');
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var b = drag.b, dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) drag.moved = true;
    b.x = clampX(b, drag.ox + dx);
    b.y = clampY(b, drag.oy + dy);
    b.el.style.transform = transform(b);
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var b = drag.b, moved = drag.moved;
    b.dragging = false;
    b.el.classList.remove('is-drag');
    drag = null;
    if (e.type === 'pointercancel') { target(b, getRects()); return; }
    if (moved) {
      b.tx = b.x; b.ty = b.y;
      b.holdUntil = performance.now() + 2500;
    } else { pop(b); }
  }

  items.forEach(function (b) {
    b.el.addEventListener('pointerdown', function (e) { onDown(b, e); });
    b.el.addEventListener('pointermove', onMove);
    b.el.addEventListener('pointerup', onUp);
    b.el.addEventListener('pointercancel', onUp);
  });
  window.addEventListener('pointermove', onMove, { passive: false });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(2, (now - last) / 16.67); last = now;
    var rects = getRects();

    var vis = 1;
    if (hero) {
      var hr = hero.getBoundingClientRect();
      var clipTop = Math.max(0, Math.round(hr.top));
      var clipBottom = Math.max(0, Math.round(H - hr.bottom));
      layer.style.clipPath = 'inset(' + clipTop + 'px 0 ' + clipBottom + 'px 0)';
      layer.style.setProperty('-webkit-clip-path', 'inset(' + clipTop + 'px 0 ' + clipBottom + 'px 0)');
      vis = (hr.bottom > 0 && hr.top < H) ? 1 : 0;
      layer.style.visibility = vis ? 'visible' : 'hidden';
    }

    items.forEach(function (b) {
      if (b.dragging) return;

      if (b.mode === 'pop') {
        b.modeT += dt * 16.67;
        var t = b.modeT;
        if (t < 90) b.scale = 1 + .28 * (t / 90);
        else b.scale = 1.28 * Math.max(0, 1 - (t - 90) / 220);
        b.el.style.transform = transform(b);
        if (t >= 320) respawn(b);
        return;
      }

      if (b.mode === 'spawn') {
        b.modeT += dt * 16.67;
        var p = Math.min(1, b.modeT / 240);
        b.scale = p < .7 ? (p / .7) * 1.08 : 1.08 - .08 * ((p - .7) / .3);
        if (p >= 1) { b.mode = 'free'; b.scale = 1; target(b, rects); }
        b.el.style.transform = transform(b);
        return;
      }

      if (now < b.holdUntil) { b.el.style.transform = transform(b); return; }

      var dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy);
      if (d < 8) target(b, rects);
      var nx = b.x, ny = b.y;
      if (d >= 8) { nx += dx / d * b.speed * dt; ny += dy / d * b.speed * dt; }
      nx += Math.sin(now * .0006 + b.phase) * .2 * dt;
      ny += Math.cos(now * .0005 + b.phase) * .16 * dt;
      if (blocked(nx, ny, b, rects) || blocked(b.x, b.y, b, rects)) {
        target(b, rects);
        if (blocked(b.x, b.y, b, rects)) { b.x = clampX(b, b.tx); b.y = clampY(b, b.ty); }
      } else { b.x = nx; b.y = ny; }
      b.rot += b.spin * dt;
      b.x = clampX(b, b.x);
      b.y = clampY(b, b.y);
      b.el.style.transform = transform(b);
    });

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.addEventListener('resize', function () {
    W = window.innerWidth; H = window.innerHeight;
    var rects = getRects();
    items.forEach(function (b) {
      b.x = clampX(b, b.x); b.y = clampY(b, b.y);
      target(b, rects);
    });
  }, { passive: true });
})();
