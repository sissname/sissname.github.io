'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const join = (...parts) => parts.filter(Boolean).join(' · ');
const pad = n => String(n).padStart(2, '0');
const time = s => pad(Math.floor(s / 60)) + ':' + pad(Math.floor(s % 60));
const workDialog = $('#workDialog');
const gameDialog = $('#gameDialog');
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
let catalog, section, descending = false;

function protect(doc) {
  for (const type of ['contextmenu', 'dragstart']) {
    doc.addEventListener(type, e => e.preventDefault(), true);
  }
  doc.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') e.preventDefault();
  }, true);
}
protect(document);

function picture(src, alt = '', lazy = false) {
  const box = el('span', null, 'protected-media');
  const img = el('img');
  img.alt = alt;
  img.draggable = false;
  if (lazy) img.loading = 'lazy';
  img.src = src;
  box.append(img, el('span', null, 'media-shield'));
  return box;
}
function silentVideo() {
  const video = el('video');
  video.draggable = false;
  video.setAttribute('controlslist', 'nodownload noplaybackrate noremoteplayback');
  video.setAttribute('disablepictureinpicture', '');
  video.muted = video.defaultMuted = video.loop = video.playsInline = true;
  video.preload = 'none';
  video.onplaying = () => video.classList.add('visible');
  return video;
}

function select(group, value) {
  for (const button of $$(group + ' button')) {
    button.setAttribute('aria-pressed', button.dataset.value === value);
  }
}
function onSelect(group, handler) {
  $(group).onclick = event => {
    const choice = event.target.closest('[data-value]');
    if (choice && choice.getAttribute('aria-pressed') !== 'true') handler(choice.dataset.value);
  };
}

select('#theme', document.documentElement.dataset.theme);
onSelect('#theme', theme => {
  document.documentElement.dataset.theme = theme;
  select('#theme', theme);
  try { localStorage.setItem('theme', theme); } catch {}
});
onSelect('#sort', value => {
  descending = value === 'desc';
  select('#sort', value);
  renderGallery();
});

function unload(media) {
  media.pause();
  media.removeAttribute('src');
  media.removeAttribute('poster');
  media.load();
}
function play(media) {
  media.play().catch(error => {
    if (error.name === 'NotAllowedError' && media === active) syncPlayer();
  });
}
let preview, previewCard, previewTimer, works, workIndex, filter = 'all';
onSelect('#years', value => {
  filter = value;
  renderGallery();
});
function stopPreview() {
  clearTimeout(previewTimer);
  if (previewCard) {
    previewCard.classList.remove('previewing');
    previewCard = null;
  }
  if (!preview) return;
  const vid = preview.querySelector('video');
  preview.remove();
  if (vid) unload(vid);
  preview = null;
}
function addPreview(card, box, item) {
  box.onpointerenter = e => {
    if (e.pointerType === 'touch' || !matchMedia('(any-pointer: fine)').matches ||
        document.hidden || $('dialog[open]')) return;
    stopPreview();
    previewTimer = setTimeout(() => {
      const rect = box.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const pw = item.previewWidth || item.width || 16;
      const ph = item.previewHeight || item.height || 9;
      const ratio = pw / ph;

      let sw, sh;
      if (ratio >= 1.35) {
        sw = Math.min(Math.round(rect.width * 1.34), innerWidth - 28);
        sh = Math.round(sw / ratio);
      } else if (ratio >= 0.92) {
        sw = Math.min(Math.round(rect.width * 1.06), innerWidth - 28);
        sh = Math.round(sw / ratio);
      } else if (ratio >= 0.72) {
        sh = Math.round(rect.height * 1.01);
        sw = Math.round(sh * ratio);
      } else {
        sh = Math.round(rect.height * 1.02);
        sw = Math.round(sh * ratio);
      }

      let leftPx = (rect.left - cardRect.left) + (rect.width - sw) / 2;
      const absLeft = cardRect.left + leftPx;
      if (absLeft < 14) leftPx += (14 - absLeft);
      else if (absLeft + sw > innerWidth - 14) leftPx -= (absLeft + sw - (innerWidth - 14));
      const topPx = (rect.top - cardRect.top) + (rect.height - sh) / 2;

      const stage = el('span', null, 'preview-stage');
      stage.style.width = sw + 'px';
      stage.style.height = sh + 'px';
      stage.style.left = Math.round(leftPx) + 'px';
      stage.style.top = Math.round(topPx) + 'px';

      const video = silentVideo();
      video.src = item.previewVideo || item.video;
      video.onplaying = () => {
        video.classList.add('visible');
        stage.classList.add('visible');
        card.classList.add('previewing');
      };

      stage.append(video);
      card.append(stage);
      preview = stage;
      previewCard = card;
      play(video);
    }, 160);
  };
  box.onpointerleave = stopPreview;
}
function renderGallery() {
  stopPreview();
  const items = catalog.commercial.filter(item => filter === 'all' || item.year === filter)
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  if (descending) items.reverse();
  works = items;
  $('#years button').textContent = '全部 ' + catalog.commercial.length;
  select('#years', filter);
  $('#grid').replaceChildren();
  let year, tiles;
  items.forEach((item, index) => {
    if (item.year !== year) {
      year = item.year;
      const chapter = el('section');
      tiles = el('div', null, 'tiles');
      chapter.append(el('h2', year), tiles);
      $('#grid').append(chapter);
    }
    const card = el('button', null, 'card');
    card.setAttribute('aria-haspopup', 'dialog');
    const box = picture(item.cover3x4, '', index >= 6);
    const title = el('span', null, 'title');
    const split = item.title.lastIndexOf(' · ');
    if (split > 0 && item.title.length - split <= 10) {
      title.append(el('span', item.title.slice(0, split)), item.title.slice(split));
    } else title.textContent = item.title;
    const caption = el('span', null, 'meta');
    caption.append(el('span', item.brand), el('span', join(item.date, item.durationLabel)));
    card.append(box, title, caption);
    addPreview(card, box, item);
    card.onclick = () => {
      history.pushState({ fromGallery: true }, '', '#work/' + encodeURIComponent(item.id));
      openWork(item);
    };
    tiles.append(card);
  });
}

