var EMPTY = 0, PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
var MATE = 100000;
var INF  = 1000000;

/* ---------- 玩法（变体） ---------- */
var VAR_STD = 0, VAR_ANTI = 1, VAR_ATOMIC = 2, VAR_CRAZY = 3, VAR_HILL = 4, VAR_THREE = 5, VAR_HORDE = 6;
var VAR_NAMES = ['标准国际象棋', '弃子棋', '炸弹棋', '疯狂屋', '山丘之王', '三次将军', '部落棋'];
var VAR_SHORT = ['标准', '弃子棋', '炸弹棋', '疯狂屋', '山丘', '三次将军', '部落'];
var VAR_HELP = [
  '标准规则：将杀、逼和、三次重复与五十回合。',
  '必须吃子；王也能被吃，先丢光棋子的一方获胜。',
  '吃子即爆炸：被吃子、吃子方和周围的非兵棋子一起消失；炸掉对方的王即获胜。',
  '被吃的棋子进自己手里，可随时放回棋盘（兵不能放底线）；将杀获胜。',
  '王走到棋盘正中的四格（d4/e4/d5/e5）即获胜。',
  '每将军一次记一次，先达到三次将军的一方获胜。',
  '白方只有 36 个兵、没有王，黑方是完整军队；黑方吃光全部兵获胜，白方将杀黑王获胜。'
];
var HILL_SQ = [51, 52, 67, 68];
function varName(v) { return VAR_NAMES[v] || VAR_NAMES[0]; }
function varShort(v) { return VAR_SHORT[v] || VAR_SHORT[0]; }
function newHand() { return [[], []]; }
function newOrig() { var a = [], i; for (i = 0; i < 128; i++) a[i] = 0; return a; }

var KNIGHT_OFF = [33, 31, 18, 14, -14, -18, -31, -33];
var BISHOP_OFF = [17, 15, -15, -17];
var ROOK_OFF   = [16, -16, 1, -1];
var KING_OFF   = [16, -16, 1, -1, 17, 15, -15, -17];

function typeOf(p) { return p & 7; }
function isBlackPiece(p) { return p >= 8; }

/* ---------- 初始局面 / FEN ---------- */
function newPosition(variant) {
  variant = variant || 0;
  var b = [], i;
  for (i = 0; i < 128; i++) b[i] = 0;
  var back = [ROOK, KNIGHT, BISHOP, QUEEN, KING, BISHOP, KNIGHT, ROOK];
  if (variant === VAR_HORDE) {
    for (i = 0; i < 8; i++) {
      b[0 + i] = PAWN; b[16 + i] = PAWN; b[32 + i] = PAWN; b[48 + i] = PAWN;
      b[96 + i] = PAWN | 8;
      b[112 + i] = back[i] | 8;
    }
    b[65] = PAWN; b[66] = PAWN; b[69] = PAWN; b[70] = PAWN;
    return {
      board: b, side: 0, castling: 12, ep: -1, half: 0, full: 1,
      king: [-1, 116], variant: variant, hand: newHand(), orig: newOrig(),
      checks: [0, 0]
    };
  }
  for (i = 0; i < 8; i++) {
    b[i]        = back[i];
    b[112 + i]  = back[i] | 8;
    b[16 + i]   = PAWN;
    b[96 + i]   = PAWN | 8;
  }
  return {
    board: b, side: 0, castling: 15, ep: -1, half: 0, full: 1,
    king: [4, 116], variant: variant, hand: newHand(), orig: newOrig(),
    checks: [0, 0]
  };
}

function clonePosition(pos) {
  var b = [], i;
  for (i = 0; i < 128; i++) b[i] = pos.board[i];
  return {
    board: b, side: pos.side, castling: pos.castling, ep: pos.ep,
    half: pos.half, full: pos.full,
    king: [pos.king[0], pos.king[1]],
    variant: pos.variant || 0,
    hand: [pos.hand[0].slice(), pos.hand[1].slice()],
    orig: pos.orig.slice(), checks: [pos.checks[0], pos.checks[1]]
  };
}

function sqOfName(s) {
  if (!s || s.length < 2) return -1;
  var f = s.charCodeAt(0) - 97, r = s.charCodeAt(1) - 49;
  if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
  return r * 16 + f;
}

