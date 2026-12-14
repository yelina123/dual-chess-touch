(function () {
  'use strict';

  var CE = window.ChessEngine;
  var XE = window.XiangqiEngine;

  function $(id) { return document.getElementById(id); }

  if (!Element.prototype.matches) {
    Element.prototype.matches = Element.prototype.msMatchesSelector ||
      Element.prototype.webkitMatchesSelector;
  }
  if (!Element.prototype.closest) {
    Element.prototype.closest = function (selector) {
      var node = this;
      while (node && node.nodeType === 1) {
        if (node.matches(selector)) return node;
        node = node.parentElement || node.parentNode;
      }
      return null;
    };
  }

  function setClass(el, cls, on) {
    if (!el) return;
    if (on) {
      el.className = el.className ? el.className + ' ' + cls : cls;
    } else {
      var parts = (' ' + el.className + ' ').replace(' ' + cls + ' ', ' ');
      el.className = parts.replace(/^\s+|\s+$/g, '');
    }
  }

  function setHidden(el, hide) {
    if (!el) return;
    if (hide) {
      el.style.display = 'none';
      el.setAttribute('hidden', 'hidden');
    } else {
      el.style.display = '';
      el.removeAttribute('hidden');
    }
  }

  function isHidden(el) {
    return !!(el.hasAttribute('hidden') || el.style.display === 'none');
  }

  function closestEl(node, selector) {
    while (node && node.nodeType === 1) {
      var match = node.matches || node.msMatchesSelector || node.webkitMatchesSelector;
      if (match && match.call(node, selector)) return node;
      node = node.parentNode;
    }
    return null;
  }

  var CHESS_VARIANTS = [
    { v: CE.VAR_STD, name: '标准' },
    { v: CE.VAR_ANTI, name: '弃子棋' },
    { v: CE.VAR_ATOMIC, name: '炸弹棋' },
    { v: CE.VAR_CRAZY, name: '疯狂屋' },
    { v: CE.VAR_HILL, name: '山丘之王' },
    { v: CE.VAR_THREE, name: '三次将军' },
    { v: CE.VAR_HORDE, name: '部落棋' }
  ];

  var XQ_VARIANTS = [
    { v: 0, name: '标准', desc: '完整规则，红先。帅仕相马车炮兵，九宫、河界、马腿、象眼、炮架与将帅照面均已实现。' },
    { v: 1, name: '让一马', desc: '黑方少一匹马，适合上手。其余规则与标准局相同。' },
    { v: 2, name: '让双马', desc: '黑方少两匹马。子力悬殊，练手用。' },
    { v: 3, name: '让一车', desc: '黑方少一辆车。红方攻势更强，注意别轻敌。' }
  ];

  var S = {
    game: 'chess',
    games: {
      chess: newChessGame(CE.VAR_STD),
      xiangqi: newXqGame(0)
    }
  };

  var toastTimer = null;
  var confirmCb = null;

  /* ---------------- 对局对象 ---------------- */

  function newChessGame(variant) {
    var pos = CE.newPosition(variant);
    pos.variant = variant;
    return {
      kind: 'chess',
      variant: variant,
      pos: pos,
      start: CE.clonePosition(pos),
      legal: CE.legalMoves(pos),
      hist: [],
      keys: [chessKey(pos)],
      selected: -1,
      drop: 0,
      promo: null,
      result: null,
      review: 0,
      flip: false
    };
  }

  function newXqGame(variant) {
    var pos = XE.newPosition();
    if (variant === 1) pos.board[XE.idx(0, 1)] = 0;
    if (variant === 2) {
      pos.board[XE.idx(0, 1)] = 0;
      pos.board[XE.idx(0, 7)] = 0;
    }
    if (variant === 3) pos.board[XE.idx(0, 0)] = 0;
    return {
      kind: 'xq',
      variant: variant,
      pos: pos,
      start: XE.clonePosition(pos),
      legal: XE.legalMoves(pos),
      hist: [],
      keys: [XE.posKey(pos)],
      half: 0,
      selected: -1,
      result: null,
      review: 0,
      flip: false
    };
  }

  function cur() { return S.games[S.game]; }
  function isChess() { return S.game === 'chess'; }

  function clonePos(g, pos) {
    return g.kind === 'chess' ? CE.clonePosition(pos) : XE.clonePosition(pos);
  }

  function chessKey(pos) {
    var f = CE.toFen(pos).split(' ');
    var key = f.slice(0, 4).join(' ');
    if (pos.variant === CE.VAR_CRAZY) {
      key += '|' + pos.hand[0].slice().sort().join(',') + '|' + pos.hand[1].slice().sort().join(',');
    }
    return key;
  }

  function viewPos(g) {
    if (g.review <= 0) return g.start;
    if (g.review >= g.hist.length) return g.pos;
    return g.hist[g.review - 1].after;
  }

  function lastMoveOf(g) {
    return g.review > 0 ? g.hist[g.review - 1].m : null;
  }

  function sideName(g, color) {
    if (g.kind === 'chess') return color === 0 ? '白方' : '黑方';
    return color === 0 ? '红方' : '黑方';
  }

  function dotClass(g, color) {
    if (g.kind === 'chess') return color === 0 ? 'white' : 'black';
    return color === 0 ? 'red' : 'black';
  }

  function variantName(g) {
    var i;
    if (g.kind === 'chess') {
      for (i = 0; i < CHESS_VARIANTS.length; i++) if (CHESS_VARIANTS[i].v === g.variant) return CHESS_VARIANTS[i].name;
      return '标准';
    }
    return XQ_VARIANTS[g.variant].name;
  }

  function variantDesc(g) {
    if (g.kind === 'chess') return CE.VAR_HELP[g.variant] || '';
    return XQ_VARIANTS[g.variant].desc;
  }

  function countKey(keys, key) {
    var n = 0;
    for (var i = 0; i < keys.length; i++) if (keys[i] === key) n++;
    return n;
  }

  function countPieces(pos, color) {
    var n = 0;
    for (var i = 0; i < 128; i++) {
      if (i & 0x88) continue;
      var p = pos.board[i];
      if (p && (p >= 8 ? 1 : 0) === color) n++;
    }
    return n;
  }

  /* ---------------- 胜负判定 ---------------- */

  function win(g, color, reason) {
    return { winner: color, title: sideName(g, color) + '胜', reason: reason };
  }

  function draw(reason) {
    return { winner: null, title: '和棋', reason: reason };
  }

  function insufficient(pos) {
    var kn = [0, 0], bi = [0, 0], other = false, i, p, t, c;
    if (pos.hand[0].length || pos.hand[1].length) return false;
    for (i = 0; i < 128; i++) {
      if (i & 0x88) continue;
      p = pos.board[i];
      if (!p) continue;
      t = p & 7;
      c = p >= 8 ? 1 : 0;
      if (t === CE.PAWN || t === CE.ROOK || t === CE.QUEEN) { other = true; break; }
      if (t === CE.KNIGHT) kn[c]++;
      if (t === CE.BISHOP) bi[c]++;
    }
    if (other) return false;
    var total = kn[0] + kn[1] + bi[0] + bi[1];
    return total <= 1;
  }

  function chessResult(g) {
    var pos = g.pos, v = g.variant, i;

    if (v === CE.VAR_ATOMIC) {
      if (pos.king[0] < 0) return win(g, 1, '炸掉王');
      if (pos.king[1] < 0) return win(g, 0, '炸掉王');
      if (!g.legal.length) {
        if (CE.inCheck(pos, pos.side)) return win(g, 1 - pos.side, '将杀');
        return draw('无子可动');
      }
      return null;
    }

    if (v === CE.VAR_ANTI) {
      if (countPieces(pos, 0) === 0) return win(g, 0, '白方弃光棋子');
      if (countPieces(pos, 1) === 0) return win(g, 1, '黑方弃光棋子');
      if (!g.legal.length) return win(g, pos.side, '对手无子可动');
      return null;
    }

    if (v === CE.VAR_HORDE) {
      if (countPieces(pos, 0) === 0) return win(g, 1, '黑方吃光全部兵');
    }

    if (v === CE.VAR_THREE) {
      if (pos.checks[0] >= 3) return win(g, 0, '三次将军');
      if (pos.checks[1] >= 3) return win(g, 1, '三次将军');
    }

    if (v === CE.VAR_HILL) {
      for (i = 0; i < CE.HILL_SQ.length; i++) {
        if (pos.king[0] === CE.HILL_SQ[i]) return win(g, 0, '王到棋盘中心');
        if (pos.king[1] === CE.HILL_SQ[i]) return win(g, 1, '王到棋盘中心');
      }
    }

    if (!g.legal.length) {
      if (CE.inCheck(pos, pos.side)) return win(g, 1 - pos.side, '将杀');
      return draw('逼和');
    }
    if (pos.half >= 100) return draw('五十回合');
    if (insufficient(pos)) return draw('子力不足');
    if (countKey(g.keys, g.keys[g.keys.length - 1]) >= 3) return draw('三次重复');
    return null;
  }

  function xqResult(g) {
    if (!g.legal.length) {
      return win(g, 1 - g.pos.side, XE.inCheck(g.pos, g.pos.side) ? '将杀' : '困毙');
    }
    if (g.half >= 120) return draw('六十回合无吃子');
    if (countKey(g.keys, g.keys[g.keys.length - 1]) >= 3) return draw('三次重复');
    return null;
  }

  /* ---------------- 走子 ---------------- */

  function playChessMove(g, m) {
    var san = CE.moveToSan(g.pos, m, g.legal);
    var mover = g.pos.side;
    CE.makeMove(g.pos, m);
    if (g.variant === CE.VAR_THREE && CE.inCheck(g.pos, g.pos.side)) g.pos.checks[mover]++;

    g.hist.push({
      m: m,
      san: san,
      color: mover,
      after: CE.clonePosition(g.pos)
    });
    g.keys.push(chessKey(g.pos));
    g.selected = -1;
    g.drop = 0;
    g.promo = null;
    g.legal = CE.legalMoves(g.pos);
    g.review = g.hist.length;
    g.result = chessResult(g);
    renderAll();
  }

  function playXqMove(g, m) {
    var san = xqNotation(g.pos, m);
    var mover = g.pos.side;
    XE.makeMove(g.pos, m);
    g.half = m.cap ? 0 : g.half + 1;
    g.hist.push({
      m: m,
      san: san,
      color: mover,
      half: g.half,
      after: XE.clonePosition(g.pos)
    });
    g.keys.push(XE.posKey(g.pos));
    g.selected = -1;
    g.legal = XE.legalMoves(g.pos);
    g.review = g.hist.length;
    g.result = xqResult(g);
    renderAll();
  }

  /* ---------------- 中国象棋记谱 ---------------- */

  var CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  function cnNum(n) { return CN_NUM[n] || String(n); }

  function xqFileNo(color, col) {
    return color === XE.RED ? 9 - col : col + 1;
  }

  function xqNotation(pos, m) {
    var p = pos.board[m.f];
    var color = XE.pieceColor(p);
    var type = XE.pieceType(p);
    var name = XE.pieceName(p);
    var fr = XE.rowOf(m.f), fc = XE.colOf(m.f);
    var tr = XE.rowOf(m.t), tc = XE.colOf(m.t);

    var same = [];
    for (var i = 0; i < 90; i++) {
      var q = pos.board[i];
      if (q && XE.pieceType(q) === type && XE.pieceColor(q) === color && XE.colOf(i) === fc) same.push(i);
    }

    var prefix = '';
    if (same.length > 1) {
      same.sort(function (a, b) {
        return color === XE.RED ? XE.rowOf(a) - XE.rowOf(b) : XE.rowOf(b) - XE.rowOf(a);
      });
      var idx = same.indexOf(m.f);
      if (same.length === 2) prefix = idx === 0 ? '前' : '后';
      else if (same.length === 3) prefix = ['前', '中', '后'][idx] || '';
      else prefix = idx === 0 ? '前' : (idx === same.length - 1 ? '后' : '中');
    }

    var head = prefix ? prefix + name : name + cnNum(xqFileNo(color, fc));
    var action, target;

    if (tr === fr) {
      action = '平';
      target = cnNum(xqFileNo(color, tc));
    } else {
      var forward = color === XE.RED ? tr < fr : tr > fr;
      action = forward ? '进' : '退';
      if (type === XE.CHARIOT || type === XE.CANNON || type === XE.SOLDIER || type === XE.GENERAL) {
        target = cnNum(Math.abs(tr - fr));
      } else {
        target = cnNum(xqFileNo(color, tc));
      }
    }

    return head + action + target;
  }

  /* ---------------- 棋盘渲染 ---------------- */

  function renderBoard() {
    var g = cur();
    var board = $('board');
    board.className = 'board ' + (g.kind === 'chess' ? 'chess' : 'xq');
    if (g.kind === 'chess') board.innerHTML = chessBoardHTML(g);
    else board.innerHTML = xqGridSVG(g.flip) + '<div class="xq-points">' + xqPointsHTML(g) + '</div>';
    sizeBoard();
  }

  function pieceId(p) {
    var color = p >= 8 ? 'b' : 'w';
    var t = p & 7;
    return 'pc-' + color + 'PNBRQK'.charAt(t - 1);
  }

  var CHESS_FILES = 'abcdefgh';

  function chessBoardHTML(g) {
    var view = viewPos(g);
    var live = g.review === g.hist.length;
    var last = lastMoveOf(g);
    var targets = {};
    var i, m;

    if (live && g.selected >= 0) {
      for (i = 0; i < g.legal.length; i++) {
        m = g.legal[i];
        if (!(m.flag & 8) && m.f === g.selected) {
          targets[m.t] = (m.cap || (m.flag & 4)) ? 2 : 1;
        }
      }
    } else if (live && g.drop) {
      for (i = 0; i < g.legal.length; i++) {
        m = g.legal[i];
        if ((m.flag & 8) && m.drop === g.drop) targets[m.t] = 1;
      }
    }

    var checkSq = -1;
    if (g.variant !== CE.VAR_ANTI && view.king[view.side] >= 0 && CE.inCheck(view, view.side)) {
      checkSq = view.king[view.side];
    }

    var out = [];
    for (var dr = 0; dr < 8; dr++) {
      for (var dc = 0; dc < 8; dc++) {
        var rank = g.flip ? dr : 7 - dr;
        var file = g.flip ? 7 - dc : dc;
        var sq = rank * 16 + file;
        var dark = (rank + file) % 2 === 0;
        var cls = 'sq ' + (dark ? 'dark' : 'light');

        if (last && (sq === last.f || sq === last.t)) cls += ' last';
        if (live && g.selected === sq) cls += ' sel';
        if (live && targets[sq]) cls += targets[sq] === 2 ? ' cap' : ' move';
        if (sq === checkSq) cls += ' check';

        out.push('<div class="' + cls + '" data-sq="' + sq + '" style="left:' + (dc * 12.5) + '%;top:' + (dr * 12.5) + '%">');
        if (dr === 7) out.push('<span class="coof file">' + CHESS_FILES.charAt(file) + '</span>');
        if (dc === 0) out.push('<span class="coof rank">' + (rank + 1) + '</span>');

        var p = view.board[sq];
        if (p) {
          out.push('<svg xmlns:xlink="http://www.w3.org/1999/xlink" class="pc" viewBox="0 0 45 45" aria-hidden="true"><use xlink:href="#' + pieceId(p) + '"></use></svg>');
        }
        if (live && targets[sq]) out.push('<span class="hint-dot"></span>');
        out.push('</div>');
      }
    }
    return out.join('');
  }

  function xqGridSVG(flip) {
    var s = [];
    s.push('<svg class="xq-grid" viewBox="0 0 900 1000" aria-hidden="true">');

    s.push('<g fill="none" stroke="#a9834f" stroke-width="2" stroke-linecap="square">');
    var r, f;
    for (r = 0; r < 10; r++) {
      s.push('<line x1="50" y1="' + (50 + r * 100) + '" x2="850" y2="' + (50 + r * 100) + '"/>');
    }
    for (f = 0; f < 9; f++) {
      var x = 50 + f * 100;
      if (f === 0 || f === 8) {
        s.push('<line x1="' + x + '" y1="50" x2="' + x + '" y2="950"/>');
      } else {
        s.push('<line x1="' + x + '" y1="50" x2="' + x + '" y2="450"/>');
        s.push('<line x1="' + x + '" y1="550" x2="' + x + '" y2="950"/>');
      }
    }
    s.push('<rect x="50" y="50" width="800" height="900" stroke-width="3"/>');
    s.push('<line x1="350" y1="50" x2="550" y2="250"/>');
    s.push('<line x1="550" y1="50" x2="350" y2="250"/>');
    s.push('<line x1="350" y1="750" x2="550" y2="950"/>');
    s.push('<line x1="550" y1="750" x2="350" y2="950"/>');
    s.push('</g>');

    s.push('<g fill="#9a7a4a" opacity="0.52" font-family="Kaiti SC, STKaiti, KaiTi, serif" font-size="46" text-anchor="middle">');
    s.push('<text x="270" y="520" letter-spacing="24">楚 河</text>');
    s.push('<text x="630" y="520" letter-spacing="24">汉 界</text>');
    s.push('</g>');

    s.push('</svg>');
    return s.join('');
  }

  function xqPointsHTML(g) {
    var view = viewPos(g);
    var live = g.review === g.hist.length;
    var last = lastMoveOf(g);
    var targets = {};
    var i, m;

    if (live && g.selected >= 0) {
      for (i = 0; i < g.legal.length; i++) {
        m = g.legal[i];
        if (m.f === g.selected) targets[m.t] = m.cap ? 2 : 1;
      }
    }

    var checkSq = -1;
    var gs = XE.findGeneral(view, view.side);
    if (gs >= 0 && XE.inCheck(view, view.side)) checkSq = gs;

    var out = [];
    for (var dr = 0; dr < 10; dr++) {
      for (var dc = 0; dc < 9; dc++) {
        var rank = g.flip ? 9 - dr : dr;
        var file = g.flip ? 8 - dc : dc;
        var sq = rank * 9 + file;
        var cls = 'xq-pt';
        if (last && (sq === last.f || sq === last.t)) cls += ' last';
        if (live && g.selected === sq) cls += ' sel';
        if (live && targets[sq]) cls += targets[sq] === 2 ? ' cap' : ' move';
        if (sq === checkSq) cls += ' check';

        out.push('<div class="' + cls + '" data-sq="' + sq + '" style="left:' + (dc * 100 / 9) + '%;top:' + (dr * 10) + '%;width:' + (100 / 9) + '%;height:10%">');
        var p = view.board[sq];
        if (p) {
          out.push('<span class="xqp ' + (XE.pieceColor(p) === XE.RED ? 'red' : 'black') + '">' + XE.pieceName(p) + '</span>');
        }
        if (live && targets[sq]) out.push('<span class="hint-dot"></span>');
        out.push('</div>');
      }
    }
    return out.join('');
  }

  function sizeBoard() {
    var b = $('board');
    if (!b) return;
    var w = b.clientWidth;
    if (!w) return;

    if (S.game === 'chess') {
      b.style.height = w + 'px';
    } else {
      b.style.height = Math.round(w * 10 / 9) + 'px';
      var cell = w / 9;
      var lh = Math.round(cell * 0.86);
      var fs = Math.round(cell * 0.54);
      var pieces = b.getElementsByClassName('xqp');
      for (var i = 0; i < pieces.length; i++) {
        pieces[i].style.lineHeight = lh + 'px';
        pieces[i].style.fontSize = fs + 'px';
      }
    }
  }

  /* ---------------- 玩家条 ---------------- */

  var HAND_CHARS = { 1: 'P', 2: 'N', 3: 'B', 4: 'R', 5: 'Q' };

  function handHTML(g, color) {
    var counts = {};
    var hand = g.pos.hand[color];
    if (!hand.length) return '';
    for (var i = 0; i < hand.length; i++) counts[hand[i]] = (counts[hand[i]] || 0) + 1;

    var active = !g.result && g.review === g.hist.length && g.pos.side === color;
    var out = [];
    var keys = Object.keys(counts).sort();
    for (var k = 0; k < keys.length; k++) {
      var t = parseInt(keys[k], 10);
      var n = counts[t];
      var cls = 'hand-piece' + (g.drop === t ? ' on' : '');
      out.push('<button type="button" class="' + cls + '" data-drop="' + t + '" data-color="' + color + '"' +
        (active ? '' : ' disabled') + ' title="放入棋盘">' +
        '<svg xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 45 45" aria-hidden="true"><use xlink:href="#pc-' + (color ? 'w' : 'b') + HAND_CHARS[t] + '"></use></svg>' +
        '<span>×' + n + '</span>' + '</button>');
    }
    return out.join('');
  }

  function playerHTML(g, color) {
    var active = !g.result && g.review === g.hist.length && g.pos.side === color;
    var hand = g.kind === 'chess' && g.variant === CE.VAR_CRAZY ? handHTML(g, color) : '';

    var html = '<div class="player-left">' +
      '<span class="side-dot ' + dotClass(g, color) + '"></span>' +
      '<span class="player-name">' + sideName(g, color) + '</span>' +
      (active ? '<span class="turn-tag">走棋中</span>' : '') +
      '</div>';
    if (hand) html += '<div class="hand">' + hand + '</div>';
    return html;
  }

  function renderPlayers() {
    var g = cur();
    var bottom = g.flip ? 1 : 0;
    var top = 1 - bottom;
    $('playerTop').innerHTML = playerHTML(g, top);
    $('playerBottom').innerHTML = playerHTML(g, bottom);
  }

  /* ---------------- 面板 ---------------- */

  function renderChips() {
    var g = cur();
    var list = g.kind === 'chess' ? CHESS_VARIANTS : XQ_VARIANTS;
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var v = item.v;
      out.push('<button type="button" class="chip' + (g.variant === v ? ' on' : '') + '" data-v="' + v + '">' + item.name + '</button>');
    }
    $('chips').innerHTML = out.join('');
    $('variantHint').textContent = variantDesc(g);
    $('variantMeta').textContent = '双人同屏';
  }

  function renderStatus() {
    var g = cur();
    var box = $('statusBox');
    var main = $('statusMain');
    var sub = $('statusSub');
    var over = !!g.result;
    setClass(box, 'over', over);

    if (over) {
      main.textContent = g.result.title;
      sub.textContent = g.result.reason + ' · 共 ' + Math.ceil(g.hist.length / 2) + ' 回合';
      return;
    }

    if (g.review < g.hist.length) {
      main.textContent = '复盘 · 第 ' + g.review + ' 步';
      sub.textContent = '共 ' + g.hist.length + ' 步 · 回到最新可继续';
      return;
    }

    var checked = g.kind === 'chess'
      ? (g.variant !== CE.VAR_ANTI && g.pos.king[g.pos.side] >= 0 && CE.inCheck(g.pos, g.pos.side))
      : XE.inCheck(g.pos, g.pos.side);

    main.textContent = (checked ? '将军 · ' : '') + sideName(g, g.pos.side) + (checked ? '应将' : '走棋');
    sub.textContent = variantName(g) + ' · 第 ' + (Math.floor(g.hist.length / 2) + 1) + ' 回合';
  }

  function renderMoves() {
    var g = cur();
    var box = $('moves');

    if (!g.hist.length) {
      box.innerHTML = '<div class="empty-note">棋谱会记录在这里。<br>点击棋子开始对局。</div>';
    } else {
      var out = [];
      var current = g.review - 1;
      for (var i = 0; i < g.hist.length; i += 2) {
        out.push('<div class="mv-row"><span class="mv-no">' + (i / 2 + 1) + '.</span>');
        out.push(moveBtn(g, i, current));
        out.push(moveBtn(g, i + 1, current));
        out.push('</div>');
      }
      box.innerHTML = out.join('');
    }

    var label = $('revLabel');
    label.textContent = g.review + ' / ' + g.hist.length;

    $('revFirst').disabled = g.review === 0;
    $('revPrev').disabled = g.review === 0;
    $('revNext').disabled = g.review >= g.hist.length;
    $('revLast').disabled = g.review >= g.hist.length;

    var on = box.querySelector('.mv.on');
    if (on) {
      var top = on.offsetTop;
      if (top < box.scrollTop + 8 || top > box.scrollTop + box.clientHeight - 34) {
        box.scrollTop = Math.max(0, top - box.clientHeight / 2);
      }
    }
  }

  function moveBtn(g, i, current) {
    if (i >= g.hist.length) return '<span class="mv blank"></span>';
    return '<button type="button" class="mv' + (i === current ? ' on' : '') + '" data-i="' + i + '">' + g.hist[i].san + '</button>';
  }

  function renderActions() {
    var g = cur();
    var busy = !!g.result;
    $('undoBtn').disabled = g.hist.length === 0;
    $('undoBtn2').disabled = g.hist.length === 0;
    $('resignBtn').disabled = busy;
    $('drawBtn').disabled = busy;
  }

  function renderPromo() {
    var g = cur();
    var mask = $('promoMask');
    if (g.kind !== 'chess' || !g.promo) {
      setHidden(mask, true);
      return;
    }
    var color = g.pos.side === 0 ? 'w' : 'b';
    var types = [CE.QUEEN, CE.ROOK, CE.BISHOP, CE.KNIGHT];
    var out = [];
    for (var i = 0; i < types.length; i++) {
      var t = types[i];
      out.push('<button type="button" class="promo-btn' + (i === 0 ? ' first' : '') + '" data-p="' + t + '">' +
        '<svg xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 45 45" aria-hidden="true"><use xlink:href="#pc-' + color + 'PNBRQK'.charAt(t - 1) + '"></use></svg>' +
        '</button>');
    }
    $('promoList').innerHTML = out.join('');
    setHidden(mask, false);
  }

  function renderAll() {
    var g = cur();
    setClass($('boardCol'), 'is-xq', g.kind === 'xq');

    var segs = $('gameSeg').querySelectorAll('[data-game]');
    for (var i = 0; i < segs.length; i++) {
      setClass(segs[i], 'on', segs[i].getAttribute('data-game') === S.game);
    }

    renderChips();
    renderStatus();
    renderMoves();
    renderActions();
    renderPromo();
    renderPlayers();
    renderBoard();
  }

  /* ---------------- 交互 ---------------- */

  function inReview(g) {
    return g.review !== g.hist.length;
  }

  function onChessSquare(sq) {
    var g = S.games.chess;
    if (inReview(g)) {
      g.review = g.hist.length;
      renderAll();
      return;
    }
    if (g.result) return;

    if (g.drop) {
      var found = null;
      for (var i = 0; i < g.legal.length; i++) {
        var dm = g.legal[i];
        if ((dm.flag & 8) && dm.drop === g.drop && dm.t === sq) { found = dm; break; }
      }
      if (found) { playChessMove(g, found); return; }
      g.drop = 0;
    }

    if (g.selected >= 0) {
      if (sq === g.selected) {
        g.selected = -1;
        renderAll();
        return;
      }
      var cands = [];
      for (var j = 0; j < g.legal.length; j++) {
        var m = g.legal[j];
        if (!(m.flag & 8) && m.f === g.selected && m.t === sq) cands.push(m);
      }
      if (cands.length) {
        if (cands[0].p) {
          g.promo = { f: g.selected, t: sq, cands: cands };
          renderAll();
          return;
        }
        playChessMove(g, cands[0]);
        return;
      }
    }

    var p = g.pos.board[sq];
    if (p && (p >= 8 ? 1 : 0) === g.pos.side) {
      g.selected = sq;
      g.drop = 0;
      renderAll();
    } else {
      g.selected = -1;
      renderAll();
    }
  }

  function onXqSquare(sq) {
    var g = S.games.xiangqi;
    if (inReview(g)) {
      g.review = g.hist.length;
      renderAll();
      return;
    }
    if (g.result) return;

    if (g.selected >= 0) {
      if (sq === g.selected) {
        g.selected = -1;
        renderAll();
        return;
      }
      for (var i = 0; i < g.legal.length; i++) {
        var m = g.legal[i];
        if (m.f === g.selected && m.t === sq) {
          playXqMove(g, m);
          return;
        }
      }
    }

    var p = g.pos.board[sq];
    if (p && XE.pieceColor(p) === g.pos.side) {
      g.selected = sq;
      renderAll();
    } else {
      g.selected = -1;
      renderAll();
    }
  }

  function onBoardClick(e) {
    var cell = closestEl(e.target, '[data-sq]');
    if (!cell) return;
    var sq = parseInt(cell.getAttribute('data-sq'), 10);
    if (isChess()) onChessSquare(sq);
    else onXqSquare(sq);
  }

  function goReview(index) {
    var g = cur();
    if (index < 0) index = 0;
    if (index > g.hist.length) index = g.hist.length;
    g.review = index;
    g.selected = -1;
    g.drop = 0;
    g.promo = null;
    renderAll();
  }

  function undo() {
    var g = cur();
    if (!g.hist.length) return;

    g.hist.pop();
    g.keys.pop();

    var prev = g.hist.length ? g.hist[g.hist.length - 1].after : g.start;
    g.pos = clonePos(g, prev);
    g.legal = g.kind === 'chess' ? CE.legalMoves(g.pos) : XE.legalMoves(g.pos);
    g.result = null;
    g.selected = -1;
    g.drop = 0;
    g.promo = null;
    g.review = g.hist.length;
    if (g.kind === 'xq') g.half = g.hist.length ? g.hist[g.hist.length - 1].half : 0;
    renderAll();
  }

  function startNewGame() {
    var g = cur();
    if (g.kind === 'chess') S.games.chess = newChessGame(g.variant);
    else S.games.xiangqi = newXqGame(g.variant);
    renderAll();
  }

  function askNewGame() {
    var g = cur();
    if (!g.hist.length) { startNewGame(); return; }
    ask('开始新对局？', '当前棋谱会被清空。', '开始', startNewGame);
  }

  function chooseVariant(v) {
    var g = cur();
    if (g.variant === v) return;

    var apply = function () {
      if (isChess()) S.games.chess = newChessGame(v);
      else S.games.xiangqi = newXqGame(v);
      renderAll();
    };

    if (g.hist.length && !g.result) {
      ask('切换玩法？', '当前对局会结束，并开始一局新的「' + (isChess() ? CHESS_VARIANTS[v].name : XQ_VARIANTS[v].name) + '」。', '开始', apply);
    } else {
      apply();
    }
  }

  function resign() {
    var g = cur();
    if (g.result) return;
    var loser = g.pos.side;
    ask('确认认输？', sideName(g, loser) + '将判负，本局结束。', '认输', function () {
      g.result = win(g, 1 - loser, '认输');
      g.review = g.hist.length;
      g.selected = -1;
      renderAll();
    });
  }

  function agreeDraw() {
    var g = cur();
    if (g.result) return;
    ask('确认和棋？', '双方同意，本局判和。', '判和', function () {
      g.result = draw('双方同意');
      g.review = g.hist.length;
      g.selected = -1;
      renderAll();
    });
  }

  function copyRecord() {
    var g = cur();
    var moves = [];
    for (var i = 0; i < g.hist.length; i++) moves.push(g.hist[i].san);

    var body = [];
    for (var j = 0; j < moves.length; j += 2) {
      body.push((j / 2 + 1) + '. ' + moves[j] + (moves[j + 1] ? ' ' + moves[j + 1] : ''));
    }

    var result = '*';
    if (g.result) {
      result = g.result.winner === 0 ? '1-0' : (g.result.winner === 1 ? '0-1' : '1/2-1/2');
    }

    var head = g.kind === 'chess'
      ? '[Game "国际象棋 · ' + variantName(g) + '"]\n[Variant "' + variantName(g) + '"]'
      : '[Game "中国象棋 · ' + variantName(g) + '"]\n[Variant "Xiangqi"]';

    var text = head + '\n[Result "' + result + '"]\n\n' + (body.join('\n') || '（暂无着法）');
    copyText(text);
  }

  function copyText(text) {
    var done = function () { toast('棋谱已复制'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('棋谱已复制'); }
    catch (err) { toast('复制失败，请手动选择棋谱'); }
    document.body.removeChild(ta);
  }

  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  function ask(title, text, okLabel, cb) {
    $('modalTitle').textContent = title;
    $('modalText').textContent = text;
    $('modalOk').textContent = okLabel || '确定';
    confirmCb = cb;
    setHidden($('modal'), false);
    $('modalOk').focus();
  }

  function closeModal() {
    setHidden($('modal'), true);
    confirmCb = null;
  }

  function closePromo() {
    var g = S.games.chess;
    g.promo = null;
    g.selected = -1;
    renderAll();
  }

  /* ---------------- 事件绑定 ---------------- */

  $('board').addEventListener('click', onBoardClick);

  $('gameSeg').addEventListener('click', function (e) {
    var btn = closestEl(e.target, '[data-game]');
    if (!btn) return;
    var game = btn.getAttribute('data-game');
    if (S.game === game) return;
    S.game = game;
    renderAll();
  });

  $('chips').addEventListener('click', function (e) {
    var btn = closestEl(e.target, '[data-v]');
    if (!btn) return;
    chooseVariant(parseInt(btn.getAttribute('data-v'), 10));
  });

  $('moves').addEventListener('click', function (e) {
    var btn = closestEl(e.target, '[data-i]');
    if (!btn) return;
    goReview(parseInt(btn.getAttribute('data-i'), 10) + 1);
  });

  $('revFirst').addEventListener('click', function () { goReview(0); });
  $('revPrev').addEventListener('click', function () { goReview(cur().review - 1); });
  $('revNext').addEventListener('click', function () { goReview(cur().review + 1); });
  $('revLast').addEventListener('click', function () { goReview(cur().hist.length); });

  $('newBtn').addEventListener('click', askNewGame);
  $('undoBtn').addEventListener('click', undo);
  $('undoBtn2').addEventListener('click', undo);
  $('resignBtn').addEventListener('click', resign);
  $('drawBtn').addEventListener('click', agreeDraw);
  $('copyBtn').addEventListener('click', copyRecord);
  $('copyBtn2').addEventListener('click', copyRecord);

  $('flipBtn').addEventListener('click', function () {
    var g = cur();
    g.flip = !g.flip;
    renderAll();
  });

  $('promoList').addEventListener('click', function (e) {
    var btn = closestEl(e.target, '[data-p]');
    if (!btn) return;
    var g = S.games.chess;
    if (!g.promo) return;
    var p = parseInt(btn.getAttribute('data-p'), 10);
    var chosen = null;
    for (var i = 0; i < g.promo.cands.length; i++) {
      if (g.promo.cands[i].p === p) { chosen = g.promo.cands[i]; break; }
    }
    g.promo = null;
    if (chosen) playChessMove(g, chosen);
    else renderAll();
  });

  $('modalCancel').addEventListener('click', closeModal);
  $('modalOk').addEventListener('click', function () {
    var cb = confirmCb;
    closeModal();
    if (cb) cb();
  });
  $('modal').addEventListener('click', function (e) {
    if (e.target === $('modal')) closeModal();
  });

  function bindHand(id) {
    $(id).addEventListener('click', function (e) {
      var btn = closestEl(e.target, '[data-drop]');
      if (!btn || S.game !== 'chess') return;
      var g = S.games.chess;
      if (g.result || inReview(g)) return;
      var color = parseInt(btn.getAttribute('data-color'), 10);
      if (color !== g.pos.side) return;
      var type = parseInt(btn.getAttribute('data-drop'), 10);
      g.drop = g.drop === type ? 0 : type;
      g.selected = -1;
      renderAll();
    });
  }

  bindHand('playerTop');
  bindHand('playerBottom');

  document.addEventListener('keydown', function (e) {
    var key = e.key || '';
    if (key === 'Esc') key = 'Escape';
    if (key === 'Left') key = 'ArrowLeft';
    if (key === 'Right') key = 'ArrowRight';

    if (!isHidden($('modal'))) {
      if (key === 'Escape') closeModal();
      return;
    }
    if (!isHidden($('promoMask'))) {
      if (key === 'Escape') closePromo();
      return;
    }
    if (key === 'ArrowLeft') { e.preventDefault(); goReview(cur().review - 1); }
    else if (key === 'ArrowRight') { e.preventDefault(); goReview(cur().review + 1); }
    else if (key === 'Home') { e.preventDefault(); goReview(0); }
    else if (key === 'End') { e.preventDefault(); goReview(cur().hist.length); }
  });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(sizeBoard, 80);
  });

  renderAll();
})();