for (const dialog of $$('dialog')) {
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  if (!('closedBy' in dialog)) {
    const outside = event => {
      const r = dialog.getBoundingClientRect();
      return event.target === dialog && (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom);
    };
    let startedOutside;
    dialog.onpointerdown = event => { startedOutside = outside(event); };
    dialog.onclick = event => {
      if (startedOutside && outside(event)) dialog.close();
    };
  }
}

function showFilm(item, player, bar, onEpisode) {
  const episodes = item.episodes?.length ? item.episodes : [item];
  bar.replaceChildren();
  function switchTo(ep) {
    player.pause();
    player.muted = false;
    player.style.aspectRatio = ep.width + ' / ' + ep.height;
    player.poster = ep.nativePoster || ep.poster || item.thumb;
    player.src = ep.video;
    [...bar.children].forEach((button, n) => button.setAttribute('aria-pressed', episodes[n] === ep));
    onEpisode(ep);
    play(player);
  }
  if (episodes.length > 1) for (const ep of episodes) {
    const button = el('button', ep.label);
    button.onclick = () => switchTo(ep);
    bar.append(button);
  }
  switchTo(episodes.find(ep => ep.video === item.video) || episodes[0]);
}
function stepWork(delta) {
  const item = works[(workIndex + delta + works.length) % works.length];
  history.replaceState(history.state, '', '#work/' + encodeURIComponent(item.id));
  openWork(item);
}
$('#workPrev').onclick = () => stepWork(-1);
$('#workNext').onclick = () => stepWork(1);
workDialog.addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  stepWork(e.key === 'ArrowLeft' ? -1 : 1);
}, true);
function openWork(item) {
  if (!works.includes(item)) {
    filter = 'all';
    renderGallery();
  }
  workIndex = works.indexOf(item);
  document.title = item.title + ' · SHANSHAN';
  stopPreview();
  pauseMusic();
  $('#workTitle').textContent = item.title;
  $('#workSummary').textContent = item.summary;
  if (!workDialog.open) workDialog.showModal();
  workDialog.scrollTop = 0;
  showFilm(item, $('#screen'), $('#episodes'), ep => {
    $('#workMeta').textContent = join(item.brand, item.date, ep.durationLabel);
  });
}
workDialog.onclose = () => {
  if (workDialog.open) return;
  unload($('#screen'));
  if (location.hash.startsWith('#work/')) {
    if (history.state?.fromGallery) history.back();
    else history.replaceState(null, '', '#commercial');
    document.title = '商业案例 · SHANSHAN';
  }
};

