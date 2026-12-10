/* =========================================================================
   Pixel PC Builder — game page behavior
   Plays the transparent intro, reveals the page, runs the screenshot
   carousel, and handles the full-size zoomable viewer. Escape skips the
   intro, closes the viewer, or closes the page depending on state.
   ========================================================================= */

(function () {
  "use strict";

  var home = "index.html#gallery";
  var yearEl = document.getElementById("game-year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  var root = document.documentElement;
  var editorPreview = new URLSearchParams(window.location.search).has("editor");
  var intro = document.getElementById("game-intro");
  var video = document.getElementById("game-intro-video");
  var pageParts = Array.prototype.slice.call(
    document.querySelectorAll(".game-topbar, .game-main, .game-footer")
  );

  var introPending = root.classList.contains("intro-pending");
  var introActive = introPending && intro && video;
  var finished = !introActive;
  var safetyTimer = null;
  var fadeLeadSeconds = 3;
  var galleryApi = null;

  function setPageInert(isInert) {
    pageParts.forEach(function (part) {
      if (isInert) {
        part.setAttribute("inert", "");
      } else {
        part.removeAttribute("inert");
      }
    });
  }

  function finishIntro() {
    if (finished) return;
    finished = true;

    if (safetyTimer !== null) {
      window.clearTimeout(safetyTimer);
      safetyTimer = null;
    }

    if (video) {
      try {
        video.pause();
      } catch (error) {
        /* The video may already be detached or unsupported. */
      }
    }

    if (intro) intro.classList.add("is-leaving");

    root.classList.add("intro-fading");
    root.classList.remove("intro-pending");

    window.setTimeout(function () {
      root.classList.remove("intro-fading");
      if (intro) intro.hidden = true;
      setPageInert(false);
      if (galleryApi) galleryApi.start();
    }, 1050);
  }

  galleryApi = initGallery();

  if (introActive) {
    setPageInert(true);

    intro.addEventListener("click", finishIntro);

    video.addEventListener("ended", finishIntro, { once: true });
    video.addEventListener("error", finishIntro, { once: true });

    video.addEventListener("timeupdate", function () {
      var duration = Number.isFinite(video.duration) ? video.duration : 8;
      var fadeAt = Math.max(0.5, duration - fadeLeadSeconds);

      if (video.currentTime >= fadeAt) {
        finishIntro();
      }
    });

    safetyTimer = window.setTimeout(finishIntro, 15000);

    video.addEventListener(
      "playing",
      function () {
        var duration = Number.isFinite(video.duration) ? video.duration : 8;
        var fadeAt = Math.max(0.5, duration - fadeLeadSeconds);

        window.clearTimeout(safetyTimer);
        safetyTimer = window.setTimeout(
          finishIntro,
          Math.max(3000, fadeAt * 1000 + 2000)
        );

        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () {
            if (!finished) intro.classList.add("is-visible");
          });
        });
      },
      { once: true }
    );

    var playback = video.play();
    if (playback && typeof playback.catch === "function") {
      playback.catch(finishIntro);
    }
  } else {
    root.classList.remove("intro-pending");
    setPageInert(false);
    if (intro) intro.hidden = true;
    if (galleryApi) galleryApi.start();
  }

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" && event.key !== "Esc") return;

    /* Let an open dialog (the screenshot viewer) handle Escape itself. */
    if (document.querySelector("dialog[open]")) return;

    event.preventDefault();

    if (introActive && !finished) {
      finishIntro();
      return;
    }

    window.location.href = home;
  });

  /* Plan-card textures are replaced by filename, so bypass the image cache. */
  document.querySelectorAll(".game-plan-icon img").forEach(function (image) {
    var src = image.getAttribute("src");
    if (!src) return;
    image.setAttribute(
      "src",
      src + (src.indexOf("?") === -1 ? "?" : "&") + "v=" + Date.now()
    );
  });

  /* ---------- Screenshot carousel ---------- */

  function initGallery() {
    var gallery = document.getElementById("game-gallery");
    var track = document.getElementById("game-gallery-track");
    var counter = document.getElementById("game-gallery-count");
    var prevButton = document.getElementById("game-gallery-prev");
    var nextButton = document.getElementById("game-gallery-next");
    var expandButton = document.getElementById("game-gallery-expand");
    var lightbox = document.getElementById("game-lightbox");
    var lightboxImage = document.getElementById("game-lightbox-image");
    var lightboxStage = document.getElementById("game-lightbox-stage");
    var zoomInButton = document.getElementById("game-lightbox-zoom-in");
    var zoomOutButton = document.getElementById("game-lightbox-zoom-out");
    var zoomResetButton = document.getElementById("game-lightbox-reset");
    var zoomLabel = document.getElementById("game-lightbox-zoom");
    var lightboxCloseButton = document.getElementById("game-lightbox-close");

    if (!gallery || !track || !prevButton || !nextButton) return null;

    var slides = Array.prototype.slice.call(track.children);
    if (!slides.length) return null;

    var current = 0;
    var timer = null;
    var started = false;
    var hovering = false;
    var focused = false;
    var lightboxOpen = false;
    var autoDelay = 4500;
    var canHover = window.matchMedia
      ? window.matchMedia("(hover: hover)").matches
      : true;
    var reduceMotion = window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;

    function pad(number) {
      return number < 10 ? "0" + number : String(number);
    }

    function focusIsVisible(element) {
      try {
        return !!element && element.matches(":focus-visible");
      } catch (error) {
        return false;
      }
    }

    function render() {
      track.style.transform = "translateX(-" + current * 100 + "%)";

      if (counter) {
        counter.textContent = pad(current + 1) + " / " + pad(slides.length);
      }

      slides.forEach(function (slide, index) {
        slide.setAttribute("aria-hidden", index === current ? "false" : "true");
      });

      if (expandButton) {
        expandButton.setAttribute(
          "aria-label",
          "Open screenshot " +
            (current + 1) +
            " of " +
            slides.length +
            " full size"
        );
      }
    }

    function goTo(index) {
      current = (index + slides.length) % slides.length;
      render();
    }

    function stopAuto() {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    }

    function startAuto() {
      stopAuto();

      if (
        !started ||
        editorPreview ||
        reduceMotion ||
        hovering ||
        focused ||
        lightboxOpen ||
        document.hidden
      ) {
        return;
      }

      timer = window.setInterval(function () {
        goTo(current + 1);
      }, autoDelay);
    }

    function start() {
      if (started) return;
      started = true;
      hovering = canHover && gallery.matches(":hover");
      focused =
        document.activeElement &&
        gallery.contains(document.activeElement) &&
        focusIsVisible(document.activeElement);
      render();
      startAuto();
    }

    prevButton.addEventListener("click", function () {
      goTo(current - 1);
      startAuto();
    });

    nextButton.addEventListener("click", function () {
      goTo(current + 1);
      startAuto();
    });

    if (canHover) {
      gallery.addEventListener("mouseenter", function () {
        hovering = true;
        stopAuto();
      });

      gallery.addEventListener("mouseleave", function () {
        hovering = false;
        startAuto();
      });
    }

    gallery.addEventListener("focusin", function (event) {
      if (focusIsVisible(event.target)) {
        focused = true;
        stopAuto();
      }
    });

    gallery.addEventListener("focusout", function (event) {
      if (!gallery.contains(event.relatedTarget)) {
        focused = false;
        startAuto();
      }
    });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        stopAuto();
      } else {
        startAuto();
      }
    });

    /* ---------- Full-size viewer ---------- */

    var hasLightbox = !!(
      expandButton &&
      lightbox &&
      lightboxImage &&
      lightboxStage &&
      zoomInButton &&
      zoomOutButton &&
      zoomResetButton &&
      zoomLabel &&
      lightboxCloseButton
    );
    var zoomScale = 1;
    var zoomOffsetX = 0;
    var zoomOffsetY = 0;
    var zoomMin = 1;
    var zoomMax = 6;
    var zoomStep = 0.5;
    var dragState = null;

    function applyZoom() {
      if (!hasLightbox) return;

      lightboxImage.style.transform =
        "translate(" +
        zoomOffsetX +
        "px, " +
        zoomOffsetY +
        "px) scale(" +
        zoomScale +
        ")";
      zoomLabel.textContent = Math.round(zoomScale * 100) + "%";
      zoomInButton.disabled = zoomScale >= zoomMax;
      zoomOutButton.disabled = zoomScale <= zoomMin;
      lightboxStage.classList.toggle("is-zoomed", zoomScale > 1);
    }

    function clampZoomOffsets() {
      if (!hasLightbox) return;

      var stageWidth = lightboxStage.clientWidth;
      var stageHeight = lightboxStage.clientHeight;
      var imageWidth = lightboxImage.clientWidth;
      var imageHeight = lightboxImage.clientHeight;
      var maxX = Math.max(0, (imageWidth * zoomScale - stageWidth) / 2);
      var maxY = Math.max(0, (imageHeight * zoomScale - stageHeight) / 2);

      zoomOffsetX = Math.max(-maxX, Math.min(maxX, zoomOffsetX));
      zoomOffsetY = Math.max(-maxY, Math.min(maxY, zoomOffsetY));
    }

    function resetZoom() {
      zoomScale = 1;
      zoomOffsetX = 0;
      zoomOffsetY = 0;
      applyZoom();
    }

    function setZoom(nextScale, clientX, clientY) {
      if (!hasLightbox) return;

      var clamped = Math.max(zoomMin, Math.min(zoomMax, nextScale));
      if (Math.abs(clamped - zoomScale) < 0.001) return;

      var rect = lightboxStage.getBoundingClientRect();
      var centerX = rect.left + rect.width / 2;
      var centerY = rect.top + rect.height / 2;
      var cursorX =
        (typeof clientX === "number" ? clientX : centerX) - centerX;
      var cursorY =
        (typeof clientY === "number" ? clientY : centerY) - centerY;
      var ratio = clamped / zoomScale;

      zoomOffsetX = cursorX - (cursorX - zoomOffsetX) * ratio;
      zoomOffsetY = cursorY - (cursorY - zoomOffsetY) * ratio;
      zoomScale = clamped;

      clampZoomOffsets();
      applyZoom();
    }

    function panBy(dx, dy) {
      if (!hasLightbox) return;
      zoomOffsetX += dx;
      zoomOffsetY += dy;
      clampZoomOffsets();
      applyZoom();
    }

    function endDrag(event) {
      if (!dragState) return;
      if (
        event &&
        typeof event.pointerId === "number" &&
        event.pointerId !== dragState.pointerId
      ) {
        return;
      }

      var pointerId = dragState.pointerId;
      dragState = null;
      lightboxStage.classList.remove("is-dragging");

      if (
        lightboxStage.hasPointerCapture &&
        lightboxStage.hasPointerCapture(pointerId)
      ) {
        lightboxStage.releasePointerCapture(pointerId);
      }
    }

    function handleLightboxClosed() {
      lightboxOpen = false;
      document.documentElement.classList.remove("lightbox-open");
      resetZoom();
      if (expandButton) expandButton.focus({ preventScroll: true });
      startAuto();
    }

    function closeLightbox() {
      if (!lightboxOpen || !hasLightbox) return;

      if (typeof lightbox.close === "function") {
        lightbox.close();
      } else {
        lightbox.removeAttribute("open");
        handleLightboxClosed();
      }
    }

    function openLightbox() {
      if (!hasLightbox || lightboxOpen) return;

      var activeImage = slides[current].querySelector("img");
      if (!activeImage) return;

      lightboxOpen = true;
      stopAuto();
      lightboxImage.src = activeImage.currentSrc || activeImage.src;
      lightboxImage.alt = activeImage.alt || "";
      resetZoom();
      document.documentElement.classList.add("lightbox-open");

      if (typeof lightbox.showModal === "function") {
        lightbox.showModal();
      } else {
        lightbox.setAttribute("open", "");
      }

      window.requestAnimationFrame(function () {
        if (!lightboxOpen) return;
        resetZoom();
        if (zoomInButton) zoomInButton.focus({ preventScroll: true });
      });
    }

    if (hasLightbox) {
      expandButton.addEventListener("click", openLightbox);

      zoomInButton.addEventListener("click", function () {
        setZoom(zoomScale + zoomStep);
      });

      zoomOutButton.addEventListener("click", function () {
        setZoom(zoomScale - zoomStep);
      });

      zoomResetButton.addEventListener("click", resetZoom);
      lightboxCloseButton.addEventListener("click", closeLightbox);
      lightbox.addEventListener("close", handleLightboxClosed);

      lightboxImage.addEventListener("load", function () {
        if (!lightboxOpen) return;
        clampZoomOffsets();
        applyZoom();
      });

      lightboxStage.addEventListener(
        "wheel",
        function (event) {
          if (!lightboxOpen) return;
          event.preventDefault();
          var factor = event.deltaY < 0 ? 1.2 : 1 / 1.2;
          setZoom(zoomScale * factor, event.clientX, event.clientY);
        },
        { passive: false }
      );

      lightboxStage.addEventListener("pointerdown", function (event) {
        if (!lightboxOpen || zoomScale <= 1 || event.button !== 0) return;

        dragState = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          offsetX: zoomOffsetX,
          offsetY: zoomOffsetY,
        };
        lightboxStage.setPointerCapture(event.pointerId);
        lightboxStage.classList.add("is-dragging");
        event.preventDefault();
      });

      lightboxStage.addEventListener("pointermove", function (event) {
        if (!dragState || event.pointerId !== dragState.pointerId) return;

        zoomOffsetX =
          dragState.offsetX + (event.clientX - dragState.startX);
        zoomOffsetY =
          dragState.offsetY + (event.clientY - dragState.startY);
        clampZoomOffsets();
        applyZoom();
      });

      lightboxStage.addEventListener("pointerup", endDrag);
      lightboxStage.addEventListener("pointercancel", endDrag);

      lightboxStage.addEventListener("dblclick", function (event) {
        if (!lightboxOpen) return;
        if (zoomScale > 1) {
          resetZoom();
        } else {
          setZoom(2, event.clientX, event.clientY);
        }
      });

      lightbox.addEventListener("keydown", function (event) {
        if (!lightboxOpen) return;

        var key = event.key;
        if (key === "+" || key === "=") {
          event.preventDefault();
          setZoom(zoomScale + zoomStep);
        } else if (key === "-" || key === "_") {
          event.preventDefault();
          setZoom(zoomScale - zoomStep);
        } else if (key === "0") {
          event.preventDefault();
          resetZoom();
        } else if (zoomScale > 1 && key.indexOf("Arrow") === 0) {
          event.preventDefault();
          var panStep = 40;
          if (key === "ArrowLeft") panBy(panStep, 0);
          if (key === "ArrowRight") panBy(-panStep, 0);
          if (key === "ArrowUp") panBy(0, panStep);
          if (key === "ArrowDown") panBy(0, -panStep);
        }
      });

      window.addEventListener("resize", function () {
        if (!lightboxOpen) return;
        clampZoomOffsets();
        applyZoom();
      });
    }

    render();

    return { start: start };
  }
})();
