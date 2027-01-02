/**
 * Ivan Song — portfolio interactions
 *
 * 1. Smooth scrolling (Lenis)
 * 2. Bleed: the gradient under the hero unfolds from rotateX(84deg) to 0 as it scrolls in
 * 3. Nav colour: nav text/borders switch to light once the dark section is under the nav
 * 4. Work-history column lines grow in when the list scrolls into view
 * 5. Work-history row hover that keeps tracking the pointer while the page scrolls
 *    (on the narrow 2-column layout the preview card follows the cursor instead)
 * 6. Easter egg: grab the spinning logo flower and fling it; it slowly eases back
 *    to its normal speed, like a pinwheel
 *
 * Simpler hover effects (case image zoom, "View project" arrow) are pure CSS — see css/styles.css.
 */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- helpers ---------- */
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mixRgb = (from, to, t) => `rgb(${from.map((c, i) => Math.round(lerp(c, to[i], t))).join(' ')})`;

  /**
   * How far an element has travelled through the viewport:
   * 0 when its top edge enters at the bottom, 1 when its bottom edge leaves at the top.
   * (Same maths as Webflow's "while scrolling in view" trigger.)
   */
  function scrollProgress(el) {
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const travel = Math.min(vh + rect.height, document.documentElement.scrollHeight);
    return clamp(Math.min(Math.max(0, vh - rect.top), travel) / travel);
  }

  /** Piecewise-linear keyframes: [[progress, value], ...] sorted by progress. */
  function keyframe(frames, p) {
    if (p <= frames[0][0]) return frames[0][1];
    for (let i = 1; i < frames.length; i++) {
      const [p1, v1] = frames[i];
      const [p0, v0] = frames[i - 1];
      if (p <= p1) return lerp(v0, v1, (p - p0) / (p1 - p0));
    }
    return frames[frames.length - 1][1];
  }

  /* ---------- 1. Smooth scrolling ---------- */
  let lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new window.Lenis({ smoothWheel: true, wheelMultiplier: 1.2, duration: 1 });
    const raf = (time) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }

  /* ---------- 2 + 3. Scroll-driven bleed + nav colour ---------- */
  const bleed = document.querySelector('[data-bleed]');
  const bleedGradient = document.querySelector('[data-bleed-gradient]');
  const nav = document.querySelector('[data-nav]');

  // Smoothing factors per frame (Webflow smoothing 80 and 50).
  const BLEED_SMOOTHING = 0.2;
  const NAV_SMOOTHING = 0.5;

  const NAV_DARK = { fg: [15, 19, 17], border: [205, 208, 205], contrast: 100 };
  const NAV_LIGHT = { fg: [250, 253, 252], border: [119, 124, 121], contrast: 85 };

  let bleedP = 0;
  let navP = 0;

  function updateScrollEffects() {
    if (!bleed || !bleedGradient || !nav) return;

    // Bleed: 84deg until 5% progress, flat (0deg) by 60%.
    const bleedTarget = scrollProgress(bleedGradient);
    bleedP = reduceMotion ? bleedTarget : lerp(bleedP, bleedTarget, BLEED_SMOOTHING);
    const angle = keyframe([[0.05, 84], [0.6, 0]], bleedP);
    bleedGradient.style.setProperty('--bleed-angle', `${angle.toFixed(2)}deg`);

    // Nav: dark until 60% through the bleed section, light from 65%.
    const navTarget = scrollProgress(bleed);
    navP = reduceMotion ? navTarget : lerp(navP, navTarget, NAV_SMOOTHING);
    const t = keyframe([[0.6, 0], [0.65, 1]], navP);
    nav.style.setProperty('--nav-fg', mixRgb(NAV_DARK.fg, NAV_LIGHT.fg, t));
    nav.style.setProperty('--nav-border', mixRgb(NAV_DARK.border, NAV_LIGHT.border, t));
    nav.style.setProperty('--nav-contrast', `${lerp(NAV_DARK.contrast, NAV_LIGHT.contrast, t)}%`);

    requestAnimationFrame(updateScrollEffects);
  }
  // Start at the current position (e.g. after a reload halfway down the page).
  if (bleed && bleedGradient) {
    bleedP = scrollProgress(bleedGradient);
    navP = scrollProgress(bleed);
  }
  requestAnimationFrame(updateScrollEffects);

  /* ---------- 4. Growing column lines ---------- */
  // The lines start at 0 height, so watch the list they live in. Staggered
  // delays are set in CSS (.history__divider--2/--3).
  const history = document.querySelector('.history');
  const dividers = document.querySelectorAll('[data-grow]');
  const grow = () => dividers.forEach((d) => d.classList.add('is-grown'));
  if (history && 'IntersectionObserver' in window) {
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          grow();
          watcher.disconnect();
        }
      },
      // Fire once the top of the list is 35% up from the bottom of the screen.
      { rootMargin: '0px 0px -35% 0px' }
    );
    watcher.observe(history);
  } else {
    grow();
  }

  /* ---------- 5. Work-history row hover ---------- */
  const rows = document.querySelectorAll('[data-job]');
  let hovered = null;
  let pointer = null;

  // Narrow (2-column) layout: the preview card floats beside the cursor (see css/styles.css).
  const followCursor = window.matchMedia('(max-width: 767px)');
  const CURSOR_OFFSET = 20;
  const EDGE = 16;

  function positionPopup() {
    if (!hovered || !pointer || !followCursor.matches) return;
    const popup = hovered.querySelector('.job__popup');
    if (!popup) return;
    const w = popup.offsetWidth;
    const h = popup.offsetHeight;
    // Right of the cursor, or left of it when there isn't room.
    let x = pointer.x + CURSOR_OFFSET;
    if (x + w > window.innerWidth - EDGE) x = pointer.x - CURSOR_OFFSET - w;
    // Vertically centred on the cursor, kept on screen below the nav.
    const top = nav ? nav.offsetHeight : 0;
    const y = clamp(pointer.y - h / 2, top + EDGE, window.innerHeight - h - EDGE);
    popup.style.setProperty('--popup-x', `${Math.round(x)}px`);
    popup.style.setProperty('--popup-y', `${Math.round(y)}px`);
  }

  function setHovered(row) {
    if (row === hovered) return;
    if (hovered) hovered.classList.remove('is-hovered');
    hovered = row;
    if (row) {
      positionPopup(); // place it before it fades in
      row.classList.add('is-hovered');
    }
  }

  // Re-check which row is under the (stationary) pointer as content scrolls past it.
  function syncHoverToPointer() {
    if (!pointer) return;
    const el = document.elementFromPoint(pointer.x, pointer.y);
    setHovered(el ? el.closest('[data-job]') : null);
  }

  if (window.matchMedia('(hover: hover)').matches) {
    rows.forEach((row) => {
      row.addEventListener('mouseenter', () => setHovered(row));
      row.addEventListener('mouseleave', () => {
        if (hovered === row) setHovered(null);
      });
    });
    document.addEventListener('mousemove', (e) => {
      pointer = { x: e.clientX, y: e.clientY };
      positionPopup();
    }, { passive: true });
    document.addEventListener('mouseleave', () => { pointer = null; setHovered(null); });
    window.addEventListener('scroll', () => requestAnimationFrame(syncHoverToPointer), { passive: true });
  }

  /* ---------- 6. Logo flower you can fling ---------- */
  // Takes over from the CSS spin (which stays as the no-JS fallback).
  const flower = document.querySelector('[data-spin]');
  if (flower && window.PointerEvent) {
    const IDLE_SPEED = reduceMotion ? 0 : 360 / 3.5; // deg/s, same as the CSS animation
    const MAX_SPEED = 1800; // deg/s; much faster and the petals strobe
    const FLING_BOOST = 1.5; // makes a flick feel livelier than the raw hand speed
    const SLOWDOWN = 1.3; // seconds; higher = coasts for longer
    const SAMPLE_MS = 100; // hand speed is measured over the last 100ms of the drag

    let angle = 0;
    let speed = IDLE_SPEED;
    let last = null;
    let drag = null; // { id, pointerAngle, samples: [{ t, turned }] }

    const pointerAngle = (e) => {
      const r = flower.getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * (180 / Math.PI);
    };

    flower.style.animation = 'none';
    flower.classList.add('is-grabbable');
    flower.addEventListener('dragstart', (e) => e.preventDefault()); // no ghost image

    flower.addEventListener('pointerdown', (e) => {
      if (drag || e.button !== 0) return;
      flower.setPointerCapture(e.pointerId);
      flower.classList.add('is-grabbed');
      drag = { id: e.pointerId, pointerAngle: pointerAngle(e), samples: [] };
    });

    flower.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const now = pointerAngle(e);
      // Shortest way round, so crossing the +-180deg seam doesn't jump.
      const turned = ((now - drag.pointerAngle + 540) % 360) - 180;
      drag.pointerAngle = now;
      drag.samples.push({ t: performance.now(), turned });
      angle += turned;
    });

    const release = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const since = performance.now() - SAMPLE_MS;
      const turned = drag.samples.reduce((sum, s) => (s.t >= since ? sum + s.turned : sum), 0);
      speed = reduceMotion ? 0 : clamp((turned / SAMPLE_MS) * 1000 * FLING_BOOST, -MAX_SPEED, MAX_SPEED);
      drag = null;
      flower.classList.remove('is-grabbed');
    };
    flower.addEventListener('pointerup', release);
    flower.addEventListener('pointercancel', release);
    flower.addEventListener('lostpointercapture', release);

    const spin = (time) => {
      const dt = last === null ? 0 : Math.min((time - last) / 1000, 0.1);
      last = time;
      if (!drag) {
        speed = lerp(speed, IDLE_SPEED, 1 - Math.exp(-dt / SLOWDOWN));
        angle += speed * dt;
      }
      angle %= 360;
      flower.style.transform = `rotate(${angle.toFixed(2)}deg)`;
      requestAnimationFrame(spin);
    };
    requestAnimationFrame(spin);
  }
})();
