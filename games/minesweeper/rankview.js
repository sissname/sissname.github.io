(function () {
  'use strict';
  let view, request = 0, lastPeriod = 'all';
  function bind() {
    const get = id => document.getElementById(id);
    const ui = {
      panel: get('publicPanel'), type: get('rankType'), period: get('period'),
      status: get('rankStatus'), retry: get('retry'), rows: get('ranking'), note: get('rankNote')
    };
    const reload = () => rankView(ui.type.value, ui.period.value);
    ui.type.addEventListener('change', () => rankView(ui.type.value, lastPeriod));
    ui.period.addEventListener('change', reload);
    ui.retry.addEventListener('click', reload);
    return ui;
  }
  function format(board, score) {
    return board === 5 ? String(score) + ' 局' : Math.abs(score).toFixed(2) + ' 秒';
  }
  function describe(board, mine) {
    switch (mine.status) {
      case 'EXACT': return '我排第 ' + mine.rank + ' 名 · ' + format(board, mine.score);
      case 'OVER_LIMIT': return '我的排名 500+';
      case 'NO_SCORE': return '我在这个榜单还没有成绩';
      case 'NOT_PARTICIPATING': return '我还没参与排名';
      default: throw new Error('排名状态异常');
    }
  }
  function render(ui, board, result) {
    const mine = describe(board, result.mine);
    const fragment = document.createDocumentFragment();
    result.rows.forEach(row => {
      const line = document.createElement('div');
      line.className = 'row list';
      [row.rank, row.nickname || '匿名玩家', format(board, row.score)].forEach((value, i) => {
        const cell = document.createElement('span');
        cell.textContent = String(value);
        if (i === 1) cell.dir = 'auto';
        line.appendChild(cell);
      });
      if (result.mine.status === 'EXACT' && result.mine.rank === row.rank) {
        line.setAttribute('aria-current', 'true');
        line.style.fontWeight = 'bold';
      }
      fragment.appendChild(line);
    });
    ui.status.textContent = result.rows.length ? mine : '暂无上榜成绩';
    ui.rows.appendChild(fragment);
  }
  async function rankView(board = 1, period = 'all') {
    const ui = view || (view = bind());
    const token = ++request;
    const bridge = window.Bridge;
    board = Number(board);
    if (!Number.isInteger(board) || board < 1 || board > 5) board = 1;
    if (!['day', 'week', 'month', 'all'].includes(period)) period = 'all';
    if (board === 4) period = 'day';
    else lastPeriod = period;
    ui.type.value = String(board);
    ui.period.value = period;
    ui.period.disabled = board === 4;
    ui.retry.hidden = true;
    ui.rows.textContent = '';
    ui.rows.scrollTop = 0;
    ui.rows.setAttribute('aria-busy', 'false');
    ui.status.textContent = '';
    ui.note.textContent = '';
    ui.panel.hidden = !bridge || !bridge.canRank();
    if (ui.panel.hidden) return;

    ui.note.textContent = board === 5 ? '初、中、高级合计连胜，按最长连胜排名。' :
      board === 4 ? '只比较今天的挑战用时，北京时间零点更新。' : '按最快通关用时排名，同分时先提交者在前。';
    ui.status.textContent = '正在加载排名…';
    ui.rows.setAttribute('aria-busy', 'true');
    const slow = setTimeout(() => {
      if (token === request) ui.status.textContent = '还在加载，可以先看看其他榜单。';
    }, 1700);
    try {
      const result = await bridge.list(board, period);
      if (token !== request || !bridge.canRank()) return;
      render(ui, board, result);
    } catch (error) {
      if (token !== request || !bridge.canRank()) return;
      const code = error && error.errCode;
      ui.status.textContent = code === 2002 ? '榜单还在更新，请稍后重试。' :
        code === 2009 ? '查询次数较多，请稍后重试。' : '暂时无法加载排名，请稍后重试。';
      ui.retry.hidden = false;
    } finally {
      clearTimeout(slow);
      if (token === request) {
        ui.rows.setAttribute('aria-busy', 'false');
        if (!bridge.canRank()) ui.panel.hidden = true;
      }
    }
  }
  window.rankView = rankView;
})();
