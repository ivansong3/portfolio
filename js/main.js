/**
 * Ivan Song — portfolio interactions
 *
 * 1. Smooth scrolling (Lenis)
 * 2. Bleed: the gradient under the hero unfolds from rotateX(84deg) to 0 as it scrolls in
 * 3. Nav colour: nav text/borders switch to light once the dark section is under the nav
 * 4. Work-history column lines grow in when the list scrolls into view
 * 5. Work-history row hover that keeps tracking the pointer while the page scrolls
 *    (on the narrow 2-column layout the preview card follows the cursor instead)
 *
 * 6. Spinning logo flower: drag it to spin it faster; it eases back to its normal speed
 *
 * Simpler hover effects (case image zoom, "View project" arrow) are pure CSS —
 * see css/styles.css. Without JS the flower still spins with a CSS animation.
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

  /* ---------- 6. Spinning flower (drag-to-spin easter egg) ---------- */
  const flower = document.querySelector('[data-spin]');
  if (flower && window.PointerEvent) {
    const BASE_SPEED = reduceMotion ? 0 : 360 / 3.5; // deg/s, same as the old CSS spin
    const MAX_SPEED = 2880; // deg/s, so a hard fling stays readable
    const SETTLE_TIME = 3.5; // s, how long a fling takes to mostly wear off

    let angle = 0;
    let speed = BASE_SPEED;
    let dragging = false;
    let lastPointerAngle = 0;
    let lastMoveTime = 0;
    let lastFrame = performance.now();

    const pointerAngle = (e) => {
      const r = flower.getBoundingClientRect();
      return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
    };
    // Smallest signed difference between two angles, in degrees.
    const angleDelta = (a, b) => ((a - b + 540) % 360) - 180;

    flower.classList.add('is-draggable');

    flower.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastPointerAngle = pointerAngle(e);
      lastMoveTime = e.timeStamp;
      speed = 0; // grabbing it stops it, like catching a pinwheel
      flower.setPointerCapture(e.pointerId);
      flower.classList.add('is-dragging');
      e.preventDefault();
    });

    flower.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const a = pointerAngle(e);
      const d = angleDelta(a, lastPointerAngle);
      const dt = Math.max(1, e.timeStamp - lastMoveTime) / 1000;
      angle += d;
      // Smoothed angular speed of the hand, used as the fling speed on release.
      speed = clamp(lerp(speed, d / dt, 0.5), -MAX_SPEED, MAX_SPEED);
      lastPointerAngle = a;
      lastMoveTime = e.timeStamp;
    });

    const release = (e) => {
      if (!dragging) return;
      dragging = false;
      flower.classList.remove('is-dragging');
      // Holding still before letting go means no fling.
      if (e.timeStamp - lastMoveTime > 120) speed = 0;
      if (flower.hasPointerCapture(e.pointerId)) flower.releasePointerCapture(e.pointerId);
    };
    flower.addEventListener('pointerup', release);
    flower.addEventListener('pointercancel', release);

    const spin = (now) => {
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      if (!dragging) {
        // Ease the speed back towards the normal spin, like air resistance on a pinwheel.
        speed = BASE_SPEED + (speed - BASE_SPEED) * Math.exp(-dt / (SETTLE_TIME / 3));
        angle += speed * dt;
      }
      angle %= 360;
      flower.style.transform = `rotate(${angle.toFixed(2)}deg)`;
      requestAnimationFrame(spin);
    };
    requestAnimationFrame(spin);
  }
})();
