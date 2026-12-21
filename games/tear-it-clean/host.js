/* 小红书全屏小工具。只使用宿主注入的能力。 */
(function () {
  'use strict';
  const key = 'peel.book.v1';
  const sdk = () => window.xhs && window.xhs.miniTool;
  const available = (min, method) => version >= min && !!sdk() && typeof sdk()[method] === 'function';
  let version = 0, boot, measureId = 0, layoutKey = '', resizeTimer;
  let value = '', readOK = false, confirmed = false, writing = false, dirty = false;
  let sharing = false, saving = false, lastBuzz = 0;
  function notify(name) {
    if (window.dispatchEvent && window.Event) window.dispatchEvent(new window.Event(name));
  }
  function timed(request, limit) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('宿主响应超时')), limit);
      Promise.resolve(request).then(v => { clearTimeout(timer); resolve(v); },
        err => { clearTimeout(timer); reject(err); });
    });
  }
  function versionOf(env) {
    const n = env && env.buildVersion;
    if ((typeof n !== 'string' && typeof n !== 'number') || !/^[1-9]\d{6,}$/.test(String(n))) return 0;
    return Number.isSafeInteger(+n) ? Math.floor(+n / 1000) : 0;
  }

  function insets(info) {
    if (!info || !info.safeArea || !window.document) return;
    const w = info.windowWidth, h = info.windowHeight;
    const safe = info.safeArea, g = info.gestureArea, m = info.menuButtons || {};
    const exists = r => r && r.width > 0 && r.height > 0 && Number.isFinite(r.bottom);
    const rects = version >= 9550 && exists(m.capsule) ? [m.capsule] : [m.back, m.me, m.share].filter(exists);
    const t = rects.reduce((v, r) => Math.max(v, r.bottom), safe.top);
    const l = Math.max(safe.left || 0, g && g.width > 0 && g.height > 0 && Number.isFinite(g.right) ? g.right : 0);
    const edges = [t, w - safe.right, h - safe.bottom, l];
    if (!edges.every(Number.isFinite) || !(w > 0 && h > 0) || t >= h || l >= w) return;
    const px = edges.map(d => Math.max(0, Math.ceil(d)) + 'px');
    if (px.join() === layoutKey) return;
    layoutKey = px.join();
    const root = window.document.documentElement.style;
    px.forEach((v, i) => root.setProperty('--safe' + 'TRBL'[i], v));
    notify('peelinsets');
  }
  async function measure() {
    if (!available(9490, 'getWindowInfo')) return;
    const id = ++measureId;
    try {
      const info = await timed(sdk().getWindowInfo(), 480);
      if (id === measureId) insets(info);
    } catch (err) { /* 保留启动快照或 CSS 安全区 */ }
  }
  function refresh() {
    clearTimeout(resizeTimer);
    ++measureId;
    resizeTimer = setTimeout(measure, 70);
  }
  function status(ok) {
    if (confirmed === ok) return;
    confirmed = ok;
    notify('peelstorage');
  }
  function persistent() {
    return readOK && confirmed && available(9460, 'setStorage');
  }
  async function restore() {
    if (!available(9460, 'getStorage')) return;
    try {
      const res = await timed(sdk().getStorage({key: key}), 1200);
      if (!res || (res.errMsg && res.errMsg !== 'getStorage:ok')) return;
      let cached = '';
      if (res.data !== '' && res.data !== null) {
        if (typeof res.data !== 'string') return;
        const data = JSON.parse(res.data);
        if (typeof data === 'string') cached = data;
        else if (data && typeof data === 'object') cached = res.data;
        else return;
      }
      if (!dirty) value = cached;
      readOK = true;
      status(available(9460, 'setStorage'));
      if (dirty) flush();
    } catch (err) { /* 读取未确认时不覆盖原有存档 */ }
  }
  // 只保留最近快照。承诺尚未结算时不发起第二写，避免旧快照晚到覆盖新进度。
  async function flush() {
    if (writing || !readOK || !dirty) return;
    if (!available(9460, 'setStorage')) { status(false); return; }
    writing = true;
    const timer = setTimeout(() => status(false), 2500);
    const snapshot = value;
    dirty = false;
    let ok = false;
    try {
      const res = await sdk().setStorage({key: key, data: JSON.stringify(snapshot)});
      ok = !!res && res.errMsg === 'setStorage:ok';
    } catch (err) { /* 暂存于当前会话，下次写入时重新尝试 */ }
    clearTimeout(timer);
    status(ok);
    writing = false;
    if (dirty) flush();
  }
  function write(str) {
    if (typeof str !== 'string') return;
    if (str === value && persistent() && !dirty) return;
    value = str;
    dirty = true;
    flush();
  }
  async function start() {
    // 兼容 SDK 稍晚于脚本注入的情况。即使容器不可用也允许本局游戏。
    for (let i = 0; i < 6 && !sdk(); ++i) await new Promise(resolve => setTimeout(resolve, 45));
    let env = window.xhs && window.xhs.launchOptions && window.xhs.launchOptions.miniToolEnv;
    version = versionOf(env);
    if (!version && sdk() && typeof sdk().getLaunchOptions === 'function') {
      try {
        const launch = await timed(sdk().getLaunchOptions(), 680);
        env = launch && launch.miniToolEnv;
        version = versionOf(env);
      } catch (err) { return; }
    }
    if (version >= 9490) {
      insets(env.windowInfo);
      if (window.addEventListener) window.addEventListener('resize', refresh);
      if (window.document && window.document.addEventListener) {
        window.document.addEventListener('visibilitychange', () => { if (!window.document.hidden) refresh(); });
      }
    }
    await Promise.all([restore(), measure()]);
  }
  function init() {
    if (!boot) boot = start().catch(() => { status(false); });
    return boot;
  }
  function buzz() {
    if (!available(9500, 'vibrateShort') || Date.now() - lastBuzz < 60) return;
    lastBuzz = Date.now();
    try { Promise.resolve(sdk().vibrateShort({type: 'light'})).catch(() => {}); }
    catch (err) { /* 无触感设备继续使用音效和画面 */ }
  }

  const png = d => typeof d === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(d);
  const canShare = () => available(9530, 'share');
  const unified = () => available(9560, 'saveMediaToPhotosAlbum');
  const canSave = () => unified() || available(9420, 'saveImageToPhotosAlbum');
  async function share(dataUrl) {
    if (sharing || !canShare() || !png(dataUrl)) return false;
    sharing = true;
    try {
      const result = await timed(sdk().share({type: 'image', image_resource: dataUrl}), 60000);
      // 返回成功只表示已调起流程，不表示分享送达。
      return !!result && result.errMsg === 'share:ok';
    } catch (err) { return false; }
    finally { sharing = false; }
  }
  async function save(dataUrl) {
    if (saving || !canSave() || !png(dataUrl)) return false;
    saving = true;
    try {
      if (unified()) {
        const result = await timed(sdk().saveMediaToPhotosAlbum({
          items: [{type: 'image', filePath: dataUrl}]
        }), 60000);
        const item = result && result.results && result.results[0];
        return !!item && item.errCode === 0 && result.errMsg === 'saveMediaToPhotosAlbum:ok';
      }
      const result = await timed(sdk().saveImageToPhotosAlbum({filePath: dataUrl}), 60000);
      return !!result && result.errMsg === 'saveImageToPhotosAlbum:ok';
    } catch (err) { return false; }
    finally { saving = false; }
  }
  window.PeelHost = {init, read: () => value, write, persistent, buzz, canShare, share, canSave, save};
})();