const viewport = $('#viewport'), plane = $('#plane');
let pieces = [], columns, worldW, mobileLayout;
let x = 0, y = 0, vx = 0, vy = 0, drag, frame = 0, lastFrame, resumeAt, cruise;
let glow = 0, glowSide;
const jitter = i => Math.sin(i * 93.71 + 11.5) * .5 + .5;
const wrap = (d, size) => d - size * Math.round(d / size);

function layoutPlane() {
  mobileLayout = innerWidth < 760;
  const count = 13;
  // Slots are (column, row) relative to the camera. Mix stills and clips.
  const slots = [[0,0],[-1,0],[1,0],[0,1],[-1,-1],[1,-1],[2,0],[-2,0],
    [0,-1],[1,1],[-1,1],[2,-1],[-2,1],[-2,-1],[2,1],[3,0],[-3,0],[0,2]];
  const rest = pieces.filter(p => p.item.heroRank > slots.length);
  const heroes = new Map(pieces.filter(p => p.item.heroRank <= slots.length).map(p => [p.item.heroRank, p]));
  columns = Array.from({length: count}, (_, i) => {
    const index = i - 6;
    const items = Array(13 + (i % 2));
    slots.forEach(([col, row], rank) => {
      if (col === index) items[6 + row] = heroes.get(rank + 1);
    });
    let width = 0, height = 0;
    for (let r = 0; r < items.length; r++) {
      const p = items[r] ||= rest.shift();
      const hero = p.item.heroRank <= slots.length;
      const variation = jitter(p.index);
      p.w = Math.round(mobileLayout ? (hero ? 184 : 168) + variation * (hero ? 20 : 36)
        : (hero ? 296 : 256) + variation * (hero ? 52 : 80));
      p.h = Math.round(p.w * p.item.height / p.item.width);
      p.y = height + p.h / 2;
      width = Math.max(width, p.w);
      height += p.h + 56 + jitter(p.index + 13) * 20;
    }
    const offset = index ? (jitter(i + 6) - .5) * (mobileLayout ? 112 : 208) : 0;
    const center = items[6].y - offset;
    for (const p of items) p.y -= center;
    return {items, width, height, drift: 0, pos: 0, speed: 0, tilt: 0,
      rate: (i % 2 ? 15 : -11) * (.9 + jitter(i) * .2)};
  });
  // Sum half-widths across every seam, including the last-to-first gap.
  worldW = 0;
  for (const [i, col] of columns.entries()) {
    col.x = worldW + col.width / 2;
    worldW += col.width + 58 + jitter(i + 17) * 18;
  }
  const origin = columns[6].x + (mobileLayout ? 128 : 0);
  for (const col of columns) col.x -= origin;
  x = y = 0;
}

function initCreations() {
  pieces = catalog.creations.map((item, index) => ({item, index, nodes: []}));
  layoutPlane();
}

// Blit decoded frames independently. With multiple visible video layers Edge
// otherwise schedules the entire camera at the clips' 30 Hz cadence.
function showClip(node, src) {
  const video = node.clip;
  video.src = src;
  play(video);
  if (!video.requestVideoFrameCallback) return;
  const canvas = el('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const draw = () => {
    if (!video.hasAttribute('src')) return;
    if (!canvas.isConnected) {
      canvas.width = Math.min(video.videoWidth, Math.ceil(node.offsetWidth * 2));
      canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth);
      node.append(canvas);
      video.style.opacity = 0;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    node.callback = video.requestVideoFrameCallback(draw);
  };
  node.callback = video.requestVideoFrameCallback(draw);
}
function hideClip(node) {
  const video = node.clip;
  if (node.callback != null) video.cancelVideoFrameCallback(node.callback);
  node.querySelector('canvas')?.remove();
  video.classList.remove('visible');
  unload(video);
}

