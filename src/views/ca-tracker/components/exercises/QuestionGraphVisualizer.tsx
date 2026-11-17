import React from 'react';
import { cn } from '@/lib/utils';
import { ExerciseQuestion } from '@/types/ca';

interface QuestionGraphVisualizerProps {
  question: ExerciseQuestion;
  className?: string;
}

/**
 * QuestionGraphVisualizer renders vector-crisp, interactive SVG illustrations
 * for CA Foundation quantitative aptitude and business economics questions.
 * Built with Apple HIG continuous curves, glassy materials, and dual-theme parity.
 */
export const QuestionGraphVisualizer: React.FC<QuestionGraphVisualizerProps> = ({
  question,
  className,
}) => {
  const type = question.diagramType || getDiagramTypeFromId(question.id);

  if (!type) return null;

  return (
    <div
      className={cn(
        'w-full max-w-xl mx-auto my-4 p-4 sm:p-5 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.4)] flex flex-col items-center justify-center select-none',
        className
      )}
    >
      <div className="w-full flex items-center justify-between mb-2 px-1">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Figure Illustration
        </span>
        <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500">
          Vector Diagram
        </span>
      </div>

      <div className="w-full overflow-x-auto flex justify-center py-1">
        {renderSvgDiagram(type)}
      </div>
    </div>
  );
};

function getDiagramTypeFromId(id: string): string | null {
  const mapping: Record<string, string> = {
    'qa-ch03-q001': 'linear-inequalities-dietitian-region',
    'qa-ch03-q002': 'linear-inequalities-dietitian-region',
    'qa-ch03-q003': 'linear-inequalities-common-region-1',
    'qa-ch03-q004': 'linear-inequalities-shaded-polygon',
    'qa-ch03-q005': 'linear-inequalities-first-quadrant',
    'qa-ch03-q007': 'linear-inequalities-origin-line',
    'qa-ch03-q008': 'linear-inequalities-three-lines',
    'qa-ch03-q009': 'linear-inequalities-bounded-polygon',
    'qa-ch03-q010': 'linear-inequalities-corner-points',
    'beco-ch02-q090': 'economics-budget-line',
    'beco-ch02-q108': 'economics-cross-demand-substitutes',
    'beco-ch02-q109': 'economics-demand-leftward-shift-inferior',
    'beco-ch02-q110': 'economics-supply-leftward-shift',
    'beco-ch02-q115': 'economics-indifference-curve-budget-line',
    'beco-ch02-q116': 'economics-indifference-curve-budget-line',
    'beco-ch02-q117': 'economics-consumer-surplus-fall-in-price',
    'beco-ch02-q118': 'economics-consumer-surplus-fall-in-price',
    'beco-ch03-q067': 'economics-marginal-product-labour',
    'beco-ch03-q078': 'economics-atc-avc-afc-curves',
    'beco-ch04-q075': 'economics-firm-shutdown-price',
    'beco-ch06-u2-q009': 'economics-keynesian-cross',
  };
  return mapping[id] || null;
}

