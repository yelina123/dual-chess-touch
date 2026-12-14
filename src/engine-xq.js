var RED = 0, BLACK = 1;
var GENERAL = 1, ADVISOR = 2, ELEPHANT = 3, HORSE = 4,
    CHARIOT = 5, CANNON = 6, SOLDIER = 7;

function makePiece(type, color) { return type | (color ? 8 : 0); }
function pieceType(p) { return p & 7; }
function pieceColor(p) { return p >> 3; }
function isRed(p) { return p && (p >> 3) === 0; }
function isBlack(p) { return p && (p >> 3) === 1; }
function opposite(color) { return color ? 0 : 1; }

var INITIAL_FEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';

function newPosition() {
  return parseFen(INITIAL_FEN);
}

function clonePosition(pos) {
  var b = [], i;
  for (i = 0; i < 90; i++) b[i] = pos.board[i];
  return { board: b, side: pos.side, full: pos.full || 0 };
}

function inBoard(r, c) { return r >= 0 && r < 10 && c >= 0 && c < 9; }
function idx(r, c) { return r * 9 + c; }
function rowOf(sq) { return Math.floor(sq / 9); }
function colOf(sq) { return sq % 9; }

function inPalace(color, r, c) {
  if (c < 3 || c > 5) return false;
  if (color === RED) return r >= 7 && r <= 9;
  return r >= 0 && r <= 2;
}
function onOwnSide(color, r) {
  return color === RED ? (r >= 5 && r <= 9) : (r >= 0 && r <= 4);
}

function findGeneral(pos, color) {
  var i, p;
  for (i = 0; i < 90; i++) {
    p = pos.board[i];
    if (p && pieceType(p) === GENERAL && pieceColor(p) === color) return i;
  }
  return -1;
}

/* 将帅照面：同一列且中间无子 */
function generalsFacing(pos) {
  var kr = findGeneral(pos, RED), kb = findGeneral(pos, BLACK);
  if (kr < 0 || kb < 0) return false;
  if (colOf(kr) !== colOf(kb)) return false;
  var c = colOf(kr), ra = Math.min(rowOf(kr), rowOf(kb)) + 1;
  var rb = Math.max(rowOf(kr), rowOf(kb)) - 1, r;
  for (r = ra; r <= rb; r++) {
    if (pos.board[idx(r, c)]) return false;
  }
  return true;
}

function addMove(list, pos, from, to) {
  var target = pos.board[to];
  list.push({ f: from, t: to, cap: target, pc: pos.board[from] });
}

