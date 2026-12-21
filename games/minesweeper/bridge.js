/* 小红书全屏小工具。由宿主注入 SDK，入口在游戏初始化前 await Bridge.init()。 */
(function () {
  'use strict';
  const key = 'duotap.v2';
  const values = Object.create(null);
  const cache = new Map();
  let version = 0, boot, writable = false, saving = false, dirty = false;
  let warning = '', authorized = false, sharing = false;
  let rankBlocked = false, nextProbe = Infinity, probeJob = null, measurement = 0;
  const storageWaiters = new Set();
  const sdk = () => window.xhs && window.xhs.miniTool;
  const supports = (min, ...methods) => version >= min && !!sdk() &&
    methods.every(method => typeof sdk()[method] === 'function');
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  function signal(name) {
    if (window.dispatchEvent && window.Event) window.dispatchEvent(new window.Event(name));
  }
  function limited(request, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('小红书接口响应超时')), ms);
      Promise.resolve(request).then(value => { clearTimeout(timer); resolve(value); },
        error => { clearTimeout(timer); reject(error); });
    });
  }
  function readVersion(options) {
    const env = options && options.miniToolEnv;
    const value = env && env.buildVersion;
    if ((typeof value !== 'number' && typeof value !== 'string') ||
        !/^[1-9]\d{6,}$/.test(String(value)) || !Number.isSafeInteger(Number(value))) return 0;
    return Math.floor(Number(value) / 1000);
  }

  function setInsets(info) {
    if (!info || !info.safeArea || !window.document) return;
    const menu = info.menuButtons || {};
    const visible = rect => rect && rect.width > 0 && rect.height > 0 && Number.isFinite(rect.bottom);
    const rects = version >= 9550 && visible(menu.capsule) ? [menu.capsule] :
      [menu.back, menu.me, menu.share].filter(visible);
    const top = rects.reduce((y, rect) => Math.max(y, rect.bottom), info.safeArea.top);
    const bottom = info.windowHeight - info.safeArea.bottom;
    const gesture = info.gestureArea;
    const left = gesture && gesture.width > 0 && gesture.height > 0 && Number.isFinite(gesture.right)
      ? Math.max(info.safeArea.left || 0, gesture.right) : info.safeArea.left;
    const right = info.windowWidth - info.safeArea.right;
    const style = window.document.documentElement.style;
    if (Number.isFinite(left)) style.setProperty('--xhs-left', Math.ceil(Math.max(0, left)) + 'px');
    if (Number.isFinite(right)) style.setProperty('--xhs-right', Math.ceil(Math.max(0, right)) + 'px');
    if (Number.isFinite(top)) style.setProperty('--xhs-top', Math.ceil(Math.max(0, top)) + 'px');
    if (Number.isFinite(bottom)) style.setProperty('--xhs-bottom', Math.ceil(Math.max(0, bottom)) + 'px');
  }
  async function measure() {
    if (!supports(9490, 'getWindowInfo')) return;
    const id = ++measurement;
    try {
      const info = await sdk().getWindowInfo();
      if (id === measurement) setInsets(info);
    } catch (error) { /* 保留 CSS 安全区 */ }
  }

  // 写入在途时仍可接收更新。上榜前另等宿主确认最后一份快照。
  const storageReady = () => writable && supports(9460, 'setStorage') && !warning;
  function resolveStorage(ok) {
    storageWaiters.forEach(resolve => resolve(ok));
    storageWaiters.clear();
  }
  async function confirmStorage() {
    if (!writable || !supports(9460, 'setStorage')) return false;
    if (!saving && !dirty) return storageReady();
    return new Promise(resolve => {
      const finish = ok => {
        clearTimeout(timer);
        storageWaiters.delete(finish);
        resolve(ok);
      };
      // 超时时不让提交继续，也不并发重写；迟到的存储回调仍按原顺序处理。
      const timer = setTimeout(() => finish(false), 3200);
      storageWaiters.add(finish);
      if (!saving) flush();
    });
  }
  function warn(text) {
    if (warning === text) return;
    warning = text;
    signal('bridge-storage');
  }
  async function restore() {
    if (!supports(9460, 'getStorage')) {
      warn('存储不可用，成绩和设置仅本次有效');
      return;
    }
    try {
      const result = await limited(sdk().getStorage({ key }), 2300);
      const data = result.data;
      if (data !== '' && data !== null) {
        if (typeof data !== 'string') throw new Error();
        const source = JSON.parse(data);
        if (!source || typeof source !== 'object' || Array.isArray(source) ||
            !Object.keys(source).every(k => typeof source[k] === 'string')) throw new Error();
        Object.keys(source).forEach(k => { if (!(k in values)) values[k] = source[k]; });
      }
      writable = supports(9460, 'setStorage');
      if (!writable) warn('暂时无法保存新成绩和设置');
      if (dirty) flush();
    } catch (error) {
      // 无法读取旧存档时，绝不能覆盖它。
      warn('存档读取失败，本次更改不会保存');
    }
  }
  async function flush() {
    if (!writable || saving || !dirty) return;
    saving = true;
    while (dirty) {
      dirty = false;
      // 单次写入在途时只保留最新快照，避免旧值后到覆盖。
      const alarm = setTimeout(() => warn('暂未确认保存，请稍后查看'), 3000);
      try {
        const result = await sdk().setStorage({ key, data: JSON.stringify(values) });
        if (!result || result.errMsg !== 'setStorage:ok') throw new Error();
        warn('');
      } catch (error) { warn('保存未确认，本次更改可能无法保留'); }
      clearTimeout(alarm);
    }
    saving = false;
    resolveStorage(storageReady());
  }
  function write(k, v) {
    const text = String(v);
    if (values[k] === text && !warning) return;
    values[k] = text;
    dirty = true;
    Promise.resolve().then(flush);
  }

  const rankingSDK = () => !rankBlocked && supports(9510, 'getMyRank', 'getRankList', 'submitScore');
  const canRank = () => authorized && rankingSDK();
  function authorize(value) {
    if (!value) cache.clear();
    if (authorized === value) return;
    authorized = value;
    signal('bridge-rank');
  }
  const validScore = score => Number.isFinite(score) && Math.abs(score) <= 1000000;
  function check(board, period) {
    if (!Number.isInteger(board) || board < 1 || board > 5 ||
        !['all', 'month', 'week', 'day'].includes(period)) throw new RangeError('榜单参数有误');
    if (!canRank()) throw new Error('排行榜未开放');
  }
  async function rankRequest(method, params) {
    for (let i = 0; ; i++) {
      if (!rankingSDK()) throw new Error('排行榜不可用');
      try {
        return await limited(sdk()[method](params), 4500);
      } catch (error) {
        const code = Number(error && error.errCode);
        if (code === 1005 || code === 10003 || code === 1006) {
          rankBlocked = true;
          nextProbe = Infinity;
          authorize(false);
        } else if (code === 2008 && (i || method === 'submitScore')) authorize(false);
        // 对写入结果不明的成绩绝不自动重发。
        if (method === 'submitScore') throw error;
        if (code === 2002 && i < 3) await delay(500 * Math.pow(2, i));
        else if ((code === 2008 || code === 2999) && !i) await delay(600);
        else throw error;
      }
    }
  }
  function myRank(result) {
    if (result && result.status === 'EXACT' && Number.isInteger(result.rank) &&
        result.rank >= 1 && result.rank <= 500 && validScore(result.score)) {
      return { status: result.status, rank: result.rank, score: result.score };
    }
    if (result && ['OVER_LIMIT', 'NO_SCORE', 'NOT_PARTICIPATING'].includes(result.status)) {
      return { status: result.status, rank: null, score: null };
    }
    throw new Error('未能获取本人排名');
  }
  async function probe() {
    if (!rankingSDK()) return false;
    nextProbe = Infinity;
    try {
      myRank(await rankRequest('getMyRank', { board: 1, period: 'all' }));
      if (!rankingSDK()) return false;
      authorize(true);
      return true;
    } catch (error) {
      authorize(false);
      const code = Number(error && error.errCode);
      // 仅允许在启动探测遇到临时故障后，由玩家打开战绩时重试。
      if (!rankBlocked && (!code || [2001, 2002, 2008, 2009, 2999].includes(code))) {
        nextProbe = Date.now() + 30000;
      }
      return false;
    }
  }
  async function retryRank() {
    if (canRank() || !rankingSDK()) return canRank();
    if (probeJob) return probeJob;
    if (Date.now() < nextProbe) return false;
    probeJob = probe();
    try { return await probeJob; } finally { probeJob = null; }
  }
  async function submit(board, score) {
    check(board, 'all');
    if (!validScore(score)) throw new RangeError('成绩超出范围');
    try {
      const result = await rankRequest('submitScore', { board, score });
      if (!result || !validScore(result.score)) throw new Error('成绩提交结果未知');
      return { score: result.score };
    } finally {
      ['all', 'month', 'week', 'day'].forEach(period => cache.delete(board + '/' + period));
    }
  }
  async function fetchRank(board, period) {
    const params = { board, period };
    const pair = await Promise.all([rankRequest('getRankList', params), rankRequest('getMyRank', params)]);
    const data = pair[0] && pair[0].data;
    if (!canRank() || !Array.isArray(data)) throw new Error('暂时无法读取榜单');
    const rows = data.map(row => {
      if (!row || !Number.isInteger(row.rank) || row.rank < 1 || row.rank > 100 ||
          !validScore(row.score)) throw new Error('榜单数据异常');
      return { rank: row.rank, score: row.score, nickname: row.nickname || '匿名玩家' };
    });
    return { rows, mine: myRank(pair[1]) };
  }
  async function list(board, period = 'all') {
    check(board, period);
    const id = board + '/' + period, now = Date.now();
    const last = cache.get(id);
    if (last && now < last.expires) return last.promise;
    // 仅在内存复用本次结果。北京时间零点以后不再展示上期榜单。
    const midnight = (Math.floor((now + 28800000) / 86400000) + 1) * 86400000 - 28800000;
    const entry = { expires: Math.min(now + 30000, midnight), promise: fetchRank(board, period) };
    cache.set(id, entry);
    const clear = () => { if (cache.get(id) === entry) cache.delete(id); };
    setTimeout(clear, entry.expires - now);
    try { return await entry.promise; } catch (error) { clear(); throw error; }
  }

  async function initialize() {
    let options = window.xhs && window.xhs.launchOptions;
    version = readVersion(options);
    if (!version && sdk() && typeof sdk().getLaunchOptions === 'function') {
      try {
        options = await limited(sdk().getLaunchOptions(), 1500);
        version = readVersion(options);
      } catch (error) { /* 版本未知时只保留内存数据 */ }
    }
    if (version >= 9490) {
      setInsets(options.miniToolEnv.windowInfo);
      measure();
      if (window.addEventListener) window.addEventListener('resize', measure);
    }
    // 等待本地存档，慢速网络下不阻塞开局。鉴权完成后另发事件。
    await Promise.all([restore(), Promise.race([probe(), delay(200)])]);
  }
  window.Bridge = {
    init: () => boot || (boot = initialize()),
    read: k => k in values ? values[k] : null,
    write, storageReady, confirmStorage, storageWarning: () => warning, canRank, retryRank, submit, list,
    canShare: () => supports(9530, 'share'),
    async share(png) {
      if (!supports(9530, 'share') || sharing) throw new Error('暂时无法分享');
      sharing = true;
      try { return await sdk().share({ type: 'image', image_resource: png }); }
      finally { sharing = false; }
    },
    canSave: () => supports(9420, 'saveImageToPhotosAlbum'),
    async save(png) {
      if (!supports(9420, 'saveImageToPhotosAlbum')) throw new Error('暂时无法保存图片');
      return sdk().saveImageToPhotosAlbum({ filePath: png });
    },
    vibrate() {
      if (!supports(9500, 'vibrateShort')) return;
      try { Promise.resolve(sdk().vibrateShort({ type: 'light' })).catch(() => {}); }
      catch (error) { /* 无触感不影响游戏 */ }
    }
  };
})();
