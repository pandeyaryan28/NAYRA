import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
  block?: boolean;
}

interface TextSegment {
  type: 'text' | 'inline-math' | 'block-math';
  content: string;
}

/**
 * Checks whether text contains a GitHub-flavored Markdown table.
 */
function isMarkdownTable(str: string): boolean {
  if (!str) return false;
  const lines = str.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return false;
  const hasPipes = lines[0].startsWith('|') && lines[0].endsWith('|');
  const hasDivider = lines.some((l) => /^\|(?:\s*:?-+:?\s*\|)+$/.test(l));
  return hasPipes && hasDivider;
}

/**
 * Parses markdown table lines into headers and body rows.
 */
function parseMarkdownTable(str: string): { headers: string[]; rows: string[][] } {
  const lines = str.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  const dividerIdx = lines.findIndex((l) => /^\|(?:\s*:?-+:?\s*\|)+$/.test(l));

  if (dividerIdx === -1) {
    return { headers: [], rows: [] };
  }

  const parseRow = (line: string) =>
    line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());

  const headers = dividerIdx > 0 ? parseRow(lines[dividerIdx - 1]) : parseRow(lines[0]);
  const rows = lines.slice(dividerIdx + 1).map(parseRow);

  return { headers, rows };
}

/**
 * Normalizes text, currency, and math tokens:
 * 1. Converts currency backticks (` 100, Price (`)) into the official Indian Rupee symbol (₹100, Price (₹)).
 * 2. Normalizes LaTeX brackets \( ... \) and \[ ... \] into $ ... $ and $$ ... $$.
 * 3. Replaces unicode symbols (≥, ≤, ≠, ±, ×, ÷, ≈, ∞, √) with standard LaTeX commands.
 * 4. Safely wraps isolated LaTeX commands (e.g. \frac, \sqrt, \le, \ge, \log_2, exponents) in $ delimiters without corrupting English prose.
 */
