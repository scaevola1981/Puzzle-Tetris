import React, { useId } from 'react';
import { FigurineId } from '../types/game';

export const FIGURINE_META: Record<
  FigurineId,
  { labelRo: string; shortRo: string; accent: string; glow: string }
> = {
  diamant: {
    labelRo: 'Diamant Albastru',
    shortRo: 'Diamant',
    accent: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.55)',
  },
  stea: {
    labelRo: 'Stea Aurie',
    shortRo: 'Stea',
    accent: '#FFE259',
    glow: 'rgba(255, 226, 89, 0.58)',
  },
  rubin: {
    labelRo: 'Rubin Roșu',
    shortRo: 'Rubin',
    accent: '#FB7185',
    glow: 'rgba(244, 63, 94, 0.58)',
  },
  smarald: {
    labelRo: 'Smarald Verde',
    shortRo: 'Smarald',
    accent: '#4ADE80',
    glow: 'rgba(74, 222, 128, 0.55)',
  },
  ametist: {
    labelRo: 'Ametist Mov',
    shortRo: 'Ametist',
    accent: '#C084FC',
    glow: 'rgba(192, 132, 252, 0.58)',
  },
};

interface FigurineIconProps {
  id: FigurineId;
  size?: number | string;
  className?: string;
}

/**
 * Crisp 3D faceted vector gem/figurine icon with unique gradient IDs per instance.
 */