function place(p, index, left, top, angle, visible) {
  let node = p.nodes[index];
  if (!node) {
    node = picture(p.item.thumb);
    node.classList.add('piece');
    node.dataset.rank = p.item.heroRank;
    node.style.width = p.w + 'px';
    node.style.height = p.h + 'px';
    if (p.item.kind === 'video') {
      node.clip = silentVideo();
      node.append(node.clip);
    }
    p.nodes[index] = node;
    plane.append(node);
  }
  node.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0) rotateZ(' + angle + 'deg)';
  const clip = node.clip;
  if (!clip || visible === clip.hasAttribute('src')) return;
  if (visible) {
    showClip(node, p.item.video);
  } else {
    hideClip(node);
  }
}

function trim(p, count) {
  while (p.nodes.length > count) {
    const node = p.nodes.pop();
    if (node.clip?.hasAttribute('src')) hideClip(node);
    node.remove();
  }
}

function paint() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  for (const col of columns) {
    // Match the spring to the whole stream so its vertical gaps never change.
    const center = w / 2 + wrap(col.x + x, worldW);
    for (const p of col.items) {
      let n = 0;
      for (let cx = center - Math.floor((center + p.w / 2 + 160) / worldW) * worldW;
           cx < w + p.w / 2 + 160; cx += worldW) {
        const edge = clamp((Math.abs(cx - w / 2) / w - .35) / .15, 0, 1);
        const angle = clamp(col.tilt * (.82 + .18 * jitter(p.index)) +
          Math.sign(cx - w / 2) * -1.2 * edge, -1.8, 1.8);
        const cy = h / 2 + p.y + col.pos + col.drift + 22 * edge ** 2;
        const left = cx - p.w / 2;
        const top = cy - p.h / 2;
        for (let t = top - Math.floor((top + p.h + 160) / col.height) * col.height;
             t < h + 160; t += col.height) {
          const visible = left < w && left + p.w > 0 && t < h && t + p.h > 0;
          place(p, n++, left, t, angle, visible);
        }
      }
      trim(p, n);
    }
  }
}