function parseFen(fen, allowNoWhiteKing) {
  if (!fen) return null;
  var parts = fen.split(' ');
  if (parts.length < 4) return null;
  var b = [], i;
  for (i = 0; i < 128; i++) b[i] = 0;
  var rows = parts[0].split('/');
  if (rows.length !== 8) return null;
  var rank, file, ch, p, code;
  for (i = 0; i < 8; i++) {
    rank = 7 - i; file = 0;
    var row = rows[i];
    for (var j = 0; j < row.length; j++) {
      ch = row.charAt(j);
      if (ch >= '1' && ch <= '8') { file += parseInt(ch, 10); }
      else {
        code = 0;
        if (ch === 'P') code = PAWN;
        else if (ch === 'N') code = KNIGHT;
        else if (ch === 'B') code = BISHOP;
        else if (ch === 'R') code = ROOK;
        else if (ch === 'Q') code = QUEEN;
        else if (ch === 'K') code = KING;
        else if (ch === 'p') code = PAWN | 8;
        else if (ch === 'n') code = KNIGHT | 8;
        else if (ch === 'b') code = BISHOP | 8;
        else if (ch === 'r') code = ROOK | 8;
        else if (ch === 'q') code = QUEEN | 8;
        else if (ch === 'k') code = KING | 8;
        else return null;
        if (file > 7) return null;
        b[rank * 16 + file] = code;
        file++;
      }
    }
    if (file !== 8) return null;
  }
  var side = parts[1] === 'b' ? 1 : 0;
  var castling = 0;
  if (parts[2].indexOf('K') >= 0) castling |= 1;
  if (parts[2].indexOf('Q') >= 0) castling |= 2;
  if (parts[2].indexOf('k') >= 0) castling |= 4;
  if (parts[2].indexOf('q') >= 0) castling |= 8;
  var ep = parts[3] === '-' ? -1 : sqOfName(parts[3]);
  var half = parts.length > 4 ? parseInt(parts[4], 10) : 0;
  var full = parts.length > 5 ? parseInt(parts[5], 10) : 1;
  if (isNaN(half)) half = 0;
  if (isNaN(full) || full < 1) full = 1;

  var kw = -1, kb = -1;
  for (i = 0; i < 128; i++) {
    if (i & 0x88) continue;
    if (b[i] === KING) kw = i;
    if (b[i] === (KING | 8)) kb = i;
  }
  if (kb < 0) return null;
  if (kw < 0 && !allowNoWhiteKing) return null;
  var pos = { board: b, side: side, castling: castling, ep: ep, half: half, full: full,
    king: [kw, kb], variant: 0, hand: newHand(), orig: newOrig(), checks: [0, 0] };
  if (!epOk(pos)) pos.ep = -1;
  fixCastling(pos);
  return pos;
}

function fixCastling(pos) {
  var b = pos.board, c = pos.castling;
  if (b[4] !== KING || b[7] !== ROOK) c &= ~1;
  if (b[4] !== KING || b[0] !== ROOK) c &= ~2;
  if (b[116] !== (KING | 8) || b[119] !== (ROOK | 8)) c &= ~4;
  if (b[116] !== (KING | 8) || b[112] !== (ROOK | 8)) c &= ~8;
  pos.castling = c;
}

function epOk(pos) {
  if (pos.ep < 0) return false;
  var b = pos.board, f = pos.ep & 7;
  var r = pos.ep >> 4;
  var pawnSq = pos.side === 0 ? pos.ep - 16 : pos.ep + 16;
  if (pawnSq < 0 || pawnSq > 127 || (pawnSq & 0x88)) return false;
  var want = pos.side === 0 ? (PAWN | 8) : PAWN;
  if (b[pawnSq] !== want) return false;
  var fromRank = pos.side === 0 ? 5 : 2;
  if (r !== fromRank) return false;
  if (b[pos.ep] !== 0) return false;
  return true;
}