/* 某一格的全部伪合法着法；不考虑走后己方被将 */
function pseudoMovesFrom(pos, from) {
  var p = pos.board[from], color, type, r, c, dr, dc, tr, tc, list = [], i;
  if (!p) return list;
  color = pieceColor(p); type = pieceType(p);
  r = rowOf(from); c = colOf(from);

  if (type === GENERAL) {
    var gd = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (i = 0; i < 4; i++) {
      tr = r + gd[i][0]; tc = c + gd[i][1];
      if (!inPalace(color, tr, tc)) continue;
      var gp = pos.board[idx(tr, tc)];
      if (!gp || pieceColor(gp) !== color) addMove(list, pos, from, idx(tr, tc));
    }
  } else if (type === ADVISOR) {
    var ad = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (i = 0; i < 4; i++) {
      tr = r + ad[i][0]; tc = c + ad[i][1];
      if (!inPalace(color, tr, tc)) continue;
      var ap = pos.board[idx(tr, tc)];
      if (!ap || pieceColor(ap) !== color) addMove(list, pos, from, idx(tr, tc));
    }
  } else if (type === ELEPHANT) {
    var ed = [[-2, -2], [-2, 2], [2, -2], [2, 2]];
    for (i = 0; i < 4; i++) {
      tr = r + ed[i][0]; tc = c + ed[i][1];
      if (!inBoard(tr, tc) || !onOwnSide(color, tr)) continue;
      var eye = pos.board[idx(r + ed[i][0] / 2, c + ed[i][1] / 2)];
      if (eye) continue;
      var ep = pos.board[idx(tr, tc)];
      if (!ep || pieceColor(ep) !== color) addMove(list, pos, from, idx(tr, tc));
    }
  } else if (type === HORSE) {
    var hd = [[-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0],
              [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1]];
    for (i = 0; i < 8; i++) {
      tr = r + hd[i][0]; tc = c + hd[i][1];
      if (!inBoard(tr, tc)) continue;
      if (pos.board[idx(r + hd[i][2], c + hd[i][3])]) continue;
      var hp = pos.board[idx(tr, tc)];
      if (!hp || pieceColor(hp) !== color) addMove(list, pos, from, idx(tr, tc));
    }
  } else if (type === CHARIOT) {
    var cd = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (i = 0; i < 4; i++) {
      tr = r + cd[i][0]; tc = c + cd[i][1];
      while (inBoard(tr, tc)) {
        var cp = pos.board[idx(tr, tc)];
        if (!cp) addMove(list, pos, from, idx(tr, tc));
        else { if (pieceColor(cp) !== color) addMove(list, pos, from, idx(tr, tc)); break; }
        tr += cd[i][0]; tc += cd[i][1];
      }
    }
  } else if (type === CANNON) {
    var cnd = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (i = 0; i < 4; i++) {
      tr = r + cnd[i][0]; tc = c + cnd[i][1];
      var screen = false;
      while (inBoard(tr, tc)) {
        var np = pos.board[idx(tr, tc)];
        if (!screen) {
          if (!np) addMove(list, pos, from, idx(tr, tc));
          else screen = true;
        } else {
          if (np) {
            if (pieceColor(np) !== color) addMove(list, pos, from, idx(tr, tc));
            break;
          }
        }
        tr += cnd[i][0]; tc += cnd[i][1];
      }
    }
  } else if (type === SOLDIER) {
    var forward = color === RED ? -1 : 1;
    tr = r + forward; tc = c;
    if (inBoard(tr, tc)) {
      var sp = pos.board[idx(tr, tc)];
      if (!sp || pieceColor(sp) !== color) addMove(list, pos, from, idx(tr, tc));
    }
    var crossed = color === RED ? r <= 4 : r >= 5;
    if (crossed) {
      if (inBoard(r, c - 1)) {
        var sl = pos.board[idx(r, c - 1)];
        if (!sl || pieceColor(sl) !== color) addMove(list, pos, from, idx(r, c - 1));
      }
      if (inBoard(r, c + 1)) {
        var sr = pos.board[idx(r, c + 1)];
        if (!sr || pieceColor(sr) !== color) addMove(list, pos, from, idx(r, c + 1));
      }
    }
  }
  return list;
}

/* 己方是否被将（含将帅照面） */
function inCheck(pos, color) {
  var gs = findGeneral(pos, color), i, p, list, j;
  if (gs < 0) return true;
  if (generalsFacing(pos)) return true;
  for (i = 0; i < 90; i++) {
    p = pos.board[i];
    if (!p || pieceColor(p) === color) continue;
    list = pseudoMovesFrom(pos, i);
    for (j = 0; j < list.length; j++) if (list[j].t === gs) return true;
  }
  return false;
}

function makeMove(pos, m) {
  var u = { f: m.f, t: m.t, cap: pos.board[m.t], pc: pos.board[m.f], side: pos.side };
  pos.board[m.t] = u.pc;
  pos.board[m.f] = 0;
  pos.side = opposite(pos.side);
  pos.full = (pos.full || 0) + 1;
  return u;
}
function undoMove(pos, u) {
  pos.board[u.f] = u.pc;
  pos.board[u.t] = u.cap;
  pos.side = u.side;
  pos.full = Math.max(0, (pos.full || 0) - 1);
}

function legalMovesFrom(pos, from) {
  var p = pos.board[from], color, list, out = [], i, m, u;
  if (!p) return out;
  color = pieceColor(p);
  list = pseudoMovesFrom(pos, from);
  for (i = 0; i < list.length; i++) {
    m = list[i];
    u = makeMove(pos, m);
    if (!inCheck(pos, color)) out.push(m);
    undoMove(pos, u);
  }
  return out;
}

function legalMoves(pos) {
  var out = [], i, p, list, j, m, u, color = pos.side;
  for (i = 0; i < 90; i++) {
    p = pos.board[i];
    if (!p || pieceColor(p) !== color) continue;
    list = pseudoMovesFrom(pos, i);
    for (j = 0; j < list.length; j++) {
      m = list[j];
      u = makeMove(pos, m);
      if (!inCheck(pos, color)) out.push(m);
      undoMove(pos, u);
    }
  }
  return out;
}

function perft(pos, depth) {
  if (depth <= 0) return 1;
  var moves = legalMoves(pos), i, u, n = 0;
  for (i = 0; i < moves.length; i++) {
    u = makeMove(pos, moves[i]);
    n += perft(pos, depth - 1);
    undoMove(pos, u);
  }
  return n;
}