function animate(now) {
  if (mobileLayout !== (innerWidth < 760)) {
    pieces.forEach(p => trim(p, 0));
    layoutPlane();
    vx = vy = 0;
  }
  const dt = clamp((now - lastFrame) / 1000, 0, .06);
  lastFrame = now;
  const idle = !drag && now >= resumeAt;
  cruise = idle ? 1 - (1 - cruise) * Math.exp(-3 * dt) : 0;
  if (!drag) {
    const decay = Math.exp(-7 * dt);
    x += vx * (1 - decay) / 7;
    y += vy * (1 - decay) / 7;
    vx *= decay;
    vy *= decay;
  }
  x = wrap(x + 7 * cruise * dt, worldW);
  for (const col of columns) {
    col.drift = wrap(col.drift + col.rate * cruise * dt, col.height);
    // Small integration steps keep the damped Hooke spring stable on slow frames.
    for (let remain = dt; remain > 0; remain -= 1 / 120) {
      const step = Math.min(remain, 1 / 120);
      col.speed += (140 * (y - col.pos) - 17 * col.speed) * step;
      col.pos += col.speed * step;
    }
    const tilt = clamp((col.speed + vy * .32 - vx * .4) / 680, -1.8, 1.8);
    col.tilt += (tilt - col.tilt) * (1 - Math.exp(-12 * dt));
  }
  if (glow) {
    glow *= Math.exp(-4.6 * dt);
    if (glow < .002) glow = 0;
    viewport.style.setProperty(glowSide, glow);
  }
  paint();
  frame = requestAnimationFrame(animate);
}
function halt() {
  cancelAnimationFrame(frame);
  frame = vx = vy = glow = 0;
  drag = null;
  viewport.style.removeProperty('--left-glow');
  viewport.style.removeProperty('--right-glow');
  viewport.classList.remove('dragging');
  pieces.forEach(p => trim(p, 0));
}
function startDrift() {
  if (section !== 'creations' || document.hidden || frame) return;
  lastFrame = performance.now();
  cruise = 1;
  resumeAt = 0;
  paint();
  frame = requestAnimationFrame(animate);
}
function interrupt() {
  resumeAt = performance.now() + 1400;
  vx = vy = 0;
}
function moveField(dx, dy, pointer, speed) {
  const w = viewport.clientWidth;
  x += dx;
  y += dy;
  // Direct displacement under the pointer, then increasing spring travel outwards.
  const distance = col => Math.abs(wrap(col.x + x + w / 2 - pointer, worldW));
  const focus = columns.reduce((a, b) => distance(a) < distance(b) ? a : b);
  for (const col of columns) {
    const lanes = Math.abs(wrap(col.x - focus.x, worldW)) / (worldW / columns.length);
    col.pos += dy * Math.exp(-1.25 * lanes);
  }
  if (Math.abs(speed) > 120) {
    const left = pointer < w * .15 || (pointer <= w * .85 && dx < 0);
    const side = left ? '--left-glow' : '--right-glow';
    if (glowSide && side !== glowSide) viewport.style.removeProperty(glowSide);
    glowSide = side;
    glow = Math.min(.65, Math.abs(speed) / 3500);
  }
}
viewport.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return;
  interrupt();
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
  viewport.setPointerCapture(e.pointerId);
  viewport.classList.add('dragging');
};
viewport.onpointermove = e => {
  if (e.pointerId !== drag?.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  const speed = 1000 / Math.max(8, e.timeStamp - drag.t);
  vx = clamp(dx * speed, -3200, 3200);
  vy = clamp(dy * speed, -3200, 3200);
  moveField(dx, dy, e.clientX, vx);
  Object.assign(drag, { x: e.clientX, y: e.clientY, t: e.timeStamp });
};
viewport.onlostpointercapture = e => {
  if (drag?.id !== e.pointerId) return;
  if (e.timeStamp - drag.t > 85) vx = vy = 0;
  drag = null;
  resumeAt = performance.now() + 1400;
  viewport.classList.remove('dragging');
};
viewport.addEventListener('wheel', e => {
  e.preventDefault();
  interrupt();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientHeight : 1;
  moveField(-e.deltaX * unit, -e.deltaY * unit, e.clientX, e.deltaX * unit * 60);
}, { passive: false });
document.addEventListener('keydown', e => {
  if (section !== 'creations' || !e.key.startsWith('Arrow')) return;
  e.preventDefault();
  interrupt();
  moveField(e.key === 'ArrowLeft' ? 64 : e.key === 'ArrowRight' ? -64 : 0,
    e.key === 'ArrowUp' ? 64 : e.key === 'ArrowDown' ? -64 : 0, innerWidth / 2, 0);
});

const stage = $('#gameStage'), fullStage = $('#fullStage');
let game;
function releaseFrame(box) {
  const iframe = box.querySelector('iframe');
  if (iframe) {
    iframe.src = 'about:blank';
    iframe.remove();
  }
}
// Keep embedded game layouts usable when the physical stage is smaller than their UI.
function sizeGame(box) {
  const frame = box.querySelector('iframe');
  if (!frame || !box.clientWidth || !box.clientHeight) return;
  const portrait = frame.classList.contains('portrait');
  const aspect = portrait ? 390 / 844 : 16 / 9;
  const w = Math.min(box.clientWidth, box.clientHeight * aspect);
  const factor = Math.min(1, w / (portrait ? 390 : 1088));
  frame.style.width = w / factor + 'px';
  frame.style.height = w / factor / aspect + 'px';
  frame.style.transform = 'translate(-50%, -50%) scale(' + factor + ')';
}
const stageObserver = new ResizeObserver(entries => entries.forEach(entry => sizeGame(entry.target)));
stageObserver.observe(stage);
stageObserver.observe(fullStage);
function mount(box) {
  stopPreview();
  pauseMusic();
  const frame = el('iframe');
  frame.title = game.title;
  frame.allow = 'autoplay; fullscreen';
  frame.draggable = false;
  frame.className = game.orientation;
  frame.onload = () => {
    const doc = frame.contentDocument;
    if (!doc) return;
    protect(doc);
    if (box === fullStage) doc.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !doc.fullscreenElement) gameDialog.close();
    });
  };
  frame.src = game.entry;
  box.replaceChildren(frame);
  sizeGame(box);
}
const promo = $('#promo');
function stopGames() {
  releaseFrame(stage);
  releaseFrame(fullStage);
  if (promo.hasAttribute('src')) unload(promo);
}
function startGame() {
  stopGames();
  mount(stage);
  promo.muted = true;
  promo.poster = game.promoPoster;
  promo.src = game.promoVideo;
  $('#sound').textContent = '开启声音';
  play(promo);
}
function selectGame(index) {
  game = catalog.games[index];
  $('#gameName').textContent = $('#gameTitle').textContent = game.title;
  $('#genre').textContent = game.genre;
  $('#gameSummary').textContent = game.summary;
  select('#gameList', game.id);
}
function initGames() {
  catalog.games.forEach((entry, i) => {
    const button = el('button');
    button.dataset.value = entry.id;
    button.append(el('span', entry.indexNo, 'meta'), entry.title);
    button.onclick = () => {
      if (game === entry) return;
      selectGame(i);
      startGame();
      button.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    };
    $('#gameList').append(button);
  });
  selectGame(0);
}
$('#sound').onclick = () => {
  promo.muted = !promo.muted;
  $('#sound').textContent = promo.muted ? '开启声音' : '静音';
  if (promo.paused) play(promo);
};
$('#trial').onclick = () => {
  releaseFrame(stage);
  mount(stage);
};
$('#immersive').onclick = () => {
  stopGames();
  gameDialog.showModal();
  mount(fullStage);
};
gameDialog.onclose = () => {
  if (gameDialog.open) return;
  releaseFrame(fullStage);
  if (section === 'games' && !stage.querySelector('iframe')) startGame();
};