function toFen(pos) {
  var b = pos.board, out = '', rank, file, empty, p;
  for (rank = 7; rank >= 0; rank--) {
    empty = 0;
    for (file = 0; file < 8; file++) {
      p = b[rank * 16 + file];
      if (!p) { empty++; }
      else {
        if (empty) { out += empty; empty = 0; }
        out += fenChar(p);
      }
    }
    if (empty) out += empty;
    if (rank > 0) out += '/';
  }
  out += pos.side === 0 ? ' w ' : ' b ';
  var c = '';
  if (pos.castling & 1) c += 'K';
  if (pos.castling & 2) c += 'Q';
  if (pos.castling & 4) c += 'k';
  if (pos.castling & 8) c += 'q';
  out += (c || '-') + ' ';
  out += (pos.ep >= 0 ? nameOfSq(pos.ep) : '-') + ' ';
  out += pos.half + ' ' + pos.full;
  return out;
}

function fenChar(p) {
  var t = typeOf(p);
  var c = 'P';
  if (t === KNIGHT) c = 'N';
  else if (t === BISHOP) c = 'B';
  else if (t === ROOK) c = 'R';
  else if (t === QUEEN) c = 'Q';
  else if (t === KING) c = 'K';
  return isBlackPiece(p) ? c.toLowerCase() : c;
}

function nameOfSq(sq) {
  return String.fromCharCode(97 + (sq & 7)) + String.fromCharCode(49 + (sq >> 4));
}

/* ---------- 攻击判定 ---------- */
function isAttacked(pos, sq, by) {
  var b = pos.board, i, s, p;
  /* 兵 */
  if (by === 0) {
    s = sq - 17; if (!(s & 0x88) && b[s] === PAWN) return true;
    s = sq - 15; if (!(s & 0x88) && b[s] === PAWN) return true;
  } else {
    s = sq + 17; if (!(s & 0x88) && b[s] === (PAWN | 8)) return true;
    s = sq + 15; if (!(s & 0x88) && b[s] === (PAWN | 8)) return true;
  }
  /* 马 */
  for (i = 0; i < 8; i++) {
    s = sq + KNIGHT_OFF[i];
    if (!(s & 0x88)) {
      p = b[s];
      if (p && typeOf(p) === KNIGHT && (isBlackPiece(p) ? 1 : 0) === by) return true;
    }
  }
  /* 王 */
  for (i = 0; i < 8; i++) {
    s = sq + KING_OFF[i];
    if (!(s & 0x88)) {
      p = b[s];
      if (p && typeOf(p) === KING && (isBlackPiece(p) ? 1 : 0) === by) return true;
    }
  }
  /* 象/后 */
  for (i = 0; i < 4; i++) {
    s = sq + BISHOP_OFF[i];
    while (!(s & 0x88)) {
      p = b[s];
      if (p) {
        if ((isBlackPiece(p) ? 1 : 0) === by && (typeOf(p) === BISHOP || typeOf(p) === QUEEN)) return true;
        break;
      }
      s += BISHOP_OFF[i];
    }
  }
  /* 车/后 */
  for (i = 0; i < 4; i++) {
    s = sq + ROOK_OFF[i];
    while (!(s & 0x88)) {
      p = b[s];
      if (p) {
        if ((isBlackPiece(p) ? 1 : 0) === by && (typeOf(p) === ROOK || typeOf(p) === QUEEN)) return true;
        break;
      }
      s += ROOK_OFF[i];
    }
  }
  return false;
}

function inCheck(pos, color) {
  var ks = pos.king[color];
  if (ks < 0) return false;
  return isAttacked(pos, ks, 1 - color);
}

/* ---------- 走法生成 ---------- */
function mk(f, t, cap, flag, promo) {
  return { f: f, t: t, cap: cap, flag: flag || 0, p: promo || 0 };
}

function pushPawnMove(list, f, t, cap, flag, promoRank) {
  if ((t >> 4) === promoRank) {
    list.push(mk(f, t, cap, flag, QUEEN));
    list.push(mk(f, t, cap, flag, ROOK));
    list.push(mk(f, t, cap, flag, BISHOP));
    list.push(mk(f, t, cap, flag, KNIGHT));
  } else {
    list.push(mk(f, t, cap, flag, 0));
  }
}

