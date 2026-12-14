import React from 'react';
import { Piece } from '../types/game';
import { FigurineIcon } from './FigurineIcon';

interface PiecePreviewProps {
  piece: Piece;
  cellSize: number;
  gap?: number;
}

export const PiecePreview: React.FC<PiecePreviewProps> = ({ piece, cellSize, gap = 3 }) => {
  const rows = piece.matrix.length;
  const cols = piece.matrix[0].length;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, ${cellSize}px)`,
        gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
        gap,
        pointerEvents: 'none',
      }}
    >
      {piece.matrix.map((row, r) =>
        row.map((val, c) =>
          val ? (
            <div
              key={`${r}-${c}`}
              className={`candy-block candy-${piece.color}`}
              style={{ width: cellSize, height: cellSize }}
            >
              {piece.figurine && (
                <div className="block-figurine-wrap">
                  <FigurineIcon id={piece.figurine} />
                </div>
              )}
            </div>
          ) : (
            <div key={`${r}-${c}`} style={{ width: cellSize, height: cellSize }} />
          )
        )
      )}
    </div>
  );
};