const audio = $('#audio');
const mv = $('#mv');
const seek = $('#seek');
const volume = $('#volume');
let active = audio, current = -1;
const playlist = [];

function pauseMusic() {
  audio.pause();
  mv.pause();
}

function syncPlayer() {
  if (current < 0) return;
  const playing = !active.paused && !active.ended;
  $('#mini').hidden = !playing;
  $('#play').classList.toggle('playing', playing);
  $('#play').setAttribute('aria-label', playing ? '暂停' : '播放');
  $('#music').classList.toggle('playing', playing);
  for (const card of $$('#deck button')) {
    const selected = active === mv && Number(card.dataset.index) === current;
    card.classList.toggle('playing', selected && playing);
    card.setAttribute('aria-pressed', selected);
    card.querySelector('.badge').textContent = selected && playing ? '正在播放' : '▶  播放 MV';
  }
  const silent = active.muted || !active.volume;
  $('#mute').setAttribute('aria-label', silent ? '取消静音' : '静音');
  $('#mute').classList.toggle('silent', silent);
  const duration = Number.isFinite(active.duration) ? active.duration : 0;
  const elapsed = active.currentTime;
  setSlider(volume, active.muted ? 0 : active.volume * 100, 100);
  setSlider(seek, elapsed, duration);
  $('#elapsed').textContent = time(elapsed);
  $('#duration').textContent = duration ? time(duration) : playlist[current].track.durationLabel;
  seek.setAttribute('aria-valuetext', $('#elapsed').textContent + ' / ' + $('#duration').textContent);
}