function genMoves(pos, capturesOnly) {
  var b = pos.board, list = [], side = pos.side, i, sq, p, t, s, d, j;
  var forward = side === 0 ? 16 : -16;
  var startRank = side === 0 ? 1 : 6;
  var promoRank = side === 0 ? 7 : 0;
  var enemyBit = side === 0 ? 8 : 0;

  for (sq = 0; sq < 128; sq++) {
    if (sq & 0x88) continue;
    p = b[sq];
    if (!p) continue;
    if ((p >= 8 ? 1 : 0) !== side) continue;

    var ty = typeOf(p);

    if (ty === PAWN) {
      t = sq + forward;
      if (!(t & 0x88) && !b[t] && !capturesOnly) {
        pushPawnMove(list, sq, t, 0, 0, promoRank);
        if ((sq >> 4) === startRank ||
            (pos.variant === VAR_HORDE && side === 0 && (sq >> 4) <= 1)) {
          t = sq + forward + forward;
          if (!(t & 0x88) && !b[t]) list.push(mk(sq, t, 0, 0, 0));
        }
      }
      for (j = -1; j <= 1; j += 2) {
        t = sq + forward + j;
        if (t & 0x88) continue;
        p = b[t];
        if (p && (p >= 8 ? 1 : 0) !== side) {
          pushPawnMove(list, sq, t, p, 0, promoRank);
        } else if (t === pos.ep && b[t] === 0 && pos.variant !== VAR_ATOMIC) {
          list.push(mk(sq, t, side === 0 ? (PAWN | 8) : PAWN, 4, 0));
        }
      }
    } else if (ty === KNIGHT || ty === KING) {
      var offs = ty === KNIGHT ? KNIGHT_OFF : KING_OFF;
      for (i = 0; i < 8; i++) {
        t = sq + offs[i];
        if (t & 0x88) continue;
        p = b[t];
        if (!p) {
          if (!capturesOnly) list.push(mk(sq, t, 0, 0, 0));
        } else if ((p >= 8 ? 1 : 0) !== side) {
          list.push(mk(sq, t, p, 0, 0));
        }
      }
    } else {
      var dirs = ty === BISHOP ? BISHOP_OFF : (ty === ROOK ? ROOK_OFF : BISHOP_OFF.concat(ROOK_OFF));
      for (i = 0; i < dirs.length; i++) {
        d = dirs[i];
        s = sq + d;
        while (!(s & 0x88)) {
          p = b[s];
          if (!p) {
            if (!capturesOnly) list.push(mk(sq, s, 0, 0, 0));
          } else {
            if ((p >= 8 ? 1 : 0) !== side) list.push(mk(sq, s, p, 0, 0));
            break;
          }
          s += d;
        }
      }
    }
  }

  if (!capturesOnly && pos.variant === VAR_CRAZY) genDrops(pos, list);
  if (!capturesOnly && pos.variant !== VAR_ATOMIC) genCastles(pos, list);
  return list;
}

/* 疯狂屋：把手里棋子的种类列成放置着法（兵不能放到底线） */
function genDrops(pos, list) {
  var side = pos.side, hand = pos.hand[side], seen = [], h, t, sq;
  for (h = 0; h < hand.length; h++) {
    t = hand[h];
    if (seen.indexOf(t) >= 0) continue;
    seen.push(t);
    for (sq = 0; sq < 128; sq++) {
      if (sq & 0x88) continue;
      if (pos.board[sq]) continue;
      if (t === PAWN && ((sq >> 4) === 0 || (sq >> 4) === 7)) continue;
      list.push({ f: -1, t: sq, cap: 0, flag: 8, drop: t, p: 0 });
    }
  }
}

function genCastlesAtomic(pos, list) {
  genCastles(pos, list);
}

function removeFromHand(hand, type) {
  var i;
  for (i = 0; i < hand.length; i++) if (hand[i] === type) { hand.splice(i, 1); return; }
}


