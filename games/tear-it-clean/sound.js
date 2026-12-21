/* 撕个干净！｜纸张、胶层与揭下时的回响。音色在本地生成，拖动时从不同位置取样。 */
(function () {
  'use strict';
  var ac = null, bus = null, sounds = {}, active = [], enabled = true, asleep = true;
  var last = -1, distance = 0, material = 0, salt = 36179;
  var rate = 24000, tau = Math.PI * 2;
  var mn = Math.min, mx = Math.max, ab = Math.abs, im = Math.imul, sn = Math.sin;

  function rand() {
    salt = (im(salt, 1664525) + 1013904223) >>> 0;
    return salt / 4294967296;
  }
  function group(type) { return mn(2, mx(0, (type | 0) >> 2)); }
  function follow(request) {
    if (request && typeof request.catch === 'function') request.catch(function () {});
  }

  // 每个音色只合成一次。音源共用小尺寸单声道缓冲区。
  function sample(key, seconds, peak, draw) {
    if (sounds[key]) return sounds[key];
    var buffer = ac.createBuffer(1, Math.ceil(seconds * rate), rate);
    var a = buffer.getChannelData(0), n = a.length, max = 0.0001, i;
    draw(a);
    for (i = 0; i < n; i++) {
      a[i] *= mn(1, i / 9, (n - 1 - i) / 140);
      max = mx(max, ab(a[i]));
    }
    for (i = 0; i < n; i++) a[i] *= peak / max;
    sounds[key] = buffer;
    return buffer;
  }

  // 纸纤维持续摩擦，其间不规则地释放一小束胶粒。布基偏厚、亮膜偏脆。
  function strip(m) {
    return sample('strip' + m, 0.88, 0.49, function (a) {
      var damp = [0.966, 0.978, 0.95][m], tone = [0.54, 0.34, 0.69][m];
      var gap = [165, 215, 110][m], body = [0.58, 0.83, 0.27][m];
      var edge = 0, mid = 0, low = 0, pressure = 0, fiber = 0, next = 0, tick = 0;
      for (var i = 0; i < a.length; i++) {
        var n = rand() * 2 - 1;
        if (i >= next) {
          pressure = 0.24 + 0.85 * rand();
          next = i + 19 + Math.floor(gap * rand() * (0.45 + 2.6 * rand()));
          tick = (rand() > 0.5 ? 1 : -1) * pressure;
        }
        pressure *= damp;
        fiber += (pressure - fiber) * 0.18;
        if (rand() < fiber * 0.082) tick += (rand() - 0.5) * fiber;
        edge += tone * (n + 2.4 * tick - edge);
        mid += 0.19 * (edge - mid);
        low += 0.056 * (mid - low);
        tick *= 0.69;
        var v = (edge - mid) * (0.13 + fiber) + body * (mid - low) * (0.19 + 1.36 * fiber);
        a[i] = v / (1 + 1.3 * ab(v));
      }
    });
  }
  // 短促的有色噪声，加上紧绷胶带松开时降调的纸面共振。
  function snap(a, at, amp, freq, fall, width, grain) {
    var phase = 0, mid = 0, edge = 0, lo = 0, env = 1, bend = 1;
    var begin = Math.round(at * rate), end = mn(begin + 5 * width * rate, a.length);
    var decay = Math.exp(-1 / (width * rate));
    for (var i = begin; i < end; i++) {
      var noise = rand() * 2 - 1;
      edge += 0.60 * (noise - edge);
      mid += 0.20 * (edge - mid);
      lo += 0.049 * (mid - lo);
      phase += freq * tau / rate * (fall + (1 - fall) * bend);
      var skin = sn(phase) + 0.22 * sn(phase * 2.17);
      var paper = 1.3 * (mid - lo) + (edge - mid) * bend;
      a[i] += amp * env * mn(1, (i - begin) / 16) * (skin + grain * paper);
      env *= decay;
      bend *= decay * decay;
    }
  }
  function gesture(k) {
    return sample(k, k === 'block' ? 0.195 : 0.137, 0.7, function (a) {
      if (k === 'grab') {
        snap(a, 0, 0.5, 350, 0.6, 0.012, 3.4);
        snap(a, 0.014, 0.22, 720, 0.7, 0.011, 4.2);
      } else if (k === 'pop') {
        snap(a, 0, 0.25, 880, 0.67, 0.009, 4.5);
        snap(a, 0.008, 0.9, 515, 0.41, 0.023, 1.6);
        snap(a, 0.038, 0.19, 330, 0.74, 0.015, 3.5);
      } else if (k === 'drop') {
        snap(a, 0, 0.81, 387, 0.56, 0.018, 1.9);
        snap(a, 0.046, 0.39, 299, 0.59, 0.016, 2.55);
      } else if (k === 'block') {
        snap(a, 0, 0.90, 320, 0.51, 0.033, 0.67);
        snap(a, 0.068, 0.60, 255, 0.62, 0.025, 0.58);
      } else snap(a, 0, 1, 640, 0.7, 0.008, 1.5);
    });
  }
  function victory() {
    return sample('fanfare', 0.98, 0.45, function (a) {
      [523.25, 659.26, 783.99, 1046.50].forEach(function (freq, k) {
        var on = Math.floor(rate * [0, 0.082, 0.164, 0.286][k]);
        var e = 1, d = Math.exp(-1 / (rate * (k === 3 ? 0.155 : 0.106)));
        var p = 0, dp = tau * freq / rate;
        for (var i = on; i < a.length && e > 0.002; i++) {
          var t = mn(1, (i - on) / 87);
          a[i] += t * e * (0.73 * sn(p) + 0.25 * sn(p * 0.501) +
            0.17 * e * sn(p * 2.013) + 0.064 * e * e * sn(p * 3.92));
          p += dp;
          e *= d;
        }
      });
    });
  }

  function forget(v) {
    var i = active.indexOf(v);
    if (i >= 0) active.splice(i, 1);
    try { v.source.disconnect(); v.volume.disconnect(); } catch (err) {}
  }
  function clear() {
    last = -1;
    distance = 0;
    while (active.length) {
      var v = active[0];
      try { v.source.stop(); } catch (err) {}
      forget(v);
    }
  }
  function play(buf, gain, speed, span, delay) {
    if (active.length >= 12) return;
    var s = ac.createBufferSource(), v = ac.createGain(), t = ac.currentTime + (delay || 0);
    s.buffer = buf;
    s.playbackRate.value = speed;
    var start = 0;
    if (span) {
      start = rand() * mx(0, buf.duration - span * speed - 0.01);
      v.gain.setValueAtTime(0, t);
      v.gain.linearRampToValueAtTime(gain, t + 0.0035);
      v.gain.setValueAtTime(gain * 0.91, t + span * 0.38);
      v.gain.linearRampToValueAtTime(0, t + span);
    } else v.gain.value = gain;
    s.connect(v); v.connect(bus);
    var voice = {source:s, volume:v};
    s.onended = function () { forget(voice); };
    s.start(t, start);
    active.push(voice);
    if (span) s.stop(t + span + 0.001);
  }
  function wake() {
    if (!enabled) return;
    try {
      if (!ac || ac.state === 'closed') {
        var Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        clear(); sounds = {};
        ac = new Audio();
        bus = ac.createGain();
        bus.gain.value = 0.86;
        bus.connect(ac.destination);
      }
      if ((asleep || ac.state !== 'running') && ac.resume) follow(ac.resume());
      asleep = false;
    } catch (err) { asleep = true; }
  }
  function sleep() {
    if (asleep) return;
    asleep = true;
    clear();
    try { if (ac && ac.suspend) follow(ac.suspend()); } catch (err) {}
  }
  function safe(fn) {
    return function () {
      if (!enabled || asleep || !ac || ac.state === 'closed') return;
      try { fn.apply(null, arguments); } catch (err) {}
    };
  }
  window.PeelSound = {
    enable: function (on) {
      var was = enabled;
      enabled = !!on;
      if (!enabled) sleep(); else if (!was) wake();
    },
    wake: wake,
    sleep: sleep,
    touch: safe(function (type) {
      material = group(type);
      last = -1; distance = 0;
      play(gesture('grab'), 0.60, [1, 0.81, 1.16][material] + rand() * 0.07);
      strip(material);
    }),
    drag: safe(function (type, delta, velocity) {
      if (!(delta > 0)) return;
      var t = ac.currentTime, v = mn(1, mx(0, velocity || 0) / 1.22);
      material = group(type);
      distance += delta;
      if (t - last < 0.046 - 0.018 * v || (distance < 0.75 && t - last < 0.088)) return;
      var rateScale = 0.75 + 0.44 * v + rand() * 0.12;
      var boost = mn(1, distance / 22);
      var amp = 0.35 + 0.34 * v + 0.26 * boost;
      play(strip(material), amp, rateScale, 0.043 + 0.028 * boost + 0.010 * v);
      distance = 0; last = t;
    }),
    release: safe(function () { play(gesture('drop'), 0.51, 0.95 + rand() * 0.1); }),
    block: safe(function () { play(gesture('block'), 0.49, 0.96 + rand() * 0.07); }),
    pop: safe(function (type) {
      var m = type == null ? material : group(type);
      play(gesture('pop'), 0.78, [0.97, 0.82, 1.14][m] + rand() * 0.055);
    }),
    win: safe(function () { play(victory(), 0.88, 1, 0, 0.075); }),
    click: safe(function () { play(gesture('key'), 0.33, 0.96 + rand() * 0.10); })
  };
}());
