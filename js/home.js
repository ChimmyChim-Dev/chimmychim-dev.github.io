/* =========================================================================
   ChimmyChim — home page
   Sidebar glitches, footer year, and the 3D game-art carousel.
   ========================================================================= */

(function () {
  "use strict";

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- Sidebar glitch ---------- */

  function initSidebarGlitches() {
    var targets = Array.prototype.slice.call(
      document.querySelectorAll(".platform, .game-teaser")
    );
    var motionQuery =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

    if (!targets.length || (motionQuery && motionQuery.matches)) return;

    var queue = [];

    function shuffled() {
      var order = targets.slice();

      for (var i = order.length - 1; i > 0; i -= 1) {
        var j = Math.floor(Math.random() * (i + 1));
        var swap = order[i];
        order[i] = order[j];
        order[j] = swap;
      }

      return order;
    }

    function nextTarget() {
      if (!queue.length) queue = shuffled();
      return queue.pop();
    }

    function startBurst(target) {
      var duration = 340 + Math.random() * 220;
      var strength = 0.65 + Math.random() * 0.5;

      target.style.setProperty("--glitch-duration", Math.round(duration) + "ms");
      target.style.setProperty("--glitch-strength", strength.toFixed(2));
      target.classList.add("is-glitching");

      return duration;
    }

    function glitch(target) {
      var duration = startBurst(target);

      window.setTimeout(function () {
        target.classList.remove("is-glitching");

        /* Occasionally double up for a less predictable rhythm. */
        if (Math.random() < 0.12) {
          window.setTimeout(function () {
            var second = startBurst(target);

            window.setTimeout(function () {
              target.classList.remove("is-glitching");
            }, second + 60);
          }, 140 + Math.random() * 160);
        }
      }, duration + 60);
    }

    function tick() {
      if (!document.hidden && !(motionQuery && motionQuery.matches)) {
        glitch(nextTarget());
      }

      window.setTimeout(tick, 3500 + Math.random() * 3500);
    }

    window.setTimeout(tick, 2000 + Math.random() * 2000);
  }

  initSidebarGlitches();

  /* ---------- 3D game-art carousel ---------- */

  var gallery = document.getElementById("art-gallery");

  if (!gallery) return;

  var stage = gallery.querySelector(".art-stage");
  var ring = gallery.querySelector(".art-ring");
  var panels = Array.prototype.slice.call(gallery.querySelectorAll(".art-panel"));
  var prevButton = gallery.querySelector("[data-art-prev]");
  var nextButton = gallery.querySelector("[data-art-next]");
  var currentEl = gallery.querySelector("[data-art-current]");
  var dots = Array.prototype.slice.call(gallery.querySelectorAll("[data-art-go]"));

  if (!stage || !ring || !prevButton || !nextButton || panels.length < 2) return;

  var count = panels.length;
  var step = 360 / count;
  var index = 0;
  var rotation = 0;
  var autoTimer = null;
  var resizeTimer = null;
  var dragging = false;
  var dragStart = 0;
  var dragRotation = 0;
  var inView = true;
  var motionQuery =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  var inPreview = window.self !== window.top;

  ring.style.setProperty("--step", step + "deg");
  panels.forEach(function (panel, panelIndex) {
    panel.style.setProperty("--i", panelIndex);
  });

  gallery.classList.add("is-ready");

  function setRadius() {
    var width = panels[0].offsetWidth;
    if (!width) return;
    ring.style.setProperty("--ring-radius", Math.round(width * 0.96) + "px");
  }

  setRadius();

  function render() {
    ring.style.setProperty("--ring-angle", rotation + "deg");

    panels.forEach(function (panel, panelIndex) {
      var distance = Math.abs(panelIndex - index);
      distance = Math.min(distance, count - distance);
      var active = distance === 0;

      panel.classList.toggle("is-active", active);
      panel.classList.toggle("is-near", distance === 1);
      panel.setAttribute("aria-hidden", active ? "false" : "true");
    });

    if (currentEl) currentEl.textContent = String(index + 1).padStart(2, "0");

    dots.forEach(function (dot, dotIndex) {
      var active = dotIndex === index;
      dot.classList.toggle("is-active", active);
      if (active) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }

  function goTo(target, shortest) {
    target = ((target % count) + count) % count;

    var difference = target - index;
    if (shortest) {
      if (difference > count / 2) difference -= count;
      if (difference < -count / 2) difference += count;
    }

    rotation -= difference * step;
    index = target;
    render();
  }

  function next() {
    rotation -= step;
    index = (index + 1) % count;
    render();
  }

  function prev() {
    rotation += step;
    index = (index - 1 + count) % count;
    render();
  }

  function stopAuto() {
    window.clearTimeout(autoTimer);
  }

  function scheduleAuto() {
    stopAuto();

    if (inPreview || !inView || (motionQuery && motionQuery.matches)) return;

    autoTimer = window.setTimeout(function () {
      var busy =
        document.hidden ||
        dragging ||
        gallery.matches(":hover") ||
        gallery.contains(document.activeElement);

      if (!busy) next();
      scheduleAuto();
    }, 5200);
  }

  prevButton.addEventListener("click", function () {
    prev();
    scheduleAuto();
  });

  nextButton.addEventListener("click", function () {
    next();
    scheduleAuto();
  });

  dots.forEach(function (dot) {
    dot.addEventListener("click", function () {
      goTo(Number(dot.getAttribute("data-art-go")), true);
      scheduleAuto();
    });
  });

  gallery.addEventListener("keydown", function (event) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      prev();
      scheduleAuto();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      next();
      scheduleAuto();
    }
  });

  stage.addEventListener("pointerdown", function (event) {
    if (event.button !== undefined && event.button !== 0) return;

    dragging = true;
    dragStart = event.clientX;
    dragRotation = rotation;
    gallery.classList.add("is-dragging");

    if (stage.setPointerCapture) stage.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  stage.addEventListener("pointermove", function (event) {
    if (!dragging) return;

    rotation = dragRotation + (event.clientX - dragStart) * 0.32;
    ring.style.setProperty("--ring-angle", rotation + "deg");
  });

  function endDrag(event) {
    if (!dragging) return;

    dragging = false;
    gallery.classList.remove("is-dragging");

    if (
      event &&
      event.pointerId !== undefined &&
      stage.hasPointerCapture &&
      stage.hasPointerCapture(event.pointerId)
    ) {
      stage.releasePointerCapture(event.pointerId);
    }

    var snapped = Math.round(rotation / step) * step;
    index = ((-Math.round(snapped / step) % count) + count) % count;
    rotation = snapped;
    render();
    scheduleAuto();
  }

  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);
  stage.addEventListener("dragstart", function (event) {
    event.preventDefault();
  });

  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(setRadius, 120);
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      function (entries) {
        inView = entries[0].isIntersecting;
        if (!inView) stopAuto();
        else scheduleAuto();
      },
      { threshold: 0.1 }
    ).observe(gallery);
  }

  if (motionQuery && motionQuery.addEventListener) {
    motionQuery.addEventListener("change", scheduleAuto);
  }

  window.requestAnimationFrame(setRadius);
  render();
  scheduleAuto();
})();
