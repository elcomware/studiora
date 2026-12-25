(function () {
  "use strict";
  // The visitor's play and pause button for a chosen background: a video,
  // slides or moving colours. Without this script a video and the colours
  // still play; the first slide stays.
  var words = {
    en: ["Pause", "Play", "background"],
    fr: ["Pause", "Lecture", "arrière-plan"],
    pt: ["Pausar", "Reproduzir", "fundo"],
    es: ["Pausar", "Reproducir", "fondo"],
    ar: ["إيقاف", "تشغيل", "الخلفية"]
  };
  var less = window.matchMedia("(prefers-reduced-motion: reduce)");

  function setup(media) {
    var host = media.parentElement;
    if (!host || media.dataset.studioraReady) return;
    var video = media.querySelector(":scope > video");
    var pictures = Array.prototype.slice.call(media.querySelectorAll(":scope > .studiora-background-picture"));
    var slides = media.classList.contains("is-slideshow") && pictures.length > 1;
    if (!video && !slides && !media.classList.contains("is-colours")) return;
    media.dataset.studioraReady = "1";

    var seconds = Math.max(3, parseInt(media.dataset.seconds, 10) || 6);
    var playing = false, current = 0, timer = null, leaving = null;
    var page = media.closest("[lang]");
    var said = words[(page ? page.lang : "").toLowerCase().split("-")[0]] || words.en;

    var button = host.querySelector(":scope > .studiora-background-button");
    if (!button) {
      button = document.createElement("button");
      button.className = "studiora-background-button" + (media.dataset.button ? " is-" + media.dataset.button : "");
      button.appendChild(document.createElement("span"));
      host.appendChild(button);
    }
    button.type = "button";
    button.removeAttribute("aria-hidden");

    function show(isPlaying) {
      playing = isPlaying;
      media.classList.toggle("is-playing", playing);
      media.classList.toggle("is-paused", !playing);
      button.classList.toggle("is-paused", !playing);
      var word = said[playing ? 0 : 1];
      button.firstElementChild.textContent = word;
      button.setAttribute("aria-label", word + " (" + said[2] + ")");
    }

    function load(index) {
      var picture = pictures[index], source = picture.dataset.image;
      if (!source) return;
      delete picture.dataset.image;
      picture.style.backgroundImage = "url(" + JSON.stringify(source) + ")";
    }
    function advance() {
      if (leaving) leaving.classList.remove("is-leaving");
      leaving = pictures[current];
      current = (current + 1) % pictures.length;
      load(current);
      load((current + 1) % pictures.length);
      leaving.classList.replace("is-current", "is-leaving");
      pictures[current].classList.remove("is-leaving");
      pictures[current].classList.add("is-current");
    }

    function play() {
      show(true);
      if (slides) {
        load(1);
        clearInterval(timer);
        timer = setInterval(advance, seconds * 1000);
      }
      if (video) {
        var started = video.play();
        // A browser may refuse to start a video, for example to save power.
        if (started) started.catch(function () { if (video.paused) show(false); });
      }
    }
    function pause() {
      show(false);
      clearInterval(timer);
      if (video) video.pause();
    }

    button.addEventListener("click", function () { if (playing) pause(); else play(); });
    if (video) {
      video.muted = true;
      // Reaching the end or a tab switch must not leave the button wrong.
      video.addEventListener("play", function () { if (!playing) show(true); });
      video.addEventListener("pause", function () { if (playing && !document.hidden) show(false); });
    }
    less.addEventListener("change", function () { if (less.matches) pause(); });
    if (less.matches) pause(); else play();
  }

  function start() { Array.prototype.forEach.call(document.querySelectorAll(".studiora-background-media"), setup); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