function genCastles(pos, list) {
  var b = pos.board, side = pos.side;
  if (side === 0) {
    if ((pos.castling & 3) && b[4] === KING) {
      if ((pos.castling & 1) && b[7] === ROOK && !b[5] && !b[6] &&
          !isAttacked(pos, 4, 1) && !isAttacked(pos, 5, 1) && !isAttacked(pos, 6, 1)) {
        list.push(mk(4, 6, 0, 1, 0));
      }
      if ((pos.castling & 2) && b[0] === ROOK && !b[1] && !b[2] && !b[3] &&
          !isAttacked(pos, 4, 1) && !isAttacked(pos, 3, 1) && !isAttacked(pos, 2, 1)) {
        list.push(mk(4, 2, 0, 2, 0));
      }
    }
  } else {
    if ((pos.castling & 12) && b[116] === (KING | 8)) {
      if ((pos.castling & 4) && b[119] === (ROOK | 8) && !b[117] && !b[118] &&
          !isAttacked(pos, 116, 0) && !isAttacked(pos, 117, 0) && !isAttacked(pos, 118, 0)) {
        list.push(mk(116, 118, 0, 1, 0));
      }
      if ((pos.castling & 8) && b[112] === (ROOK | 8) && !b[113] && !b[114] && !b[115] &&
          !isAttacked(pos, 116, 0) && !isAttacked(pos, 115, 0) && !isAttacked(pos, 114, 0)) {
        list.push(mk(116, 114, 0, 2, 0));
      }
    }
  }
}

/* ---------- 走子 / 悔子 ---------- */
function makeMove(pos, m) {
  var b = pos.board, side = pos.side, moved, cap, u, i, cs, p, sq;
  if (m.flag & 8) { moved = 0; cap = 0; }
  else { moved = b[m.f]; cap = b[m.t]; }
  u = {
    m: m, moved: moved, cap: cap, capSq: m.t,
    castling: pos.castling, ep: pos.ep, half: pos.half, full: pos.full,
    side: side, kw: pos.king[0], kb: pos.king[1],
    chk: [pos.checks[0], pos.checks[1]],
    origF: (m.f >= 0 ? pos.orig[m.f] : 0), origT: pos.orig[m.t],
    hand0: pos.hand[0].slice(), hand1: pos.hand[1].slice(),
    exp: null, drop: null, origCap: 0, origCapSq: 0
  };
  if (m.flag & 8) {
    /* 疯狂屋放置：从手里取出，放到空格 */
    u.drop = { p: b[m.t] };
    removeFromHand(pos.hand[side], m.drop);
    b[m.t] = m.drop | (side === 0 ? 0 : 8);
    pos.orig[m.t] = 0;
    if (m.drop === KING) pos.king[side] = m.t;
  } else {
    u.origCapSq = pos.orig[m.t];
    if (m.flag & 4) {
      cs = side === 0 ? m.t - 16 : m.t + 16;
      u.cap = b[cs]; u.capSq = cs; u.origCap = pos.orig[cs];
      b[cs] = 0; pos.orig[cs] = 0; cap = u.cap;
    }
    b[m.t] = moved; b[m.f] = 0;
    pos.orig[m.t] = 0; pos.orig[m.f] = 0;
    if (m.p) { b[m.t] = m.p | (side === 0 ? 0 : 8); pos.orig[m.t] = PAWN; }

    if (m.flag & 1) {
      if (side === 0) { b[5] = b[7]; b[7] = 0; pos.orig[5] = 0; pos.orig[7] = 0; }
      else { b[117] = b[119]; b[119] = 0; pos.orig[117] = 0; pos.orig[119] = 0; }
    } else if (m.flag & 2) {
      if (side === 0) { b[3] = b[0]; b[0] = 0; pos.orig[3] = 0; pos.orig[0] = 0; }
      else { b[115] = b[112]; b[112] = 0; pos.orig[115] = 0; pos.orig[112] = 0; }
    }

    if (typeOf(moved) === KING) pos.king[side] = m.t;
    if (cap && typeOf(cap) === KING) pos.king[1 - side] = -1;

    /* 疯狂屋：被吃的子进自己手里（升变过的子按兵回收） */
    if (pos.variant === VAR_CRAZY && cap) {
      var gain = (m.flag & 4) ? u.origCap : u.origCapSq;
      u.handGain = (gain === PAWN) ? PAWN : typeOf(cap);
      pos.hand[side].push(u.handGain);
    }

    /* 炸弹棋：吃子引发爆炸 */
    if (pos.variant === VAR_ATOMIC && (u.cap || (m.flag & 4))) {
      var exp = [];
      var boom = function (at) {
        var q = b[at];
        if (!q) return;
        if (typeOf(q) === PAWN) return;
        exp.push({ sq: at, p: q, o: pos.orig[at] });
        b[at] = 0; pos.orig[at] = 0;
        if (typeOf(q) === KING) { if (q < 8) pos.king[0] = -1; else pos.king[1] = -1; }
      };
      /* 被吃子与吃子方都消失（兵也照吃） */
      if (b[m.t]) { exp.push({ sq: m.t, p: b[m.t], o: pos.orig[m.t] });
        if (typeOf(b[m.t]) === KING) { if (b[m.t] < 8) pos.king[0] = -1; else pos.king[1] = -1; }
        b[m.t] = 0; pos.orig[m.t] = 0; }
      if (m.flag & 4 && b[cs]) { exp.push({ sq: cs, p: b[cs], o: pos.orig[cs] });
        b[cs] = 0; pos.orig[cs] = 0; }
      for (i = 0; i < 8; i++) {
        sq = m.t + KING_OFF[i];
        if (sq & 0x88) continue;
        boom(sq);
      }
      u.exp = exp;
      fixCastling(pos);
    }
  }

  var cr = pos.castling;
  if (m.f === 4 && typeOf(moved) === KING) cr &= ~3;
  if (m.f === 116 && typeOf(moved) === KING) cr &= ~12;
  if (m.f === 7 || m.t === 7) cr &= ~1;
  if (m.f === 0 || m.t === 0) cr &= ~2;
  if (m.f === 119 || m.t === 119) cr &= ~4;
  if (m.f === 112 || m.t === 112) cr &= ~8;
  pos.castling = cr;

  if (typeOf(moved) === PAWN && (m.t - m.f === 32 || m.t - m.f === -32)) pos.ep = (m.t + m.f) / 2;
  else pos.ep = -1;

  if (typeOf(moved) === PAWN || cap) pos.half = 0; else pos.half++;
  pos.side = 1 - pos.side;
  if (pos.side === 0) pos.full++;
  return u;
}

