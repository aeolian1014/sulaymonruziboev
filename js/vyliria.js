/* ==========================================================================
   VYLIRIA — Audio player for "The Lights Are Still On" + reactive visualizer
   Uses assets/audio/lights-are-still-on.mp3 (preload="none" so page stays light).
   ========================================================================== */
(function () {
  'use strict';

  var audio = document.getElementById('v-audio');
  var playBtn = document.getElementById('v-play');
  var playLabel = document.getElementById('v-play-label');
  var disc = document.getElementById('v-disc');
  var arm = document.getElementById('v-arm');
  var canvas = document.getElementById('v-viz');
  var seek = document.getElementById('v-seek');
  var seekFill = document.getElementById('v-seek-fill');
  var timeEl = document.getElementById('v-time');

  var ctx = null;
  var analyser = null;
  var analyserReady = false;
  var playing = false;

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function initAnalyser() {
    if (analyserReady || !audio) return;
    analyserReady = true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      var src = ctx.createMediaElementSource(audio);
      src.connect(analyser);
      analyser.connect(ctx.destination);
    } catch (e) {
      // On file:// or restricted origins, audio still plays normally with fallback viz
      analyser = null;
    }
  }

  function setPlayingState(on) {
    playing = on;
    if (disc) disc.classList.toggle('is-playing', on);
    if (arm) arm.classList.toggle('is-playing', on);
    if (playBtn) {
      playBtn.classList.toggle('is-playing', on);
      playBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    if (playLabel) playLabel.textContent = on ? 'Pause track' : 'Play "The Lights Are Still On"';
  }

  if (playBtn && audio) {
    playBtn.addEventListener('click', function () {
      initAnalyser();
      if (ctx && ctx.state === 'suspended') ctx.resume();
      if (audio.paused) {
        audio.play().then(function () {
          setPlayingState(true);
        }).catch(function () {
          setPlayingState(false);
        });
      } else {
        audio.pause();
        setPlayingState(false);
      }
    });

    audio.addEventListener('timeupdate', function () {
      var cur = audio.currentTime || 0;
      var dur = audio.duration || 0;
      if (seekFill && dur > 0) {
        seekFill.style.width = ((cur / dur) * 100).toFixed(2) + '%';
      }
      if (timeEl) {
        timeEl.textContent = fmt(cur) + ' / ' + (dur > 0 ? fmt(dur) : '--:--');
      }
    });

    audio.addEventListener('ended', function () {
      setPlayingState(false);
      if (seekFill) seekFill.style.width = '0%';
    });
  }

  if (seek && audio) {
    seek.addEventListener('click', function (e) {
      if (!audio.duration) return;
      var rect = seek.getBoundingClientRect();
      var pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      audio.currentTime = pct * audio.duration;
    });
  }

  // Reactive bar visualizer
  if (canvas) {
    var g2 = canvas.getContext('2d');
    var bins = new Uint8Array(32);
    var phase = 0;

    function draw() {
      var w = canvas.width = canvas.clientWidth * (window.devicePixelRatio || 1);
      var h = canvas.height = canvas.clientHeight * (window.devicePixelRatio || 1);
      g2.clearRect(0, 0, w, h);

      var useReal = playing && analyser;
      if (useReal) {
        analyser.getByteFrequencyData(bins);
      } else {
        phase += playing ? 0.12 : 0.03;
      }

      var count = 28;
      var gap = w / count;
      var barW = Math.max(3, gap * 0.48);

      for (var i = 0; i < count; i++) {
        var val;
        if (useReal) {
          val = bins[i] / 255;
        } else if (playing) {
          val = 0.34 + 0.28 * Math.sin(phase + i * 0.55) + 0.16 * Math.cos(phase * 1.7 - i * 0.3);
        } else {
          val = 0.12 + 0.08 * Math.sin(phase + i * 0.35);
        }
        var bh = Math.max(4, Math.min(1, val) * (h * 0.8));
        var x = i * gap + (gap - barW) / 2;
        var y = (h - bh) / 2;

        var grad = g2.createLinearGradient(0, y, 0, y + bh);
        grad.addColorStop(0, '#f7c979');
        grad.addColorStop(1, '#c86428');
        g2.fillStyle = grad;
        g2.beginPath();
        g2.roundRect(x, y, barW, bh, barW / 2);
        g2.fill();
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }
})();
