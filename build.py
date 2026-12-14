#!/usr/bin/env python3
import os, re

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, 'src')

def read(name):
    with open(os.path.join(SRC, name), encoding='utf-8') as f:
        return f.read()

css = read('style.css')
pieces = read('pieces.html')
shell = read('shell.html')
app = read('app.js')
chess = read('engine-chess.js')
xq = read('engine-xq.js')

chess_exports = """{
    EMPTY: EMPTY, PAWN: PAWN, KNIGHT: KNIGHT, BISHOP: BISHOP, ROOK: ROOK, QUEEN: QUEEN, KING: KING,
    VAR_STD: VAR_STD, VAR_ANTI: VAR_ANTI, VAR_ATOMIC: VAR_ATOMIC, VAR_CRAZY: VAR_CRAZY,
    VAR_HILL: VAR_HILL, VAR_THREE: VAR_THREE, VAR_HORDE: VAR_HORDE,
    VAR_NAMES: VAR_NAMES, VAR_SHORT: VAR_SHORT, VAR_HELP: VAR_HELP, HILL_SQ: HILL_SQ,
    newPosition: newPosition, clonePosition: clonePosition, parseFen: parseFen, toFen: toFen,
    nameOfSq: nameOfSq, sqOfName: sqOfName, fenChar: fenChar,
    inCheck: inCheck, isAttacked: isAttacked, genMoves: genMoves, legalMoves: legalMoves,
    makeMove: makeMove, undoMove: undoMove, isLegal: isLegal, moveToSan: moveToSan, moveText: moveText,
    typeOf: typeOf, isBlackPiece: isBlackPiece
  }"""

xq_exports = """{
    RED: RED, BLACK: BLACK, GENERAL: GENERAL, ADVISOR: ADVISOR, ELEPHANT: ELEPHANT,
    HORSE: HORSE, CHARIOT: CHARIOT, CANNON: CANNON, SOLDIER: SOLDIER,
    makePiece: makePiece, pieceType: pieceType, pieceColor: pieceColor,
    isRed: isRed, isBlack: isBlack, opposite: opposite,
    newPosition: newPosition, parseFen: parseFen, toFen: toFen, clonePosition: clonePosition,
    legalMoves: legalMoves, legalMovesFrom: legalMovesFrom, pseudoMovesFrom: pseudoMovesFrom,
    inCheck: inCheck, generalsFacing: generalsFacing, makeMove: makeMove, undoMove: undoMove,
    perft: perft, posKey: posKey, pieceName: pieceName, moveText: moveText,
    findGeneral: findGeneral, inPalace: inPalace, idx: idx, rowOf: rowOf, colOf: colOf,
    inBoard: inBoard, onOwnSide: onOwnSide
  }"""

chess_block = "var ChessEngine = (function () {\n" + chess + "\n  return " + chess_exports + ";\n})();"
xq_block = "var XiangqiEngine = (function () {\n" + xq + "\n  return " + xq_exports + ";\n})();"

html = shell
html = html.replace('/*__CSS__*/', css)
html = html.replace('<!--__PIECES__-->', pieces)
html = html.replace('/*__ENGINE_CHESS__*/', chess_block)
html = html.replace('/*__ENGINE_XQ__*/', xq_block)
html = html.replace('/*__APP__*/', app)

out = os.path.join(BASE, 'index.html')
with open(out, 'w', encoding='utf-8') as f:
    f.write(html)

print('built', out, len(html), 'bytes')