function undoMove(pos, u) {
  var b = pos.board, m = u.m, i;
  if (m.flag & 8) {
    b[m.t] = u.drop.p;
  } else {
    b[m.f] = u.moved;
    b[m.t] = (m.flag & 4) ? 0 : u.cap;
    if (m.flag & 4) { b[u.capSq] = u.cap; pos.orig[u.capSq] = u.origCap; }
    if (m.flag & 1) {
      if (u.side === 0) { b[7] = b[5]; b[5] = 0; }
      else { b[119] = b[117]; b[117] = 0; }
    } else if (m.flag & 2) {
      if (u.side === 0) { b[0] = b[3]; b[3] = 0; }
      else { b[112] = b[115]; b[115] = 0; }
    }
  }
  if (u.exp) for (i = 0; i < u.exp.length; i++) {
    if (u.exp[i].sq === m.t) continue;
    if ((m.flag & 4) && u.exp[i].sq === u.capSq) continue;
    b[u.exp[i].sq] = u.exp[i].p;
    pos.orig[u.exp[i].sq] = u.exp[i].o;
  }
  pos.orig[m.f] = u.origF;
  pos.orig[m.t] = u.origT;
  pos.castling = u.castling; pos.ep = u.ep; pos.half = u.half; pos.full = u.full;
  pos.king[0] = u.kw; pos.king[1] = u.kb;
  pos.checks[0] = u.chk[0]; pos.checks[1] = u.chk[1];
  pos.hand[0] = u.hand0; pos.hand[1] = u.hand1;
  pos.side = u.side;
}

function isLegal(pos, m) {
  var u, ok;
  if (pos.variant === VAR_ATOMIC && m.flag !== 8) {
    var pc = pos.board[m.f];
    if (typeOf(pc) === KING && (m.cap || (m.flag & 4))) return false;
  }
  u = makeMove(pos, m);
  if (pos.variant === VAR_ANTI) ok = true;
  else if (pos.variant === VAR_ATOMIC) ok = (pos.king[u.side] >= 0) && !inCheck(pos, u.side);
  else ok = !inCheck(pos, u.side);
  undoMove(pos, u);
  return ok;
}

