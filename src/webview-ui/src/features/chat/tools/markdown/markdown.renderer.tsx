/**
 * ------------------------------------------------------------------
 * Markdown Renderer
 * ------------------------------------------------------------------
 * Render nội dung markdown của response.
 *
 * Main features:
 * - MarkdownRenderer : Render nội dung markdown của response
 * ------------------------------------------------------------------
 */

// ─── Imports ─────────────────────────────────────────────────────────────────
import React from 'react';

// ── Components ──
import MarkdownBlock from './MarkdownBlock';

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface MarkdownRendererProps {
  content: string;
  knownFilePaths?: Map<string, string>;
  className?: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

/**
 * Renderer for markdown content blocks
 * Wraps MarkdownBlock with standard styling
 */
export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  knownFilePaths,
  className,
}) => {
  return (
    <div
      style={{
        fontSize: 'var(--font-size-sm)',
        color: 'var(--primary-text)',
      }}
    >
      <MarkdownBlock content={content} knownFilePaths={knownFilePaths} className={className} />
    </div>
  );
};