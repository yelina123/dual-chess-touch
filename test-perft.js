const C = require('./src/engine-chess.js');
const X = require('./src/engine-xq.js');

function perftC(pos, d) {
  if (d === 0) return 1;
  const ms = C.legalMoves(pos);
  let n = 0;
  for (const m of ms) { const u = C.makeMove(pos, m); n += perftC(pos, d - 1); C.undoMove(pos, u); }
  return n;
}
function perftX(pos, d) {
  if (d === 0) return 1;
  const ms = X.legalMoves(pos);
  let n = 0;
  for (const m of ms) { const u = X.makeMove(pos, m); n += perftX(pos, d - 1); X.undoMove(pos, u); }
  return n;
}
// standard chess perft from start
let p = C.newPosition(C.VAR_STD);
for (let d = 1; d <= 4; d++) { const t = Date.now(); console.log('chess perft', d, perftC(p, d), (Date.now()-t)+'ms'); }
// xiangqi
let x = X.newPosition();
for (let d = 1; d <= 3; d++) { const t = Date.now(); console.log('xq perft', d, perftX(x, d), (Date.now()-t)+'ms'); }
// variant smoke tests
for (const v of [C.VAR_ANTI, C.VAR_ATOMIC, C.VAR_CRAZY, C.VAR_HILL, C.VAR_THREE, C.VAR_HORDE]) {
  const q = C.newPosition(v); const ms = C.legalMoves(q);
  console.log('variant', C.VAR_SHORT[v], 'pieces', q.board.filter(Boolean).length, 'moves', ms.length);
}