function choose(index, mode = 'audio', autoplay = true) {
  const { track, release } = playlist[index];
  const video = mode === 'mv' && track.hasMv === true;
  const resume = index === current && !active.ended ? active.currentTime : 0;
  const level = active.volume;
  const muted = active.muted;
  pauseMusic();
  if (current >= 0) unload(active);
  current = index;
  active = video ? mv : audio;
  active.volume = level;
  active.muted = video ? false : muted;
  if (video && !level) active.volume = 1;
  $('#musicError').textContent = '';
  $('#theater').classList.toggle('expanded', video);
  if (video) mv.poster = track.mvPoster;
  $('#theater').inert = !video;
  $('#song').textContent = $('#mini a').textContent = track.title;
  $('#credits').textContent = join(track.releaseTitle, track.lang);
  $('#words').textContent = track.lyrics.replace(/\[[^\]]+\]/g, '').replace(/—+| – /g, '……').trim();
  $('#words').scrollTop = 0;
  $$('.track').forEach((row, i) => {
    row.classList.toggle('current', i === current);
    row.querySelector('button').setAttribute('aria-pressed', i === current && !video);
    row.querySelector('.watch')?.setAttribute('aria-pressed', i === current && video);
  });
  active.src = video ? track.mv : track.audio;
  active.onloadedmetadata = () => {
    if (resume && resume < active.duration) active.currentTime = resume;
    syncPlayer();
  };
  syncPlayer();
  if (autoplay) play(active);
}
function step(delta) {
  choose((current + delta + playlist.length) % playlist.length);
}
function equalizer() {
  const bars = el('span', null, 'eq');
  bars.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 5; i++) bars.append(el('i'));
  return bars;
}
function initMusic() {
  $('.now').prepend(equalizer());
  for (const release of catalog.music.releases) {
    const list = el('section');
    list.append(el('h2', release.tracks[0].releaseTitle));
    for (const track of release.tracks) {
      const index = playlist.push({ track, release }) - 1;
      const row = el('div', null, 'track');
      const song = el('button');
      song.append(el('span', pad(track.trackNo), 'meta'), equalizer(), el('span', track.title));
      song.onclick = () => choose(index);
      row.append(song, el('span', track.lang, 'meta'));
      if (track.hasMv === true) {
        const open = () => {
          choose(index, 'mv');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
        const card = el('button');
        const still = picture(track.mvPoster);
        still.append(el('span', '▶  播放 MV', 'badge'));
        const caption = el('span', null, 'row');
        caption.append(el('span', track.title), el('span', track.durationLabel, 'meta'));
        card.dataset.index = index;
        card.append(still, caption);
        card.onclick = open;
        $('#deck').append(card);
        const watch = el('button', '▶  观看 MV', 'watch');
        watch.setAttribute('aria-label', '观看 MV · ' + track.title);
        watch.onclick = open;
        row.append(watch);
      }
      row.append(el('span', track.durationLabel, 'meta'));
      list.append(row);
    }
    $('#tracks').append(list);
  }
  if (playlist.length) choose(0, 'audio', false);
}
for (const player of [audio, mv]) {
  player.onplay = () => {
    if (player !== active || gameDialog.open || workDialog.open || section === 'games') player.pause();
    else (player === audio ? mv : audio).pause();
    syncPlayer();
  };
  player.onpause = player.ontimeupdate = player.onvolumechange = syncPlayer;
  player.onended = () => { if (player === active) step(1); };
  player.onerror = () => {
    if (player === active && player.hasAttribute('src')) $('#musicError').textContent = '此曲暂时无法播放，请重试。';
  };
}
$('#play').onclick = () => active.paused ? play(active) : active.pause();
$('#mini button').onclick = pauseMusic;
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
$('#backAudio').onclick = () => choose(current);

function setSlider(slider, value, max) {
  slider.setAttribute('aria-valuemax', Math.round(max));
  slider.setAttribute('aria-valuenow', Math.round(value));
  slider.style.setProperty('--filled', (max ? 100 * value / max : 0) + '%');
}
function bindSlider(slider, readValue, apply) {
  const pointer = e => {
    const r = slider.getBoundingClientRect();
    const fraction = clamp((e.clientX - r.left) / r.width, 0, 1);
    slider.style.setProperty('--hover', fraction * 100 + '%');
    if (slider === seek && Number.isFinite(active.duration)) {
      slider.firstElementChild.textContent = time(fraction * active.duration);
    }
    if (slider.hasPointerCapture(e.pointerId)) {
      apply(fraction);
      syncPlayer();
    }
  };
  slider.onpointerdown = e => {
    if (!e.isPrimary || e.button) return;
    slider.setPointerCapture(e.pointerId);
    slider.classList.add('scrubbing');
    pointer(e);
  };
  slider.onpointerenter = pointer;
  slider.onpointermove = slider.onpointerup = pointer;
  slider.onlostpointercapture = () => slider.classList.remove('scrubbing');
  slider.onkeydown = e => {
    const step = slider === seek ? 5 / active.duration : .05;
    const delta = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, Home: -1, End: 1 }[e.key];
    if (delta == null) return;
    e.preventDefault();
    apply(clamp(readValue() + delta, 0, 1));
    syncPlayer();
  };
}
bindSlider(seek, () => active.currentTime / active.duration, value => {
  if (Number.isFinite(active.duration)) active.currentTime = value * active.duration;
});
bindSlider(volume, () => active.muted ? 0 : active.volume, value => {
  active.muted = false;
  active.volume = value;
});

$('#mute').onclick = () => {
  if (!active.volume) { active.volume = 1; active.muted = false; }
  else active.muted = !active.muted;
};