function renderSvgDiagram(type: string): React.ReactNode {
  switch (type) {
    // ------------------------------------------------------------------------
    // 1. Dietitian Linear Programming Feasible Region (QA Ch 3 Q1 & Q2)
    // ------------------------------------------------------------------------
    case 'linear-inequalities-dietitian-region':
      return (
        <svg viewBox="0 0 460 300" className="w-full max-w-[440px] h-auto font-sans">
          <defs>
            <linearGradient id="dietitianShade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.15" />
            </linearGradient>
            <pattern id="diagonalHatch" width="10" height="10" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="0" y2="10" stroke="#10b981" strokeWidth="1.2" strokeOpacity="0.3" />
            </pattern>
          </defs>

          {/* Coordinate Grid Background */}
          <rect x="50" y="30" width="370" height="230" fill="currentColor" className="text-black/[0.015] dark:text-white/[0.02]" />

          {/* Shaded Feasible Region (Unbounded region above all 4 constraint lines) */}
          <polygon
            points="50,45 105,45 110,80 160,130 220,180 340,215 410,215 410,30 50,30"
            fill="url(#dietitianShade)"
          />
          <polygon
            points="50,45 105,45 110,80 160,130 220,180 340,215 410,215 410,30 50,30"
            fill="url(#diagonalHatch)"
          />

          {/* Axes */}
          <line x1="50" y1="260" x2="420" y2="260" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="420,256 428,260 420,264" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="50" y1="260" x2="50" y2="20" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="46,20 50,12 54,20" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          {/* Axis Labels */}
          <text x="425" y="278" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">X (Food I)</text>
          <text x="18" y="22" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Y (Food II)</text>
          <text x="36" y="275" className="text-[11px] font-mono fill-zinc-400">O (0,0)</text>

          {/* Boundary Lines */}
          {/* L1: 2x + y = 9 */}
          <line x1="50" y1="45" x2="220" y2="260" stroke="#ef4444" strokeWidth="2" />
          <text x="155" y="60" className="text-[11px] font-mono font-bold fill-rose-500">L1: 2x+y=9</text>

          {/* L2: x + y = 7 */}
          <line x1="50" y1="90" x2="260" y2="260" stroke="#f59e0b" strokeWidth="2" />
          <text x="215" y="105" className="text-[11px] font-mono font-bold fill-amber-500">L2: x+y=7</text>

          {/* L3: x + 2y = 10 */}
          <line x1="50" y1="135" x2="350" y2="260" stroke="#3b82f6" strokeWidth="2" />
          <text x="300" y="155" className="text-[11px] font-mono font-bold fill-blue-500">L3: x+2y=10</text>

          {/* L4: 2x + 3y = 12 */}
          <line x1="50" y1="160" x2="400" y2="260" stroke="#8b5cf6" strokeWidth="2" />
          <text x="340" y="235" className="text-[11px] font-mono font-bold fill-purple-500">L4: 2x+3y=12</text>

          {/* Callout Tag: Feasible Region */}
          <g transform="translate(180, 50)">
            <rect x="0" y="0" width="165" height="26" rx="6" fill="#10b981" fillOpacity="0.15" stroke="#10b981" strokeWidth="1" />
            <text x="82" y="17" textAnchor="middle" className="text-[11px] font-bold fill-emerald-600 dark:fill-emerald-400">
              Shaded Feasible Region (≥)
            </text>
          </g>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 2. Common Feasible Region - 4 Lines (QA Ch 3 Q3)
    // ------------------------------------------------------------------------
    case 'linear-inequalities-common-region-1':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          <defs>
            <linearGradient id="boundedPolyShade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Axes */}
          <line x1="50" y1="240" x2="400" y2="240" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="400,236 408,240 400,244" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="50" y1="240" x2="50" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="46,30 50,22 54,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          {/* Labels */}
          <text x="405" y="255" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">X</text>
          <text x="30" y="30" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Y</text>

          {/* Shaded Bounded Polygon */}
          <polygon points="100,140 180,60 270,120 200,200" fill="url(#boundedPolyShade)" stroke="#3b82f6" strokeWidth="1.5" />

          {/* Boundary Lines */}
          <line x1="50" y1="60" x2="230" y2="240" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="140" y="100" className="text-[10px] font-mono fill-amber-500 font-bold">L1: 3x+y=6</text>

          <line x1="50" y1="120" x2="290" y2="240" stroke="#10b981" strokeWidth="1.5" />
          <text x="210" y="145" className="text-[10px] font-mono fill-emerald-500 font-bold">L2: x+y=4</text>

          <line x1="50" y1="40" x2="330" y2="240" stroke="#6366f1" strokeWidth="1.5" />
          <text x="260" y="85" className="text-[10px] font-mono fill-indigo-500 font-bold">L4: x+y=6</text>

          {/* Region Label */}
          <rect x="130" y="130" width="125" height="22" rx="4" fill="white" className="dark:fill-zinc-800" stroke="#3b82f6" strokeWidth="1" />
          <text x="192" y="145" textAnchor="middle" className="text-[10px] font-bold fill-blue-600 dark:fill-blue-400">
            Bounded Polygon
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 3. Shaded Polygon - 2 Lines (QA Ch 3 Q4)
    // ------------------------------------------------------------------------
    case 'linear-inequalities-shaded-polygon':
      return (
        <svg viewBox="0 0 420 280" className="w-full max-w-[400px] h-auto font-sans">
          <defs>
            <linearGradient id="originPolyShade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Axes */}
          <line x1="60" y1="230" x2="380" y2="230" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="380,226 388,230 380,234" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="60" y1="230" x2="60" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="56,30 60,22 64,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          <text x="385" y="246" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">x₁</text>
          <text x="36" y="32" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">x₂</text>
          <text x="44" y="246" className="text-[11px] font-mono fill-zinc-400">O</text>

          {/* Shaded Feasible Polygon bounded by origin */}
          <polygon points="60,230 60,90 150,140 230,230" fill="url(#originPolyShade)" stroke="#0ea5e9" strokeWidth="1.5" />

          {/* Lines */}
          <line x1="60" y1="90" x2="300" y2="230" stroke="#0ea5e9" strokeWidth="2" />
          <text x="210" y="150" className="text-[11px] font-mono font-bold fill-sky-600 dark:fill-sky-400">x₁ + x₂ = 2</text>

          <line x1="60" y1="40" x2="200" y2="230" stroke="#f59e0b" strokeWidth="2" />
          <text x="145" y="70" className="text-[11px] font-mono font-bold fill-amber-500">2x₁ + x₂ = 4</text>

          {/* Corner points */}
          <circle cx="60" cy="230" r="3.5" fill="#0ea5e9" />
          <circle cx="60" cy="90" r="3.5" fill="#0ea5e9" />
          <circle cx="230" cy="230" r="3.5" fill="#0ea5e9" />

          <text x="110" y="195" className="text-[11px] font-bold fill-sky-700 dark:fill-sky-300">
            Shaded (≤ 2, ≤ 4)
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 4. First Quadrant Coordinates (QA Ch 3 Q5)
    // ------------------------------------------------------------------------
    case 'linear-inequalities-first-quadrant':
      return (
        <svg viewBox="0 0 380 260" className="w-full max-w-[360px] h-auto font-sans">
          {/* Shaded First Quadrant */}
          <rect x="190" y="20" width="160" height="110" fill="#10b981" fillOpacity="0.15" />

          {/* Axes */}
          <line x1="30" y1="130" x2="350" y2="130" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="350,126 358,130 350,134" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="190" y1="240" x2="190" y2="20" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="186,20 190,12 194,20" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          <text x="355" y="145" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">x₁</text>
          <text x="198" y="24" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">x₂</text>

          {/* Quadrant Markers */}
          <text x="240" y="75" className="text-[13px] font-bold fill-emerald-600 dark:fill-emerald-400">
            Quadrant I (x₁ ≥ 0, x₂ ≥ 0)
          </text>
          <text x="80" y="75" className="text-[11px] font-medium fill-zinc-400">Quadrant II</text>
          <text x="80" y="195" className="text-[11px] font-medium fill-zinc-400">Quadrant III</text>
          <text x="240" y="195" className="text-[11px] font-medium fill-zinc-400">Quadrant IV</text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 5. Origin Line (QA Ch 3 Q7)
    // ------------------------------------------------------------------------
    case 'linear-inequalities-origin-line':
      return (
        <svg viewBox="0 0 400 260" className="w-full max-w-[380px] h-auto font-sans">
          <defs>
            <linearGradient id="originLineShade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#ec4899" stopOpacity="0.1" />
            </linearGradient>
          </defs>

          {/* Axes */}
          <line x1="50" y1="210" x2="360" y2="210" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="360,206 368,210 360,214" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="70" y1="230" x2="70" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="66,30 70,22 74,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          {/* Shaded Half Plane below line */}
          <polygon points="70,210 340,75 340,210" fill="url(#originLineShade)" stroke="#8b5cf6" strokeWidth="1" />

          {/* Line -x1 + 2x2 = 0 (x2 = 0.5 x1) */}
          <line x1="70" y1="210" x2="350" y2="70" stroke="#8b5cf6" strokeWidth="2.5" />
          <text x="250" y="65" className="text-[11px] font-mono font-bold fill-purple-600 dark:fill-purple-400">
            -x₁ + 2x₂ = 0
          </text>

          <text x="210" y="170" className="text-[11px] font-bold fill-purple-700 dark:fill-purple-300">
            Shaded: -x₁ + 2x₂ ≤ 0
          </text>
          <text x="365" y="225" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">x₁</text>
          <text x="50" y="30" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">x₂</text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 6. Three-Lines Bounded Feasible Polygon (QA Ch 3 Q8 & Q9)
    // ------------------------------------------------------------------------
    case 'linear-inequalities-three-lines':
    case 'linear-inequalities-bounded-polygon':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          <defs>
            <linearGradient id="poly3Shade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#059669" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.15" />
            </linearGradient>
          </defs>

          {/* Axes */}
          <line x1="50" y1="240" x2="400" y2="240" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="400,236 408,240 400,244" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="50" y1="240" x2="50" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="46,30 50,22 54,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          {/* Feasible Polygon */}
          <polygon points="50,240 50,150 140,110 230,150 280,240" fill="url(#poly3Shade)" stroke="#059669" strokeWidth="2" />

          {/* Boundary lines */}
          <line x1="50" y1="120" x2="350" y2="240" stroke="#f59e0b" strokeWidth="1.5" />
          <text x="260" y="195" className="text-[10px] font-mono fill-amber-500 font-bold">L1: x₁+x₂=12</text>

          <line x1="50" y1="50" x2="290" y2="240" stroke="#ef4444" strokeWidth="1.5" />
          <text x="180" y="85" className="text-[10px] font-mono fill-rose-500 font-bold">L2: 5x₁+2x₂=50</text>

          <line x1="50" y1="160" x2="380" y2="240" stroke="#3b82f6" strokeWidth="1.5" />
          <text x="290" y="225" className="text-[10px] font-mono fill-blue-500 font-bold">L3: x₁+3x₂=30</text>

          <text x="110" y="190" className="text-[11px] font-bold fill-emerald-700 dark:fill-emerald-300">
            Bounded Convex Region
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 7. Corner Points Coordinates (QA Ch 3 Q10)
    // ------------------------------------------------------------------------
    case 'linear-inequalities-corner-points':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          <defs>
            <linearGradient id="cornerPolyShade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.15" />
            </linearGradient>
          </defs>

          {/* Axes */}
          <line x1="60" y1="230" x2="390" y2="230" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="390,226 398,230 390,234" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="60" y1="230" x2="60" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="56,30 60,22 64,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          {/* Polygon (0,0), (0,4), (20/11, 36/11), (4,0) */}
          <polygon points="60,230 60,90 130,115 210,230" fill="url(#cornerPolyShade)" stroke="#3b82f6" strokeWidth="2" />

          {/* Lines */}
          <line x1="60" y1="90" x2="340" y2="230" stroke="#f59e0b" strokeWidth="1.5" />
          <text x="240" y="165" className="text-[10px] font-mono fill-amber-500 font-bold">2x+5y=20</text>

          <line x1="60" y1="40" x2="210" y2="230" stroke="#10b981" strokeWidth="1.5" />
          <text x="145" y="70" className="text-[10px] font-mono fill-emerald-500 font-bold">3x+2y=12</text>

          {/* Vertices */}
          <circle cx="60" cy="230" r="4" fill="#3b82f6" />
          <text x="68" y="246" className="text-[10px] font-mono font-bold fill-zinc-700 dark:fill-zinc-300">(0,0)</text>

          <circle cx="60" cy="90" r="4" fill="#3b82f6" />
          <text x="24" y="93" className="text-[10px] font-mono font-bold fill-zinc-700 dark:fill-zinc-300">(0,4)</text>

          <circle cx="210" cy="230" r="4" fill="#3b82f6" />
          <text x="200" y="246" className="text-[10px] font-mono font-bold fill-zinc-700 dark:fill-zinc-300">(4,0)</text>

          <circle cx="130" cy="115" r="4" fill="#ef4444" />
          <text x="138" y="112" className="text-[10px] font-mono font-bold fill-rose-600 dark:fill-rose-400">
            (20/11, 36/11)
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 8. Economics: Consumer Budget Line (Eco Ch 2 Q90)
    // ------------------------------------------------------------------------
    case 'economics-budget-line':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          <defs>
            <linearGradient id="budgetSetShade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.1" />
            </linearGradient>
          </defs>

          {/* Axes */}
          <line x1="60" y1="230" x2="400" y2="230" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="400,226 408,230 400,234" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="60" y1="230" x2="60" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="56,30 60,22 64,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          {/* Axis Labels */}
          <text x="280" y="258" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">
            Chocolates (Units) [P = ₹10]
          </text>
          <text x="14" y="24" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">
            Ice Cream [P = ₹20]
          </text>

          {/* Shaded Budget Set */}
          <polygon points="60,230 60,60 340,230" fill="url(#budgetSetShade)" />

          {/* Budget Line */}
          <line x1="60" y1="60" x2="340" y2="230" stroke="#0284c7" strokeWidth="2.5" />

          {/* Intercepts */}
          <circle cx="60" cy="60" r="4.5" fill="#0284c7" />
          <text x="15" y="65" className="text-[11px] font-mono font-bold fill-sky-600 dark:fill-sky-400">45</text>

          <circle cx="340" cy="230" r="4.5" fill="#0284c7" />
          <text x="333" y="248" className="text-[11px] font-mono font-bold fill-sky-600 dark:fill-sky-400">90</text>

          {/* Equation Badge */}
          <g transform="translate(140, 110)">
            <rect x="0" y="0" width="160" height="26" rx="6" fill="white" className="dark:fill-zinc-800" stroke="#0284c7" strokeWidth="1" />
            <text x="80" y="17" textAnchor="middle" className="text-[11px] font-bold fill-sky-700 dark:fill-sky-300">
              Budget: 20Y + 10X = 900
            </text>
          </g>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 9. Economics: Cross Demand Curve for Substitutes (Eco Ch 2 Q108)
    // ------------------------------------------------------------------------
    case 'economics-cross-demand-substitutes':
      return (
        <svg viewBox="0 0 420 280" className="w-full max-w-[400px] h-auto font-sans">
          {/* Axes */}
          <line x1="60" y1="230" x2="380" y2="230" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="380,226 388,230 380,234" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="60" y1="230" x2="60" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="56,30 60,22 64,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          {/* Labels */}
          <text x="210" y="258" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">
            Quantity Demanded of Good Y (Q_y)
          </text>
          <text x="18" y="26" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">
            Price of Good X (P_x)
          </text>

          {/* Upward Sloping Curve for Substitutes */}
          <path d="M 80,200 Q 180,150 330,60" fill="none" stroke="#10b981" strokeWidth="3" />
          <text x="338" y="65" className="text-[12px] font-bold fill-emerald-600 dark:fill-emerald-400">D_xy</text>

          {/* Positive Slope Annotation */}
          <g transform="translate(100, 100)">
            <rect x="0" y="0" width="170" height="28" rx="6" fill="#10b981" fillOpacity="0.12" stroke="#10b981" strokeWidth="1" />
            <text x="85" y="18" textAnchor="middle" className="text-[11px] font-bold fill-emerald-700 dark:fill-emerald-300">
              Positive Slope (Substitutes: E_c &gt; 0)
            </text>
          </g>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 10. Economics: Supply Leftward Shift (Eco Ch 2 Q110)
    // ------------------------------------------------------------------------
    case 'economics-supply-leftward-shift':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          {/* Axes */}
          <line x1="60" y1="230" x2="390" y2="230" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="390,226 398,230 390,234" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="60" y1="230" x2="60" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="56,30 60,22 64,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          <text x="395" y="246" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Q</text>
          <text x="40" y="28" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">P</text>

          {/* Demand Curve D */}
          <line x1="80" y1="60" x2="340" y2="210" stroke="#3b82f6" strokeWidth="2.5" />
          <text x="345" y="215" className="text-[11px] font-bold fill-blue-500">D</text>

          {/* Original Supply S1 */}
          <line x1="120" y1="220" x2="320" y2="50" stroke="#6b7280" strokeWidth="2" strokeDasharray="3 3" />
          <text x="325" y="55" className="text-[11px] font-mono fill-zinc-500 font-bold">S₁</text>

          {/* Shifted Supply S2 (Leftward) */}
          <line x1="70" y1="220" x2="270" y2="50" stroke="#ef4444" strokeWidth="2.5" />
          <text x="275" y="55" className="text-[11px] font-mono fill-rose-500 font-bold">S₂</text>

          {/* Leftward shift arrow */}
          <path d="M 240,110 L 190,110" stroke="#ef4444" strokeWidth="2" markerEnd="url(#arrow)" />
          <polygon points="190,107 182,110 190,113" fill="#ef4444" />
          <text x="175" y="98" className="text-[10px] font-bold fill-rose-600 dark:fill-rose-400">
            Supply Decreases (←)
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 11. Economics: Total & Marginal Product of Labour (Eco Ch 3 Q67)
    // ------------------------------------------------------------------------
    case 'economics-marginal-product-labour':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          {/* Axes */}
          <line x1="50" y1="200" x2="400" y2="200" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="400,196 408,200 400,204" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="50" y1="250" x2="50" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="46,30 50,22 54,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          {/* Zero line on Y for MP negative region */}
          <line x1="50" y1="200" x2="400" y2="200" stroke="currentColor" className="text-zinc-300 dark:text-zinc-700" strokeWidth="1" strokeDasharray="2 2" />

          <text x="360" y="222" className="text-[11px] font-bold fill-zinc-800 dark:fill-zinc-200">Labour (Units)</text>
          <text x="25" y="28" className="text-[11px] font-bold fill-zinc-800 dark:fill-zinc-200">Output (TP, MP)</text>

          {/* Total Product Curve TP */}
          <path d="M 50,200 Q 150,50 280,45 T 370,70" fill="none" stroke="#3b82f6" strokeWidth="2.5" />
          <text x="375" y="75" className="text-[11px] font-bold fill-blue-500">TP</text>

          {/* Marginal Product Curve MP */}
          <path d="M 50,150 Q 120,80 200,140 T 320,200 L 360,235" fill="none" stroke="#f59e0b" strokeWidth="2.5" />
          <text x="365" y="240" className="text-[11px] font-bold fill-amber-500">MP</text>

          {/* L = 3 and L = 6 Callout Markers */}
          <circle cx="200" cy="140" r="3.5" fill="#f59e0b" />
          <text x="180" y="130" className="text-[9px] font-mono font-bold fill-amber-600">L=3 (MP=6)</text>

          <circle cx="360" cy="235" r="3.5" fill="#ef4444" />
          <text x="300" y="250" className="text-[9px] font-mono font-bold fill-rose-600">L=6 (MP &lt; 0 Negative)</text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 12. Economics: Cost Curves ATC, AVC, AFC (Eco Ch 3 Q78)
    // ------------------------------------------------------------------------
    case 'economics-atc-avc-afc-curves':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          {/* Axes */}
          <line x1="50" y1="240" x2="400" y2="240" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="400,236 408,240 400,244" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="50" y1="240" x2="50" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="46,30 50,22 54,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          <text x="390" y="256" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Output (Q)</text>
          <text x="25" y="26" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Cost (₹)</text>

          {/* Average Total Cost (ATC) */}
          <path d="M 70,60 Q 200,130 360,75" fill="none" stroke="#3b82f6" strokeWidth="2.5" />
          <text x="365" y="80" className="text-[11px] font-bold fill-blue-500">ATC</text>

          {/* Average Variable Cost (AVC) */}
          <path d="M 70,120 Q 200,165 360,95" fill="none" stroke="#10b981" strokeWidth="2.5" />
          <text x="365" y="105" className="text-[11px] font-bold fill-emerald-500">AVC</text>

          {/* Average Fixed Cost (AFC) */}
          <path d="M 70,150 Q 150,210 360,230" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="3 3" />
          <text x="365" y="235" className="text-[11px] font-bold fill-amber-500">AFC</text>

          {/* Vertical Gap Annotation */}
          <line x1="310" y1="80" x2="310" y2="108" stroke="#ef4444" strokeWidth="1.5" />
          <text x="235" y="98" className="text-[10px] font-bold fill-rose-600 dark:fill-rose-400">
            Gap = AFC → 0
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 13. Economics: Firm Shutdown Price (Eco Ch 4 Q75)
    // ------------------------------------------------------------------------
    case 'economics-firm-shutdown-price':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          {/* Axes */}
          <line x1="50" y1="240" x2="400" y2="240" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="400,236 408,240 400,244" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="50" y1="240" x2="50" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="46,30 50,22 54,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          <text x="390" y="256" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Output (Q)</text>
          <text x="18" y="26" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Price, Cost</text>

          {/* Marginal Cost MC */}
          <path d="M 80,180 Q 150,200 320,40" fill="none" stroke="#ef4444" strokeWidth="2.5" />
          <text x="325" y="45" className="text-[11px] font-bold fill-rose-500">MC</text>

          {/* ATC and AVC */}
          <path d="M 90,80 Q 220,120 340,90" fill="none" stroke="#3b82f6" strokeWidth="2" />
          <text x="345" y="95" className="text-[10px] font-bold fill-blue-500">ATC</text>

          <path d="M 90,140 Q 200,165 340,130" fill="none" stroke="#10b981" strokeWidth="2" />
          <text x="345" y="135" className="text-[10px] font-bold fill-emerald-500">AVC</text>

          {/* Price Lines */}
          <line x1="50" y1="75" x2="360" y2="75" stroke="#6366f1" strokeWidth="1" strokeDasharray="3 3" />
          <text x="25" y="78" className="text-[10px] font-mono font-bold fill-indigo-500">P₄</text>

          <line x1="50" y1="110" x2="360" y2="110" stroke="#0ea5e9" strokeWidth="1" strokeDasharray="3 3" />
          <text x="25" y="113" className="text-[10px] font-mono font-bold fill-sky-500">P₃</text>

          <line x1="50" y1="160" x2="360" y2="160" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="22" y="163" className="text-[10px] font-mono font-bold fill-amber-500">P₂ (Shutdown)</text>

          {/* P1 below minimum AVC */}
          <line x1="50" y1="205" x2="360" y2="205" stroke="#ef4444" strokeWidth="2" />
          <text x="18" y="209" className="text-[11px] font-mono font-bold fill-rose-600 dark:fill-rose-400">P₁ (&lt; min AVC)</text>

          <rect x="140" y="215" width="180" height="20" rx="4" fill="#ef4444" fillOpacity="0.1" />
          <text x="230" y="229" textAnchor="middle" className="text-[10px] font-bold fill-rose-600 dark:fill-rose-400">
            At P₁, Firm Shuts Down (Output = 0)
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 14. Economics: Demand Leftward Shift - Inferior Good (Eco Ch 2 Q109)
    // ------------------------------------------------------------------------
    case 'economics-demand-leftward-shift-inferior':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          {/* Axes */}
          <line x1="50" y1="240" x2="400" y2="240" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="400,236 408,240 400,244" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="50" y1="240" x2="50" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="46,30 50,22 54,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          <text x="390" y="256" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Quantity Demanded (Q)</text>
          <text x="20" y="26" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Price (P)</text>
          <text x="36" y="254" className="text-[11px] font-mono fill-zinc-400">O</text>

          {/* D1 (Initial Demand Curve) */}
          <line x1="140" y1="50" x2="350" y2="230" stroke="#3b82f6" strokeWidth="2.5" />
          <text x="355" y="235" className="text-[12px] font-bold fill-blue-600 dark:fill-blue-400">D₁</text>

          {/* D2 (Shifted Leftward) */}
          <line x1="80" y1="50" x2="290" y2="230" stroke="#ef4444" strokeWidth="2.5" />
          <text x="295" y="235" className="text-[12px] font-bold fill-rose-600 dark:fill-rose-400">D₂</text>

          {/* Shift Arrow */}
          <line x1="250" y1="130" x2="190" y2="130" stroke="#ef4444" strokeWidth="2" strokeDasharray="3 3" />
          <polygon points="190,126 182,130 190,134" fill="#ef4444" />
          <text x="220" y="122" textAnchor="middle" className="text-[10px] font-bold fill-rose-600 dark:fill-rose-400">
            Shift Left
          </text>

          {/* Annotation Card */}
          <rect x="75" y="20" width="310" height="24" rx="6" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.06]" />
          <text x="230" y="36" textAnchor="middle" className="text-[10px] font-medium fill-zinc-700 dark:fill-zinc-300">
            Inferior Good: Income ↑ ⇒ Demand Shifts Leftward (D₁ → D₂)
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 15. Economics: Indifference Curve & Budget Line (Eco Ch 2 Q115 & Q116)
    // ------------------------------------------------------------------------
    case 'economics-indifference-curve-budget-line':
      return (
        <svg viewBox="0 0 460 300" className="w-full max-w-[440px] h-auto font-sans">
          {/* Axes */}
          <line x1="60" y1="250" x2="420" y2="250" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="420,246 428,250 420,254" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="60" y1="250" x2="60" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="56,30 60,22 64,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          <text x="415" y="268" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Good X</text>
          <text x="25" y="26" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Good Y</text>
          <text x="44" y="265" className="text-[11px] font-mono fill-zinc-400">O</text>

          {/* Budget Line MN */}
          <line x1="60" y1="50" x2="380" y2="250" stroke="#10b981" strokeWidth="2.5" />
          <text x="42" y="55" className="text-[12px] font-bold fill-emerald-600">M</text>
          <text x="382" y="265" className="text-[12px] font-bold fill-emerald-600">N</text>

          {/* Indifference Curve IC1 (intersecting MN at B and K) */}
          <path d="M 80,60 Q 140,165 350,225" fill="none" stroke="#6366f1" strokeWidth="2" strokeDasharray="4 3" />
          <text x="355" y="228" className="text-[11px] font-bold fill-indigo-500">IC₁</text>

          {/* Indifference Curve IC2 (tangent to MN at E) */}
          <path d="M 120,60 Q 185,150 380,195" fill="none" stroke="#3b82f6" strokeWidth="2.5" />
          <text x="385" y="198" className="text-[11px] font-bold fill-blue-600 dark:fill-blue-400">IC₂ (Higher Utility)</text>

          {/* Points on Budget Line */}
          {/* Point B */}
          <circle cx="120" cy="88" r="4.5" fill="#ef4444" stroke="#fff" strokeWidth="1.5" />
          <text x="130" y="86" className="text-[11px] font-bold fill-rose-600 dark:fill-rose-400">B (MRS &gt; Px/Py)</text>

          {/* Point K */}
          <circle cx="310" cy="206" r="4.5" fill="#f59e0b" stroke="#fff" strokeWidth="1.5" />
          <text x="320" y="210" className="text-[11px] font-bold fill-amber-600 dark:fill-amber-400">K</text>

          {/* Tangency Point E */}
          <circle cx="210" cy="144" r="5" fill="#10b981" stroke="#fff" strokeWidth="2" />
          <text x="220" y="142" className="text-[11px] font-bold fill-emerald-600">E (Optimal)</text>

          {/* Advice Annotation */}
          <rect x="70" y="260" width="320" height="26" rx="6" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.06]" />
          <text x="230" y="277" textAnchor="middle" className="text-[10px] font-semibold fill-zinc-700 dark:fill-zinc-300">
            At Point B: Consumer should consume more X &amp; less Y to reach E
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 16. Economics: Consumer Surplus Fall in Price (Eco Ch 2 Q117 & Q118)
    // ------------------------------------------------------------------------
    case 'economics-consumer-surplus-fall-in-price':
      return (
        <svg viewBox="0 0 460 300" className="w-full max-w-[440px] h-auto font-sans">
          <defs>
            <linearGradient id="rectSurplus" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id="triSurplus" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.1" />
            </linearGradient>
          </defs>

          {/* Axes */}
          <line x1="60" y1="240" x2="420" y2="240" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="420,236 428,240 420,244" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="60" y1="240" x2="60" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="56,30 60,22 64,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          <text x="415" y="256" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Quantity (Q)</text>
          <text x="25" y="26" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Price (P)</text>
          <text x="44" y="254" className="text-[11px] font-mono fill-zinc-400">O</text>

          {/* Price Levels E and F */}
          {/* Price E (Initial) */}
          <line x1="60" y1="90" x2="210" y2="90" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="42" y="94" className="text-[12px] font-bold fill-amber-600 dark:fill-amber-400">E</text>

          {/* Price F (New lower price) */}
          <line x1="60" y1="160" x2="310" y2="160" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="3 3" />
          <text x="42" y="164" className="text-[12px] font-bold fill-blue-600 dark:fill-blue-400">F</text>

          {/* Quantity drops */}
          <line x1="210" y1="90" x2="210" y2="240" stroke="#71717a" strokeWidth="1" strokeDasharray="2 2" />
          <text x="206" y="256" className="text-[11px] font-bold fill-zinc-700 dark:fill-zinc-300">R</text>

          <line x1="310" y1="160" x2="310" y2="240" stroke="#71717a" strokeWidth="1" strokeDasharray="2 2" />
          <text x="306" y="256" className="text-[11px] font-bold fill-zinc-700 dark:fill-zinc-300">C</text>

          {/* Shaded Areas */}
          {/* Rectangle EFGR */}
          <polygon points="60,90 210,90 210,160 60,160" fill="url(#rectSurplus)" stroke="#3b82f6" strokeWidth="1" />
          <text x="135" y="130" textAnchor="middle" className="text-[11px] font-bold fill-blue-700 dark:fill-blue-300">
            EFGR
          </text>

          {/* Triangle RGC */}
          <polygon points="210,90 310,160 210,160" fill="url(#triSurplus)" stroke="#10b981" strokeWidth="1" />
          <text x="245" y="145" textAnchor="middle" className="text-[10px] font-bold fill-emerald-700 dark:fill-emerald-300">
            RGC
          </text>

          {/* Demand Curve */}
          <line x1="100" y1="35" x2="370" y2="210" stroke="#ef4444" strokeWidth="2.5" />
          <text x="90" y="32" className="text-[12px] font-bold fill-rose-500">A</text>
          <text x="375" y="215" className="text-[12px] font-bold fill-rose-500">Demand (D)</text>

          {/* Point G */}
          <circle cx="210" cy="160" r="3.5" fill="#3b82f6" />
          <text x="215" y="172" className="text-[10px] font-mono font-bold fill-blue-600">G</text>

          <rect x="70" y="265" width="320" height="24" rx="6" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.06]" />
          <text x="230" y="280" textAnchor="middle" className="text-[10px] font-semibold fill-zinc-700 dark:fill-zinc-300">
            Price E → F: Consumer Surplus Increases by Area EFCR (EFGR + RGC)
          </text>
        </svg>
      );

    // ------------------------------------------------------------------------
    // 17. Economics: Keynesian Cross Equilibrium (Eco Ch 6 Q9)
    // ------------------------------------------------------------------------
    case 'economics-keynesian-cross':
      return (
        <svg viewBox="0 0 440 280" className="w-full max-w-[420px] h-auto font-sans">
          {/* Axes */}
          <line x1="50" y1="240" x2="400" y2="240" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="400,236 408,240 400,244" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />
          <line x1="50" y1="240" x2="50" y2="30" stroke="currentColor" className="text-zinc-600 dark:text-zinc-300" strokeWidth="2" />
          <polygon points="46,30 50,22 54,30" fill="currentColor" className="text-zinc-600 dark:text-zinc-300" />

          <text x="370" y="256" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">National Output / Income (Y)</text>
          <text x="18" y="26" className="text-[12px] font-bold fill-zinc-800 dark:fill-zinc-200">Aggregate Demand (AD)</text>
          <text x="36" y="254" className="text-[11px] font-mono fill-zinc-400">O</text>

          {/* 45-degree Guide Line */}
          <line x1="50" y1="240" x2="340" y2="40" stroke="#71717a" strokeWidth="1.8" strokeDasharray="4 3" />
          <text x="330" y="32" className="text-[11px] font-bold fill-zinc-600 dark:fill-zinc-300">45° Line (Y = AD)</text>

          {/* Aggregate Demand Line AD = C + I + G + NX */}
          <line x1="50" y1="160" x2="360" y2="80" stroke="#3b82f6" strokeWidth="2.5" />
          <text x="365" y="85" className="text-[11px] font-bold fill-blue-600 dark:fill-blue-400">AD = C + I + G + NX</text>

          {/* Autonomous Expenditure Intercept */}
          <text x="12" y="164" className="text-[10px] font-mono font-bold fill-zinc-500">A (C₀+I₀)</text>

          {/* Equilibrium Point E */}
          {/* Intersection: 45 line goes from (50, 240) to (340, 40) => slope -200/290 = -0.6896
             AD line from (50, 160) to (360, 80) => slope -80/310 = -0.258
             Intersection approx x = 210, y = 120 */}
          <circle cx="210" cy="120" r="5" fill="#10b981" stroke="#fff" strokeWidth="2" />
          <text x="218" y="116" className="text-[12px] font-bold fill-emerald-600">E (Equilibrium)</text>

          {/* Projection to X-axis */}
          <line x1="210" y1="120" x2="210" y2="240" stroke="#10b981" strokeWidth="1.2" strokeDasharray="3 3" />
          <text x="202" y="256" className="text-[11px] font-bold fill-emerald-700 dark:fill-emerald-300">Y*</text>

          <rect x="75" y="15" width="290" height="24" rx="6" fill="currentColor" className="text-black/[0.04] dark:text-white/[0.06]" />
          <text x="220" y="31" textAnchor="middle" className="text-[10px] font-semibold fill-zinc-700 dark:fill-zinc-300">
            Intersection E gives Equilibrium Level of Income (Y*)
          </text>
        </svg>
      );

    default:
      return null;
  }
}