function normalizeMathText(rawText: string): string {
  if (!rawText) return '';

  // 1. Normalize currency backticks into authentic Indian Rupee symbol ₹
  let text = rawText
    .replace(/\(\s*`\s*\)/g, '(₹)')
    .replace(/`\s*(\d[\d,]*(?:\.\d+)?)/g, '₹$1')
    .replace(/`\s*(?=[A-Za-z])/g, '₹')
    .replace(/\bRs\.?\s*(\d[\d,]*(?:\.\d+)?)/g, '₹$1');

  // 2. Normalize \( ... \) to $ ... $ and \[ ... \] to $$ ... $$
  text = text
    .replace(/\\\[([\s\S]*?)\\\]/g, '$$$$$1$$$$')
    .replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$');

  // 3. Normalize common Unicode math characters to LaTeX equivalents
  text = text
    .replace(/≥/g, '\\ge ')
    .replace(/≤/g, '\\le ')
    .replace(/≠/g, '\\ne ')
    .replace(/±/g, '\\pm ')
    .replace(/×/g, '\\times ')
    .replace(/÷/g, '\\div ')
    .replace(/≈/g, '\\approx ')
    .replace(/∞/g, '\\infty ');

  // 4. Split by existing math blocks ($...$ or $$...$$) to avoid double-wrapping
  const mathSplitRegex = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g;
  const segments = text.split(mathSplitRegex);

  const processed = segments.map((segment) => {
    // If already enclosed in math delimiters, return untouched
    if (segment.startsWith('$')) {
      return segment;
    }

    let segmentText = segment;

    // Check for unwrapped LaTeX commands
    const latexCommandRegex = /(\\?(?:frac|sqrt|binom)\{[^{}]+\}(?:\{[^{}]+\})?|\\(?:sum|int|lim)(?:_\{[^{}]+\})?(?:\^\{[^{}]+\})?|\\[a-zA-Z]+(?:\{[^{}]+\})*)/g;
    if (latexCommandRegex.test(segmentText)) {
      segmentText = segmentText.replace(latexCommandRegex, '$$$1$$');
    }

    // Check for isolated algebraic powers like x^2, x^3, z^{10}, 2^x, (x+1)^2
    segmentText = segmentText.replace(
      /(?<![a-zA-Z0-9$])([a-zA-Z]\^[0-9]+|[a-zA-Z]\^\{[^{}]+\}|\([a-zA-Z0-9+\-]+\)\^[0-9]+)(?![a-zA-Z0-9$])/g,
      '$$$1$$'
    );

    return segmentText;
  });

  return processed.join('');
}

/**
 * Splits text into segments of plain text, inline math ($...$),
 * and block math ($$...$$).
 */
function parseMathSegments(rawText: string): TextSegment[] {
  if (!rawText) return [];

  const normalized = normalizeMathText(rawText);
  const segments: TextSegment[] = [];
  const regex = /(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: normalized.substring(lastIndex, match.index),
      });
    }

    const matchedStr = match[0];
    if (matchedStr.startsWith('$$') && matchedStr.endsWith('$$')) {
      segments.push({
        type: 'block-math',
        content: matchedStr.slice(2, -2).trim(),
      });
    } else if (matchedStr.startsWith('$') && matchedStr.endsWith('$')) {
      segments.push({
        type: 'inline-math',
        content: matchedStr.slice(1, -1).trim(),
      });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    segments.push({
      type: 'text',
      content: normalized.substring(lastIndex),
    });
  }

  return segments;
}

/**
 * Sanitizes math content before feeding to KaTeX:
 * Escapes unescaped % so KaTeX does not treat it as a LaTeX comment and drop remainder.
 */
function sanitizeKatexContent(content: string): string {
  return content.replace(/(?<!\\)%/g, '\\%');
}

/**
 * Renders mathematical expressions, financial signs/symbols, markdown tables, and plain text with KaTeX.
 * Supports inline ($...$) and block ($$...$$) LaTeX expressions,
 * preserving fluid Apple-style typography, Indian Rupee currency (₹),
 * and dark/light mode parity.
 */
export const MathText: React.FC<MathTextProps> = React.memo(({ text, className = '', block = false }) => {
  // If the text is a Markdown table, render as Apple-styled responsive data table
  if (text && isMarkdownTable(text)) {
    const { headers, rows } = parseMarkdownTable(text);
    return (
      <div className={`w-full my-3 overflow-x-auto rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white/70 dark:bg-zinc-900/70 backdrop-blur-xl shadow-sm ${className}`}>
        <table className="w-full text-xs text-left border-collapse">
          {headers.length > 0 && (
            <thead>
              <tr className="bg-black/[0.03] dark:bg-white/[0.04] border-b border-black/[0.06] dark:border-white/[0.08]">
                {headers.map((h, i) => (
                  <th key={i} className="px-3.5 py-2.5 font-semibold text-zinc-900 dark:text-zinc-100 text-center">
                    <MathText text={h} />
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className="border-b last:border-0 border-black/[0.04] dark:border-white/[0.04] hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
              >
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3.5 py-2 text-zinc-800 dark:text-zinc-200 text-center font-mono text-[11px]">
                    <MathText text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const segments = useMemo(() => parseMathSegments(text), [text]);

  if (!text) return null;

  if (block) {
    const renderedHtml = useMemo(() => {
      try {
        const cleanContent = sanitizeKatexContent(
          text.replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '')
        );
        return katex.renderToString(cleanContent, {
          displayMode: true,
          throwOnError: false,
          output: 'htmlAndMathml',
        });
      } catch {
        return text;
      }
    }, [text]);

    return (
      <div
        className={`math-block overflow-x-auto py-1 text-zinc-900 dark:text-zinc-100 ${className}`}
        dangerouslySetInnerHTML={{ __html: renderedHtml }}
      />
    );
  }

  return (
    <span className={`math-inline inline leading-relaxed ${className}`}>
      {segments.map((seg, i) => {
        if (seg.type === 'text') {
          return <React.Fragment key={i}>{seg.content}</React.Fragment>;
        }

        const isBlockSeg = seg.type === 'block-math';
        const cleanMath = sanitizeKatexContent(seg.content);
        let renderedHtml = cleanMath;
        try {
          renderedHtml = katex.renderToString(cleanMath, {
            displayMode: isBlockSeg,
            throwOnError: false,
            output: 'htmlAndMathml',
          });
        } catch {
          return <span key={i} className="font-mono text-sm text-zinc-600 dark:text-zinc-400">{seg.content}</span>;
        }

        if (isBlockSeg) {
          return (
            <span
              key={i}
              className="block my-2 overflow-x-auto text-zinc-900 dark:text-zinc-100"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          );
        }

        return (
          <span
            key={i}
            className="inline-block px-0.5 text-zinc-900 dark:text-zinc-100 align-baseline"
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        );
      })}
    </span>
  );
});

MathText.displayName = 'MathText';
export default MathText;