function legalMoves(pos) {
  var raw = genMoves(pos, false), out = [], i, m, anti = pos.variant === VAR_ANTI;
  if (anti) {
    var caps = [];
    for (i = 0; i < raw.length; i++) if (raw[i].cap || (raw[i].flag & 4)) caps.push(raw[i]);
    if (caps.length) raw = caps;
  }
  for (i = 0; i < raw.length; i++) {
    m = raw[i];
    if (isLegal(pos, m)) out.push(m);
  }
  return out;
}

function moveToSan(pos, m, legal) {
  if (m.flag & 8) return fenChar(m.drop) + '@' + nameOfSq(m.t) + sanSuffix(pos, m);
  if (m.flag & 1) return "O-O" + sanSuffix(pos, m);
  if (m.flag & 2) return "O-O-O" + sanSuffix(pos, m);
  var b = pos.board, p = b[m.f], ty = typeOf(p);
  var s = '';
  if (ty === PAWN) {
    if (m.cap) s += String.fromCharCode(97 + (m.f & 7)) + 'x';
    s += nameOfSq(m.t);
    if (m.p) s += '=' + fenChar(m.p);
  } else {
    s += fenChar(p);
    var amb = [], i;
    for (i = 0; i < legal.length; i++) {
      if (legal[i].t === m.t && legal[i].f !== m.f) {
        var q = b[legal[i].f];
        if (q && typeOf(q) === ty && (isBlackPiece(q) ? 1 : 0) === (isBlackPiece(p) ? 1 : 0)) amb.push(legal[i]);
      }
    }
    if (amb.length) {
      var sameFile = false, sameRank = false, k;
      for (k = 0; k < amb.length; k++) {
        if ((amb[k].f & 7) === (m.f & 7)) sameFile = true;
        if ((amb[k].f >> 4) === (m.f >> 4)) sameRank = true;
      }
      if (!sameFile) s += String.fromCharCode(97 + (m.f & 7));
      else if (!sameRank) s += String.fromCharCode(49 + (m.f >> 4));
      else s += nameOfSq(m.f);
    }
    if (m.cap) s += 'x';
    s += nameOfSq(m.t);
    if (m.p) s += '=' + fenChar(m.p);
  }
  return s + sanSuffix(pos, m);
}

function sanSuffix(pos, m) {
  if (pos.variant === VAR_ANTI) return '';
  var u = makeMove(pos, m);
  var chk = inCheck(pos, pos.side);
  var mat = false;
  if (chk) { mat = legalMoves(pos).length === 0; }
  undoMove(pos, u);
  if (mat && pos.variant !== VAR_ATOMIC) return '#';
  if (chk) return '+';
  return '';
}

function moveText(pos, m) {
  var legal = legalMoves(pos);
  return moveToSan(pos, m, legal);
}


if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    EMPTY: EMPTY, PAWN: PAWN, KNIGHT: KNIGHT, BISHOP: BISHOP, ROOK: ROOK, QUEEN: QUEEN, KING: KING,
    VAR_STD: VAR_STD, VAR_ANTI: VAR_ANTI, VAR_ATOMIC: VAR_ATOMIC, VAR_CRAZY: VAR_CRAZY,
    VAR_HILL: VAR_HILL, VAR_THREE: VAR_THREE, VAR_HORDE: VAR_HORDE,
    VAR_NAMES: VAR_NAMES, VAR_SHORT: VAR_SHORT, VAR_HELP: VAR_HELP, HILL_SQ: HILL_SQ,
    newPosition: newPosition, clonePosition: clonePosition, parseFen: parseFen, toFen: toFen,
    nameOfSq: nameOfSq, sqOfName: sqOfName, fenChar: fenChar,
    inCheck: inCheck, isAttacked: isAttacked, genMoves: genMoves, legalMoves: legalMoves,
    makeMove: makeMove, undoMove: undoMove, isLegal: isLegal, moveToSan: moveToSan, moveText: moveText,
    typeOf: typeOf, isBlackPiece: isBlackPiece
  };
}
