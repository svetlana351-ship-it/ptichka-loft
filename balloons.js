// Пять воздушных шариков: плавно летают по всей странице, лопаются от клика и перетаскиваются.
(function () {
  var layer = document.querySelector('.balloons');
  if (!layer) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { layer.remove(); return; }

  var balls = Array.prototype.slice.call(layer.querySelectorAll('.balloon'));
  var W = window.innerWidth, H = window.innerHeight;
  var PAD = 10;
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var drag = null;

  function clampX(b, x) { return Math.max(PAD, Math.min(W - b.w - PAD, x)); }
  function clampY(b, y) { return Math.max(0, Math.min(H - b.h, y)); }
  function transform(b) {
    return 'translate3d(' + b.x + 'px,' + b.y + 'px,0) rotate(' + b.rot + 'deg) scale(' + b.scale + ')';
  }

  var items = balls.map(function (el, i) {
    return {
      el: el, w: el.offsetWidth || 44, h: el.offsetHeight || 56,
      x: rnd(0, Math.max(1, W - 60)), y: rnd(0, Math.max(1, H - 80)),
      vx: rnd(-0.34, 0.34) || 0.18, vy: rnd(-0.28, 0.28) || 0.14,
      phase: rnd(0, Math.PI * 2), rot: rnd(-10, 10), spin: rnd(-0.018, 0.018),
      scale: 0, mode: 'spawn', modeT: 0, dragging: false, holdUntil: 0
    };
  });
  items.forEach(function (b) {
    b.scale = 0;
    b.el.style.transform = transform(b);
  });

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

  function pop(b) {
    if (b.mode !== 'free') return;
    burst(b);
    b.mode = 'pop'; b.modeT = 0;
  }

  function respawn(b) {
    var oldX = b.x, oldY = b.y;
    for (var i = 0; i < 24; i++) {
      b.x = rnd(0, Math.max(1, W - b.w));
      b.y = rnd(0, Math.max(1, H - b.h));
      if (Math.hypot(b.x - oldX, b.y - oldY) > Math.min(W, H) * .28) break;
    }
    b.vx = rnd(-0.34, 0.34) || 0.18;
    b.vy = rnd(-0.28, 0.28) || 0.14;
    b.rot = rnd(-10, 10); b.spin = rnd(-0.018, 0.018);
    b.mode = 'spawn'; b.modeT = 0; b.scale = 0;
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
    if (e.type === 'pointercancel') return;
    if (moved) {
      b.vx = rnd(-0.34, 0.34) || 0.18;
      b.vy = rnd(-0.28, 0.28) || 0.14;
      b.holdUntil = performance.now() + 1600;
    } else {
      pop(b);
    }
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
        if (p >= 1) { b.mode = 'free'; b.scale = 1; }
        b.el.style.transform = transform(b);
        return;
      }

      if (now < b.holdUntil) { b.el.style.transform = transform(b); return; }

      b.x += b.vx * dt + Math.sin(now * .0006 + b.phase) * .12 * dt;
      b.y += b.vy * dt + Math.cos(now * .0005 + b.phase) * .1 * dt;
      b.rot += b.spin * dt;

      if (b.x <= PAD) { b.x = PAD; b.vx = Math.abs(b.vx) || .18; }
      if (b.x >= W - b.w - PAD) { b.x = W - b.w - PAD; b.vx = -Math.abs(b.vx) || -.18; }
      if (b.y <= 0) { b.y = 0; b.vy = Math.abs(b.vy) || .14; }
      if (b.y >= H - b.h) { b.y = H - b.h; b.vy = -Math.abs(b.vy) || -.14; }

      b.x = clampX(b, b.x);
      b.y = clampY(b, b.y);
      b.el.style.transform = transform(b);
    });

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.addEventListener('resize', function () {
    W = window.innerWidth; H = window.innerHeight;
    items.forEach(function (b) {
      b.x = clampX(b, b.x); b.y = clampY(b, b.y);
      b.vx = rnd(-0.34, 0.34) || 0.18;
      b.vy = rnd(-0.28, 0.28) || 0.14;
    });
  }, { passive: true });
})();