function copyButton(label, value) {
  const button = el('button', label);
  button.setAttribute('aria-live', 'polite');
  let timer;
  button.onclick = async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(value);
      button.textContent = '已复制';
    } catch {
      const field = el('textarea');
      field.value = value;
      field.style.position = 'fixed';
      button.after(field);
      field.select();
      button.textContent = document.execCommand('copy') ? '已复制' : value;
      field.remove();
      button.focus();
    }
    timer = setTimeout(() => { button.textContent = label; }, 1800);
  };
  return button;
}
function renderAbout() {
  const info = catalog.about;
  const profile = el('div', null, 'profile');
  const intro = el('div');
  intro.append(el('h1', info.name + ' ' + info.enName));
  info.roles.forEach(role => intro.append(el('p', role)));
  info.bio.forEach(text => intro.append(el('p', text, 'bio')));
  intro.append(el('p', join(...info.capabilities), 'fields'));
  profile.append(picture(info.portrait, info.name), intro);
  const contacts = el('div', null, 'contacts');
  for (const qr of info.qrcodes) {
    const line = el('div');
    const text = el('div');
    text.append(el('h2', qr.platform), el('p', qr.account), el('p', qr.note, 'meta'),
      copyButton(qr.copyLabel, qr.copyValue));
    line.append(picture(qr.qr, qr.platform + '二维码'), text);
    contacts.append(line);
  }
  const email = el('div', null, 'email');
  email.append(el('span', info.email.label, 'meta'), el('span', info.email.value),
    copyButton('复制邮箱', info.email.value));
  const honors = el('div', null, 'honors');
  for (const honor of info.honors) {
    const line = el('div');
    line.append(el('p', honor.award), el('p', honor.detail, 'meta'));
    honors.append(line);
  }
  $('#about').append(profile, contacts, email, el('h2', '代表奖项与入选'), honors);
}

const links = $$('nav a');
const init = { commercial: renderGallery, creations: initCreations, music: initMusic, games: initGames, about: renderAbout };
const ready = new Set();
function alignTab() {
  const tab = $('nav [aria-current]');
  if (!tab) return;
  const nav = tab.parentElement;
  nav.style.setProperty('--tab-left', tab.offsetLeft + 'px');
  nav.style.setProperty('--tab-width', tab.offsetWidth + 'px');
}
new ResizeObserver(alignTab).observe($('nav'));
function navigate() {
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      links.some(a => a.hash === location.hash && !a.hasAttribute('aria-current'))) {
    document.startViewTransition(route);
  } else route();
}
function route() {
  const hash = location.hash.slice(1);
  const work = hash.startsWith('work/') && catalog.commercial.find(item => encodeURIComponent(item.id) === hash.slice(5));
  const next = links.some(a => a.hash === '#' + hash) ? hash : 'commercial';
  if (!work && workDialog.open) workDialog.close();
  if (gameDialog.open) {
    releaseFrame(fullStage);
    gameDialog.close();
  }
  if (section !== next) {
    stopPreview();
    halt();
    if (section === 'games') stopGames();
    if (active === mv) mv.pause();
    section = next;
    links.forEach(a => a.removeAttribute('aria-current'));
    links.find(a => a.hash === '#' + section).setAttribute('aria-current', 'page');
    alignTab();
    for (const panel of $$('main > section')) panel.hidden = panel.id !== section;
    if (!ready.has(section)) {
      init[section]();
      ready.add(section);
    }
    window.scrollTo(0, 0);
    if (section === 'games') startGame();
    if (section === 'creations') {
      x = y = 0;
      for (const col of columns) col.drift = col.pos = col.speed = col.tilt = 0;
      startDrift();
    }
  }
  document.title = (work ? work.title : $('nav [aria-current]').textContent) + ' · SHANSHAN';
  if (work) openWork(work);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopPreview();
    halt();
    promo.pause();
  } else {
    startDrift();
    if (section === 'games' && !gameDialog.open) play(promo);
  }
});
window.addEventListener('pagehide', stopPreview);

async function start() {
  try {
    catalog = window.__CATALOG__;
    if (!catalog) {
      const response = await fetch('./data/catalog.json');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      catalog = await response.json();
    }
  } catch {
    $('#status').textContent = '作品目录暂时无法读取。';
    const retry = el('button', '重新加载');
    retry.onclick = () => location.reload();
    $('#status').append(retry);
    return;
  }
  $('#status').hidden = true;
  window.addEventListener('hashchange', navigate);
  route();
}
start();
