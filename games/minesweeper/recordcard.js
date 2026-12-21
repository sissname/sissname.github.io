;window.makeCard = function makeCard({ level, won, time, date, daily, practice, streak, best, cols, rows, mines, cleared, rank }) {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 1200
  const ctx = canvas.getContext('2d')
  const ink = '#1e252e', dim = '#495360', grey = '#c9ccd0', white = '#fafbfc', shadow = '#747c84'
  function rect(x, y, w, h, c) {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  function bevel(x, y, w, h, depth, fill = grey, inset = false) {
    rect(x, y, w, h, inset ? white : shadow)
    ctx.fillStyle = inset ? shadow : white
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + w, y)
    ctx.lineTo(x + w - depth, y + depth)
    ctx.lineTo(x + depth, y + h - depth)
    ctx.lineTo(x, y + h)
    ctx.fill()
    rect(x + depth, y + depth, w - 2 * depth, h - 2 * depth, fill)
  }
  function label(content, x, y, size, align = 'left', color = ink, strong = true, max = 800) {
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.font = (strong ? '700 ' : '500 ') + size + 'px Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
    ctx.fillStyle = color
    ctx.fillText(String(content), x, y, max)
  }
  function sprite(rows, x, y, unit) {
    const colors = {x:'#171a20', y:'#ffda29', l:'#fff67e', w:'#fff', r:'#e0291d', d:'#a71611', g:'#79838d'}
    rows.forEach((line, row) => {
      for (let col = 0; col < line.length; col++) {
        const color = colors[line[col]]
        if (color) rect(x + unit * col, y + unit * row, unit, unit, color)
      }
    })
  }
  const bomb = ['.....x.....','.x...x...x.','..x.xxx.x..','...xxxxx...','..xwwxxxx..','xxxwxxxxxxx','..xxxxxxx..','...xxxxx...','..x.xxx.x..','.x...x...x.','.....x.....']
  const flag = ['.......x...','.....rrx...','...rrrrx...','.rrrrrrx...','...rrddx...','.....ddx...','.......x...','.......x...','....xxxxx..','..xxxxxxxx.','..xxxxxxxx.']
  function face(x, y) {
    for (let r = 0; r < 21; r++) {
      for (let c = 0; c < 21; c++) {
        const dx = c - 10, dy = r - 10, d = Math.hypot(dx, dy)
        if (d <= 10.45) rect(x + c*8, y + r*8, 8, 8,
          d > 9.28 ? '#171a20' : d > 8 && dx + dy < -5 ? '#fff67e' : d > 8 && dx + dy > 5 ? '#edac1e' : '#ffda29')
      }
    }
    sprite(won ? ['xxxxxxxxxxxxxxxxx','.xwxxxx...xwxxxx.','.xwxxxx...xwxxxx.','..xxxx.....xxxx..','.................','.................','.............x...','....x.......x....','.....xxxxxxx.....'] :
      ['..x..x.....x..x..','...xx.......xx...','...xx.......xx...','..x..x.....x..x..','.................','.................','......xxxxx......','.....x.....x.....','....x.......x....'], x + 16, y + 56, 8)
  }
  function digital(value) {
    const chars = String(value).replace(/[^0-9.:]/g, '') || '0.00'
    const widths = [...chars].map(s => /[.:]/.test(s) ? 35 : 107)
    const width = widths.reduce((sum, n) => sum + n, 0) - 15
    const scale = Math.min(1, 625 / width)
    const patterns = ['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg']
    ctx.save()
    ctx.translate(450, 645)
    ctx.scale(scale, scale)
    ctx.translate(-width / 2, -82)
    for (let i = 0; i < chars.length; i++) {
      const num = chars[i], red = '#ff392e'
      if (/[.:]/.test(num)) {
        if (num === ':') rect(0, 38, 20, 20, red)
        rect(0, num === ':' ? 108 : 144, 20, 20, red)
      } else {
        for (const [seg, x, y, vertical] of [['a',46,10],['b',82,46,1],['c',82,118,1],['d',46,154],['e',10,118,1],['f',10,46,1],['g',46,82]]) {
          ctx.save()
          ctx.translate(x, y)
          if (vertical) ctx.rotate(Math.PI / 2)
          ctx.fillStyle = patterns[Number(num)].includes(seg) ? red : '#431619'
          ctx.beginPath()
          for (const [a,b] of [[-34,0],[-24,-10],[24,-10],[34,0],[24,10],[-24,10]]) ctx.lineTo(a,b)
          ctx.fill()
          ctx.restore()
        }
      }
      ctx.translate(widths[i], 0)
    }
    ctx.restore()
  }

  const bg = ctx.createLinearGradient(0, 0, 900, 1200)
  bg.addColorStop(0, '#49606b')
  bg.addColorStop(1, '#253740')
  rect(0, 0, 900, 1200, bg)
  for (let j = 0; j < 1200; j += 10) for (let i = (j % 20 ? 5 : 0); i < 900; i += 10) rect(i, j, 2, 2, '#ffffff16')
  rect(66, 84, 792, 1068, '#0f1c24aa')
  rect(52, 64, 796, 1072, '#19272f')
  bevel(54, 66, 792, 1068, 7)
  sprite(bomb, 96, 106, 5)
  label('扫雷', 169, 133, 45)
  rect(287, 111, 3, 44, shadow)
  rect(290, 111, 3, 44, white)
  label(daily ? '每日挑战' : '单局战绩', 319, 134, 34)
  label(date, 802, 135, 33, 'right', dim, true, 258)
  rect(92, 189, 716, 3, shadow)
  rect(92, 192, 716, 3, white)

  bevel(106, 229, 202, 202, 8)
  face(123, 246)
  label(won ? '排雷成功' : '本局触雷', 360, 294, 86)
  label(level + '   ·   ' + cols + ' × ' + rows + '   ·   ' + mines + ' 颗雷', 363, 381, 34, 'left', dim, true, 430)

  bevel(92, 471, 716, 285, 7, '#190e13', true)
  label(won ? '通关用时（秒）' : '本局用时（秒）', 450, 528, 31, 'center', '#e2d8d9')
  digital(time)
  const stats = [
    ['已清安全格', cleared + ' / ' + (cols * rows - mines)],
    [practice ? '练习最佳' : daily ? '首局最佳' : '个人最佳', best && best !== '—' ? best + ' 秒' : '—'],
    [practice ? '本局类型' : daily ? '首局连胜' : '本档连胜', practice ? '练习' : (streak || 0) + ' 局']
  ]
  if (won && rank) stats.push(['排名', rank])
  const step = 716 / stats.length
  stats.forEach(([name, value], i) => {
    const x = Math.round(92 + step * i)
    if (i) {
      rect(x - 2, 805, 2, 97, shadow)
      rect(x, 805, 2, 97, white)
    }
    label(name, x + step / 2, 822, 28, 'center', dim, false, step - 20)
    label(value, x + step / 2, 881, 39, 'center', ink, true, step - 22)
  })

  bevel(92, 954, 716, 130, 6, shadow, true)
  ;['#','#','F','2','1',' ',' ','1','F','#','#','#','#','1','2','F','1',' ',' ','1','1','1','#','#'].forEach((v, i) => {
    const x = 102 + i % 12 * 58, y = 961 + Math.floor(i / 12) * 58
    if (v === 'F' || v === '#') {
      bevel(x, y, 58, 58, 6)
      if (v === 'F') sprite(flag, x + 7, y + 7, 4)
    } else {
      rect(x, y, 56, 56, grey)
      if (v !== ' ') label(v, x + 28, y + 29, 44, 'center', v === '1' ? '#1534bc' : '#00682d')
    }
  })
  return canvas.toDataURL('image/png')
}
