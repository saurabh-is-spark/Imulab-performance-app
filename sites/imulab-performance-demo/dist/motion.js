/* Small damped movements, a continuous camera path, and no work while resting. */
(function () {
  'use strict';
  var clamp = function (n, a, b) { return Math.max(a, Math.min(b, n)); };
  var smooth = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  window.ImulabMaterialMotion = function (root, options) {
    var active = new Set(), states = new WeakMap(), frame = 0, last = 0, gesture = null;
    var animations = new Set(), sequence = 0;
    var keys = ['x', 'y', 'r', 'sx', 'sy'];
    function stateFor(button) {
      if (states.has(button)) return states.get(button);
      var s = { button: button, object: button.querySelector('.imu-pebble'), shadow: button.querySelector('.imu-contact'), value: [0, 0, 0, 1, 1], target: [0, 0, 0, 1, 1], velocity: [0, 0, 0, 0, 0] };
      states.set(button, s); return s;
    }
    function tick(now) {
      var dt = Math.min((now - (last || now - 16.67)) / 1000, .025); last = now;
      active.forEach(function (s) {
        if (!s.button.isConnected) { active.delete(s); return; }
        var energy = 0, w = gesture && gesture.button === s.button ? 24 : 18;
        keys.forEach(function (_, i) {
          var delta = s.value[i] - s.target[i];
          // Exact critically damped spring step: stable across display refresh rates.
          var c = s.velocity[i] + w * delta, decay = Math.exp(-w * dt);
          s.value[i] = s.target[i] + (delta + c * dt) * decay;
          s.velocity[i] = (s.velocity[i] - w * c * dt) * decay;
          energy += Math.abs(s.value[i] - s.target[i]) + Math.abs(s.velocity[i]) * .03;
        });
        if (energy < .002) { s.value = s.target.slice(); active.delete(s); s.object.style.willChange = ''; }
        var v = s.value;
        s.object.style.transform = 'translate3d(' + v[0] + 'px,' + v[1] + 'px,0) rotate(' + v[2] + 'deg) scale(' + v[3] + ',' + v[4] + ')';
        if (s.shadow) { s.shadow.style.opacity = String(clamp(1 + v[1] / 45, .2, 1)); s.shadow.style.transform = 'scaleX(' + (1 - Math.abs(v[1]) / 150) + ')'; }
      });
      frame = active.size ? requestAnimationFrame(tick) : 0;
      if (!frame) last = 0;
    }
    function target(button, values) {
      if (!button || options.reduced()) return;
      var s = stateFor(button); s.target = values; active.add(s); s.object.style.willChange = 'transform';
      if (!frame) frame = requestAnimationFrame(tick);
    }
    function rest(button) { target(button, [0, 0, 0, 1, 1]); }
    function animate(el, frames, settings) {
      if (!el || !el.animate) return Promise.resolve();
      var a = el.animate(frames, settings); animations.add(a);
      return a.finished.catch(function () {}).finally(function () { animations.delete(a); a.cancel(); });
    }
    root.addEventListener('pointerover', function (e) {
      if (options.busy() || e.pointerType !== 'mouse' || gesture) return;
      var b = e.target.closest('.imu-layer'); if (b && !b.contains(e.relatedTarget)) target(b, [-3, -5, -.35, 1, 1]);
    });
    root.addEventListener('pointerout', function (e) {
      var b = e.target.closest('.imu-layer'); if (b && !b.contains(e.relatedTarget) && !gesture && !options.busy()) rest(b);
    });
    root.addEventListener('focusin', function (e) { var b = e.target.closest('.imu-layer'); if (b && !options.busy() && b.matches(':focus-visible')) target(b, [-3, -5, -.35, 1, 1]); });
    root.addEventListener('focusout', function (e) { var b = e.target.closest('.imu-layer'); if (b && !options.busy()) rest(b); });
    root.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.imu-layer'); if (!b || options.busy() || e.button !== 0) return;
      gesture = { button: b, x: e.clientX, y: e.clientY, dx: 0, moved: false, pointer: e.pointerId };
      target(b, [0, 2, 0, 1.008, .983]);
    });
    root.addEventListener('pointermove', function (e) {
      if (!gesture || e.pointerId !== gesture.pointer) return;
      var dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
      if (!gesture.moved && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { rest(gesture.button); gesture = null; return; }
      if (Math.abs(dx) > 7 || gesture.moved) {
        gesture.moved = true; gesture.dx = dx; gesture.button.classList.add('imu-dragging');
        var x = 66 * Math.tanh(dx / 95);
        target(gesture.button, [x, -Math.min(22, Math.abs(x) * .35), x * .022, 1.004, .996]);
        try { gesture.button.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });
    function end(e, cancelled) {
      if (!gesture || e.pointerId !== gesture.pointer) return;
      var g = gesture; gesture = null; g.button.classList.remove('imu-dragging');
      if (g.moved) options.dragged();
      if (g.moved && !cancelled && Math.abs(g.dx) > 45) options.open(g.button.dataset.layer);
      else rest(g.button);
    }
    root.addEventListener('pointerup', function (e) { end(e, false); });
    root.addEventListener('pointercancel', function (e) { end(e, true); });
    root.addEventListener('lostpointercapture', function (e) { end(e, true); });
    function clearSprings() {
      if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; active.clear(); states = new WeakMap(); gesture = null;
    }
    function cancel() {
      sequence++; clearSprings(); animations.forEach(function (a) { a.cancel(); }); animations.clear();
      root.querySelectorAll('.imu-portal').forEach(function (p) { p.remove(); });
      root.querySelectorAll('.imu-pebble').forEach(function (p) { p.style.visibility = ''; p.style.transform = ''; p.style.willChange = ''; });
    }
    async function enter(layer, commit) {
      var token = ++sequence;
      await options.ready();
      if (token !== sequence) return;
      var button = root.querySelector('.imu-stage [data-layer="' + layer.id + '"]');
      var source = button && button.querySelector('.imu-pebble');
      if (options.reduced() || !source) {
        commit();
        if (!options.reduced()) await animate(root.querySelector('.imu-chamber-content'), [{ opacity: 0 }, { opacity: 1 }], { duration: 350 });
        return;
      }
      var v = stateFor(button).value.slice();
      clearSprings();
      var bounds = root.getBoundingClientRect(), box = source.getBoundingClientRect();
      var width = source.offsetWidth, height = source.offsetHeight;
      // Recover the untransformed centre so a press or in-progress drag never snaps.
      var x = box.left + box.width / 2 - bounds.left - width / 2 - v[0];
      var y = box.top + box.height / 2 - bounds.top - height / 2 - v[1];
      var portal = document.createElement('div'); portal.className = 'imu-portal'; portal.setAttribute('aria-hidden', 'true');
      portal.style.setProperty('--room-tone', layer.tone);
      portal.innerHTML = '<div class="imu-portal-shade"></div><div class="imu-traveller">' + options.art(layer) + '</div><div class="imu-portal-room"><img src="' + options.cocoon + '" alt=""><span class="imu-dye"></span><span class="imu-shade"></span></div>';
      var traveller = portal.querySelector('.imu-traveller'), room = portal.querySelector('.imu-portal-room');
      traveller.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + width + 'px;height:' + height + 'px';
      var neighbours = [];
      // Preserve the existing overlaps while a lower layer is being drawn forward.
      // Otherwise its hidden top would suddenly appear over the layers above it.
      Array.from(button.parentElement.querySelectorAll('.imu-layer')).some(function (b, i) {
        if (b === button) return true;
        var object = b.querySelector('.imu-pebble'), rect = object.getBoundingClientRect();
        var clone = document.createElement('div'); clone.className = 'imu-traveller imu-occluder';
        clone.style.cssText = 'left:' + (rect.left - bounds.left) + 'px;top:' + (rect.top - bounds.top) + 'px;width:' + object.offsetWidth + 'px;height:' + object.offsetHeight + 'px;z-index:' + (8 - i);
        clone.innerHTML = object.outerHTML; clone.querySelector('.imu-pebble').style.transform = '';
        portal.appendChild(clone); neighbours.push({ original: object, clone: clone });
        object.style.visibility = 'hidden';
        return false;
      });
      root.appendChild(portal); options.paint(portal); source.style.visibility = 'hidden';
      var tx = bounds.width / 2 - x - width / 2, ty = bounds.height * .44 - y - height / 2;
      var zoom = Math.max(bounds.width / width, bounds.height / height) * 1.55;
      var path = [];
      for (var i = 0; i <= 90; i++) {
        var t = i / 90, travel = smooth((t - .13) / .87), lift = Math.sin(Math.PI * clamp(t / .68, 0, 1));
        var camera = Math.pow(clamp((t - .29) / .71, 0, 1), 2.65);
        var scale = 1 + (zoom - 1) * camera, press = Math.sin(Math.PI * clamp(t / .15, 0, 1)) * .012;
        var px = v[0] * (1 - travel) + tx * travel + Math.sin(Math.PI * t) * 12;
        var py = v[1] * (1 - travel) + ty * travel - lift * 30;
        var rotation = v[2] * (1 - travel) - lift * .7;
        path.push({ offset: t, transform: 'translate3d(' + px + 'px,' + py + 'px,0) rotate(' + rotation + 'deg) scale(' + (scale + press + (v[3] - 1) * (1 - travel)) + ',' + (scale - press + (v[4] - 1) * (1 - travel)) + ')' });
      }
      try {
        var neighbourMotion = neighbours.map(function (n) {
          return animate(n.clone, [{ transform: 'translate3d(0,0,0)', opacity: 1 }, { transform: 'translate3d(-3px,-14px,0)', opacity: 1, offset: .35 }, { transform: 'translate3d(-6px,-35px,0)', opacity: 0, offset: .75 }, { transform: 'translate3d(-6px,-35px,0)', opacity: 0 }], { duration: 1700, fill: 'forwards' });
        });
        await Promise.all(neighbourMotion.concat([
          animate(traveller, path, { duration: 1700, easing: 'linear', fill: 'forwards' }),
          animate(portal.querySelector('.imu-portal-shade'), [{ opacity: 0 }, { opacity: .12, offset: .3 }, { opacity: 1, offset: .7 }, { opacity: 1 }], { duration: 1700, fill: 'forwards' }),
          animate(room, [{ opacity: 0, transform: 'scale(1.12)' }, { opacity: 0, transform: 'scale(1.12)', offset: .63 }, { opacity: 1, transform: 'scale(1)' }], { duration: 1700, fill: 'forwards' })
        ]));
        if (token !== sequence) return;
        // Keep the fully revealed textile covering the DOM swap, then reveal content.
        room.style.opacity = '1'; portal.querySelector('.imu-portal-shade').style.opacity = '1'; traveller.style.opacity = '0';
        commit(); root.appendChild(portal);
        await Promise.all([
          animate(portal, [{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' }),
          animate(root.querySelector('.imu-chamber-content'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 550, easing: 'cubic-bezier(.2,.7,.2,1)' })
        ]);
      } finally { portal.remove(); if (source.isConnected) source.style.visibility = ''; neighbours.forEach(function (n) { if (n.original.isConnected) n.original.style.visibility = ''; }); }
    }
    function returnHome(id) {
      clearSprings();
      if (options.reduced()) return;
      var stage = root.querySelector('.imu-stage');
      animate(stage, [{ opacity: .15 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' });
      var button = stage && stage.querySelector('[data-layer="' + id + '"]');
      if (button) {
        var s = stateFor(button); s.value = [3, -13, -.35, 1.004, .996]; rest(button);
      }
    }
    return { enter: enter, cancel: cancel, returnHome: returnHome };
  };
})();
