import React from 'react';

function renderInlineSegments(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[var(--text-main)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-color)] font-mono text-[11px] text-[var(--color-primary)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

interface FormattedProseProps {
  text: string;
  className?: string;
  inverted?: boolean;
}

export const FormattedProse: React.FC<FormattedProseProps> = ({
  text,
  className = '',
  inverted = false,
}) => {
  if (!text) return null;

  if (inverted) {
    return <div className={`whitespace-pre-wrap font-sans ${className}`}>{text}</div>;
  }

  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listBuffer: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keyPrefix: string) => {
    if (!listBuffer || listBuffer.items.length === 0) return;
    if (listBuffer.ordered) {
      blocks.push(
        <ol key={`ol-${keyPrefix}`} className="list-decimal pl-5 space-y-1">
          {listBuffer.items.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInlineSegments(item)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keyPrefix}`} className="list-disc pl-5 space-y-1">
          {listBuffer.items.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInlineSegments(item)}
            </li>
          ))}
        </ul>
      );
    }
    listBuffer = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`gap-${idx}`);
      return;
    }

    if (/^[-*•]\s+/.test(line)) {
      if (listBuffer && listBuffer.ordered) flushList(`switch-${idx}`);
      if (!listBuffer) listBuffer = { ordered: false, items: [] };
      listBuffer.items.push(line.replace(/^[-*•]\s+/, ''));
      return;
    }

    if (/^\d+\.\s+/.test(line)) {
      if (listBuffer && !listBuffer.ordered) flushList(`switch-ord-${idx}`);
      if (!listBuffer) listBuffer = { ordered: true, items: [] };
      listBuffer.items.push(line.replace(/^\d+\.\s+/, ''));
      return;
    }

    flushList(`pre-${idx}`);

    if (line.startsWith('#### ')) {
      blocks.push(
        <h5 key={`h5-${idx}`} className="text-xs font-bold text-[var(--text-main)] pt-1">
          {renderInlineSegments(line.slice(5))}
        </h5>
      );
    } else if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={`h4-${idx}`} className="text-xs md:text-sm font-bold text-[var(--color-primary)] pt-1">
          {renderInlineSegments(line.slice(4))}
        </h4>
      );
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={`h3-${idx}`} className="text-sm font-bold text-[var(--color-primary)] pt-1.5 border-b border-[var(--border-color)] pb-1">
          {renderInlineSegments(line.slice(3))}
        </h3>
      );
    } else if (line.startsWith('# ')) {
      blocks.push(
        <h2 key={`h2-${idx}`} className="text-base font-extrabold text-[var(--text-main)] pt-1">
          {renderInlineSegments(line.slice(2))}
        </h2>
      );
    } else {
      blocks.push(
        <p key={`p-${idx}`} className="leading-relaxed">
          {renderInlineSegments(line)}
        </p>
      );
    }
  });

  flushList('end');

  return <div className={`space-y-1.5 font-sans ${className}`}>{blocks}</div>;
};