export const FigurineIcon: React.FC<FigurineIconProps> = ({
  id,
  size = '100%',
  className,
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9]/g, '');

  const gradA = `${id}_a_${uid}`;
  const gradB = `${id}_b_${uid}`;
  const gradC = `${id}_c_${uid}`;
  const gradD = `${id}_d_${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      style={{
        display: 'block',
        filter: 'drop-shadow(0 2px 3px rgba(10, 2, 24, 0.72))',
      }}
    >
      {id === 'diamant' && (
        <>
          <defs>
            <linearGradient id={gradA} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#B8F3FF" />
              <stop offset="55%" stopColor="#26C6FF" />
              <stop offset="100%" stopColor="#0277BD" />
            </linearGradient>
            <linearGradient id={gradB} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E6FCFF" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
            <linearGradient id={gradC} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#074375" />
            </linearGradient>
          </defs>
          {/* Outer faceted diamond silhouette */}
          <polygon
            points="32,4 60,32 32,60 4,32"
            fill={`url(#${gradA})`}
            stroke="#06284A"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Top-left bright facet */}
          <polygon points="32,4 32,16 16,32 4,32" fill={`url(#${gradB})`} opacity="0.92" />
          {/* Top-right facet */}
          <polygon points="32,4 60,32 48,32 32,16" fill="#67E8F9" opacity="0.72" />
          {/* Bottom-left facet */}
          <polygon points="4,32 16,32 32,48 32,60" fill="#0284C7" opacity="0.82" />
          {/* Bottom-right shadow facet */}
          <polygon points="60,32 32,60 32,48 48,32" fill={`url(#${gradC})`} opacity="0.9" />
          {/* Inner table diamond */}
          <polygon
            points="32,16 48,32 32,48 16,32"
            fill="none"
            stroke="#E0F7FF"
            strokeWidth="1.6"
            opacity="0.85"
          />
          {/* Specular facet highlight */}
          <polygon points="32,16 42,26 32,31 22,26" fill="#FFFFFF" opacity="0.55" />
        </>
      )}

      {id === 'stea' && (
        <>
          <defs>
            <linearGradient id={gradA} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF79A" />
              <stop offset="50%" stopColor="#FFD026" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id={gradB} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="100%" stopColor="#FBBF24" />
            </linearGradient>
            <linearGradient id={gradC} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          {/* Outer star */}
          <polygon
            points="32,4 40.5,21.5 59.8,24.3 45.9,37.8 49.2,57 32,47.9 14.8,57 18.1,37.8 4.2,24.3 23.5,21.5"
            fill={`url(#${gradA})`}
            stroke="#5C2D05"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Bevel facets radiating to center (32, 33) */}
          <polygon points="32,4 32,33 23.5,21.5" fill={`url(#${gradB})`} opacity="0.95" />
          <polygon points="4.2,24.3 23.5,21.5 32,33 18.1,37.8" fill="#FDE047" opacity="0.85" />
          <polygon points="32,33 49.2,57 32,47.9" fill={`url(#${gradC})`} opacity="0.85" />
          <polygon points="59.8,24.3 45.9,37.8 32,33 40.5,21.5" fill="#F59E0B" opacity="0.72" />
          {/* Inner glossy star ridge */}
          <polygon
            points="32,14 37.2,25.5 49.6,27.3 40.6,36 42.8,48.2 32,42.3 21.2,48.2 23.4,36 14.4,27.3 26.8,25.5"
            fill="none"
            stroke="#FFFDF0"
            strokeWidth="1.4"
            opacity="0.75"
          />
          <circle cx="29" cy="24" r="3" fill="#FFFFFF" opacity="0.65" />
        </>
      )}

      {id === 'rubin' && (
        <>
          <defs>
            <linearGradient id={gradA} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FF8FA3" />
              <stop offset="48%" stopColor="#F42547" />
              <stop offset="100%" stopColor="#991B1B" />
            </linearGradient>
            <linearGradient id={gradB} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFD6DE" />
              <stop offset="100%" stopColor="#FB7185" />
            </linearGradient>
            <linearGradient id={gradC} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
          </defs>
          {/* 6-pointed hexagram ruby crystal (matching reference image) */}
          <polygon
            points="32,4 40.2,17.8 56.2,18 48.4,32 56.2,46 40.2,46.2 32,60 23.8,46.2 7.8,46 15.6,32 7.8,18 23.8,17.8"
            fill={`url(#${gradA})`}
            stroke="#4C0519"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Top-left bright bevels */}
          <polygon points="32,4 40.2,17.8 32,22 23.8,17.8" fill={`url(#${gradB})`} opacity="0.92" />
          <polygon points="7.8,18 23.8,17.8 23,32 15.6,32" fill="#FDA4AF" opacity="0.78" />
          {/* Bottom-right darker bevels */}
          <polygon points="56.2,46 40.2,46.2 41,32 48.4,32" fill={`url(#${gradC})`} opacity="0.88" />
          <polygon points="32,60 40.2,46.2 32,42 23.8,46.2" fill="#991B1B" opacity="0.85" />
          {/* Center hexagon table */}
          <polygon
            points="32,20 42.4,26 42.4,38 32,44 21.6,38 21.6,26"
            fill="#FF4D6D"
            stroke="#FFE4E6"
            strokeWidth="1.6"
            opacity="0.92"
          />
          <polygon points="32,20 42.4,26 32,32 21.6,26" fill="#FFFFFF" opacity="0.42" />
        </>
      )}

      {id === 'smarald' && (
        <>
          <defs>
            <linearGradient id={gradA} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="50%" stopColor="#22C55E" />
              <stop offset="100%" stopColor="#15803D" />
            </linearGradient>
            <linearGradient id={gradB} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ECFDF5" />
              <stop offset="100%" stopColor="#4ADE80" />
            </linearGradient>
            <linearGradient id={gradC} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#16A34A" />
              <stop offset="100%" stopColor="#064E3B" />
            </linearGradient>
          </defs>
          {/* Classic elongated emerald-cut jewel */}
          <polygon
            points="21,6 43,6 54,17 54,47 43,58 21,58 10,47 10,17"
            fill={`url(#${gradA})`}
            stroke="#052E16"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Beveled crown facets */}
          <polygon points="21,6 43,6 39,16 25,16" fill={`url(#${gradB})`} opacity="0.92" />
          <polygon points="10,17 21,6 25,16 19,22" fill="#BBF7D0" opacity="0.88" />
          <polygon points="10,17 19,22 19,42 10,47" fill="#4ADE80" opacity="0.72" />
          <polygon points="54,17 54,47 45,42 45,22" fill={`url(#${gradC})`} opacity="0.82" />
          <polygon points="21,58 43,58 39,48 25,48" fill="#065F46" opacity="0.88" />
          {/* Inner emerald step-cut table */}
          <polygon
            points="25,16 39,16 45,22 45,42 39,48 25,48 19,42 19,22"
            fill="#34D399"
            stroke="#DCFCE7"
            strokeWidth="1.6"
            opacity="0.9"
          />
          <polygon points="25,16 39,16 34,30 19,22" fill="#FFFFFF" opacity="0.48" />
        </>
      )}

      {id === 'ametist' && (
        <>
          <defs>
            <linearGradient id={gradA} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F3E8FF" />
              <stop offset="48%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#581C87" />
            </linearGradient>
            <linearGradient id={gradB} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FAF5FF" />
              <stop offset="100%" stopColor="#C084FC" />
            </linearGradient>
            <linearGradient id={gradC} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#7E22CE" />
              <stop offset="100%" stopColor="#3B0764" />
            </linearGradient>
            <linearGradient id={gradD} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#E9D5FF" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
          {/* Faceted crystal shield / octagon amethyst */}
          <polygon
            points="32,4 52,14 58,34 46,55 32,60 18,55 6,34 12,14"
            fill={`url(#${gradA})`}
            stroke="#2E0854"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <polygon points="32,4 52,14 43,23 32,17 21,23 12,14" fill={`url(#${gradB})`} opacity="0.88" />
          <polygon points="6,34 12,14 21,23 18,34" fill={`url(#${gradD})`} opacity="0.82" />
          <polygon points="58,34 46,55 32,60 32,47 43,43" fill={`url(#${gradC})`} opacity="0.88" />
          {/* Inner faceted octagon */}
          <polygon
            points="32,17 43,23 46,34 40,45 32,48 24,45 18,34 21,23"
            fill="#C084FC"
            stroke="#F3E8FF"
            strokeWidth="1.6"
            opacity="0.92"
          />
          <polygon points="32,17 43,23 32,33 21,23" fill="#FFFFFF" opacity="0.46" />
        </>
      )}
    </svg>
  );
};