/* ---------- FEN ---------- */
var FEN_CHARS = { r: 'r', n: 'n', b: 'b', a: 'a', k: 'k', c: 'c', p: 'p' };
function fenChar(p) {
  var t = pieceType(p);
  if (t === GENERAL) return 'k';
  if (t === ADVISOR) return 'a';
  if (t === ELEPHANT) return 'b';
  if (t === HORSE) return 'n';
  if (t === CHARIOT) return 'r';
  if (t === CANNON) return 'c';
  if (t === SOLDIER) return 'p';
  return '';
}
function pieceFromFen(ch) {
  var t = ch.toLowerCase(), color = ch === t ? BLACK : RED;
  var type = 0;
  if (t === 'k') type = GENERAL;
  else if (t === 'a') type = ADVISOR;
  else if (t === 'b') type = ELEPHANT;
  else if (t === 'n') type = HORSE;
  else if (t === 'r') type = CHARIOT;
  else if (t === 'c') type = CANNON;
  else if (t === 'p') type = SOLDIER;
  return type ? makePiece(type, color) : 0;
}
function toFen(pos) {
  var rows = [], r, c, n, p, s;
  for (r = 0; r < 10; r++) {
    s = ''; n = 0;
    for (c = 0; c < 9; c++) {
      p = pos.board[r * 9 + c];
      if (!p) { n++; continue; }
      if (n) { s += n; n = 0; }
      s += fenChar(p) === fenChar(p).toLowerCase() ?
        (pieceColor(p) === BLACK ? fenChar(p) : fenChar(p).toUpperCase()) :
        (pieceColor(p) === RED ? fenChar(p).toUpperCase() : fenChar(p));
    }
    if (n) s += n;
    rows.push(s);
  }
  return rows.join('/') + ' ' + (pos.side === RED ? 'w' : 'b') + ' - - 0 ' + ((pos.full || 0) + 1);
}
function parseFen(fen) {
  var parts = fen.replace(/\s+/g, ' ').split(' '), board = [], rows = parts[0].split('/'), r, c, ch, n, j, p;
  if (rows.length !== 10) return null;
  for (r = 0; r < 10; r++) {
    c = 0;
    for (j = 0; j < rows[r].length; j++) {
      ch = rows[r].charAt(j);
      if (ch >= '1' && ch <= '9') {
        n = parseInt(ch, 10);
        while (n-- > 0) board[r * 9 + (c++)] = 0;
      } else {
        p = pieceFromFen(ch);
        if (!p) return null;
        board[r * 9 + (c++)] = p;
      }
    }
    if (c !== 9) return null;
  }
  return { board: board, side: (parts[1] === 'b' ? BLACK : RED), full: 0 };
}

function posKey(pos) {
  var s = '', i;
  for (i = 0; i < 90; i++) {
    s += pos.board[i] ? (i.toString(36) + ':' + pos.board[i].toString(36) + ';') : '';
  }
  return s + (pos.side === RED ? 'w' : 'b');
}

/* 棋子名：红方 / 黑方 */
var PIECE_NAMES = [[], ['帅', '将'], ['仕', '士'], ['相', '象'], ['马', '马'], ['车', '车'], ['炮', '炮'], ['兵', '卒']];
function pieceName(p) {
  var t = pieceType(p), c = pieceColor(p);
  return PIECE_NAMES[t] ? PIECE_NAMES[t][c] : '';
}

/* 坐标着法文本，例：红 炮 (2,7)→(4,7) */
function moveText(pos, m) {
  var p = pos.board[m.f];
  var fr = rowOf(m.f) + 1, fc = colOf(m.f) + 1;
  var tr = rowOf(m.t) + 1, tc = colOf(m.t) + 1;
  return (p ? pieceName(p) : '') + ' (' + fc + ',' + fr + ')→(' + tc + ',' + tr + ')';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    RED: RED, BLACK: BLACK, GENERAL: GENERAL, ADVISOR: ADVISOR, ELEPHANT: ELEPHANT,
    HORSE: HORSE, CHARIOT: CHARIOT, CANNON: CANNON, SOLDIER: SOLDIER,
    makePiece: makePiece, pieceType: pieceType, pieceColor: pieceColor,
    newPosition: newPosition, parseFen: parseFen, toFen: toFen, clonePosition: clonePosition,
    legalMoves: legalMoves, legalMovesFrom: legalMovesFrom, pseudoMovesFrom: pseudoMovesFrom,
    inCheck: inCheck, generalsFacing: generalsFacing, makeMove: makeMove, undoMove: undoMove,
    perft: perft, posKey: posKey, pieceName: pieceName, moveText: moveText,
    findGeneral: findGeneral, inPalace: inPalace, idx: idx, rowOf: rowOf, colOf: colOf
  };
}
