;(function () {
  'use strict';
  const first = 119; // 16 × 16，第 8 行第 8 列
  const ids = Array.from({length: 256}, (_, i) => i);
  const near = ids.map(i => ids.filter(j => i !== j &&
    Math.abs((i & 15) - (j & 15)) <= 1 && Math.abs((i >> 4) - (j >> 4)) <= 1));
  const pool = ids.filter(i => i !== first && !near[first].includes(i));
  const reserve = [4,13,17,20,23,24,27,30,31,33,38,53,70,71,73,76,77,82,107,114,116,124,142,146,147,153,155,180,190,203,209,212,218,220,225,231,232,233,239,255];

  // 仅用已经揭开的数字推理，0 未知，1 已开，2 标雷。
  function solvable(deck, clue, state, queue) {
    clue.fill(0);
    state.fill(0);
    for (let k = 0; k < 40; k++) {
      for (const j of near[deck[k]]) clue[j]++;
    }
    let tail = 1;
    queue[0] = first;
    state[first] = 1;
    for (let head = 0; head < tail; head++) {
      const i = queue[head];
      if (clue[i]) continue;
      for (const j of near[i]) {
        if (state[j]) continue;
        state[j] = 1;
        queue[tail++] = j;
      }
    }
    if (tail < 20 || tail > 72) return false;
    let opened = tail;
    for (let head = 0; head < tail; head++) {
      const i = queue[head];
      let left = clue[i], unknown = 0;
      for (const j of near[i]) {
        if (!state[j]) unknown++;
        if (state[j] === 2) left--;
      }
      if (!unknown || (left !== 0 && left !== unknown)) continue;
      // 已标足则其余皆安全，剩余雷数等于未知格数则其余皆为雷。
      for (const j of near[i]) {
        if (state[j]) continue;
        state[j] = left ? 2 : 1;
        if (!left) {
          if (++opened === 216) return true;
          queue[tail++] = j;
        }
        for (const k of near[j]) if (state[k] === 1 && k !== i) queue[tail++] = k;
      }
    }
    return false;
  }

  window.dailyField = function (dayString) {
    // 整数种子和固定尝试次数保证不同设备、时区和性能下的结果一致。
    let seed = Number(dayString.replace(/-/g, '')) >>> 0;
    function next() {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let x = Math.imul(seed ^ (seed >>> 15), seed | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return (x ^ (x >>> 14)) >>> 0;
    }
    const clue = new Uint8Array(256), state = new Uint8Array(256);
    const queue = new Uint8Array(256 * 9); // 每格至多一次入队，并通知至多 8 个邻格。
    for (let trial = 0; trial < 96; trial++) {
      const deck = pool.slice();
      for (let i = 0; i < 40; i++) {
        const j = i + Math.floor(next() * (deck.length - i) / 4294967296);
        const temp = deck[j];
        deck[j] = deck[i];
        deck[i] = temp;
      }
      if (solvable(deck, clue, state, queue)) {
        return {mines: deck.slice(0, 40).sort((a, b) => a - b), first};
      }
    }
    return {mines: reserve.slice(), first};
  };
})();
