import React from 'react';

interface RichTextViewProps {
  content: string;
  className?: string;
}

function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    );
  } catch {
    return false;
  }
}

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b-${keyCounter++}`} className="font-bold text-[var(--white)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`i-${keyCounter++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, href] = linkMatch;
        if (isSafeHref(href)) {
          const external = href.startsWith('http://') || href.startsWith('https://');
          nodes.push(
            <a
              key={`a-${keyCounter++}`}
              href={href}
              target={external ? '_blank' : undefined}
              rel={external ? 'noopener noreferrer' : undefined}
              className="text-[var(--accent-gold)] underline underline-offset-4 hover:text-[var(--white)] transition-colors"
            >
              {label}
            </a>
          );
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

/**
 * Safe structured Markdown/rich-text renderer using React elements only
 * (zero dangerouslySetInnerHTML / raw HTML injection).
 */
export const RichTextView: React.FC<RichTextViewProps> = ({
  content,
  className = '',
}) => {
  const normalized = (content ?? '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return null;

  const lines = normalized.split('\n');
  const blocks: React.ReactNode[] = [];
  let idx = 0;
  let blockKey = 0;

  while (idx < lines.length) {
    const line = lines[idx].trim();

    if (!line) {
      idx += 1;
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h4
          key={`h4-${blockKey++}`}
          className="text-base sm:text-lg font-bold text-[var(--white)] pt-2"
        >
          {renderInline(line.slice(4))}
        </h4>
      );
      idx += 1;
      continue;
    }

    if (line.startsWith('## ')) {
      blocks.push(
        <h3
          key={`h3-${blockKey++}`}
          className="text-lg sm:text-xl font-bold text-[var(--white)] pt-3"
        >
          {renderInline(line.slice(3))}
        </h3>
      );
      idx += 1;
      continue;
    }

    if (line.startsWith('# ')) {
      blocks.push(
        <h2
          key={`h2-${blockKey++}`}
          className="text-xl sm:text-2xl font-bold text-[var(--white)] pt-3"
        >
          {renderInline(line.slice(2))}
        </h2>
      );
      idx += 1;
      continue;
    }

    if (line.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (idx < lines.length && lines[idx].trim().startsWith('> ')) {
        quoteLines.push(lines[idx].trim().slice(2));
        idx += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${blockKey++}`}
          className="border-s-2 border-[var(--accent-gold)] ps-4 py-1 text-neutral-300 italic"
        >
          {renderInline(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items: string[] = [];
      while (
        idx < lines.length &&
        (lines[idx].trim().startsWith('- ') || lines[idx].trim().startsWith('* '))
      ) {
        items.push(lines[idx].trim().slice(2));
        idx += 1;
      }
      blocks.push(
        <ul
          key={`ul-${blockKey++}`}
          className="list-disc ps-6 space-y-1.5 text-neutral-200"
        >
          {items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (idx < lines.length && /^\d+\.\s+/.test(lines[idx].trim())) {
        items.push(lines[idx].trim().replace(/^\d+\.\s+/, ''));
        idx += 1;
      }
      blocks.push(
        <ol
          key={`ol-${blockKey++}`}
          className="list-decimal ps-6 space-y-1.5 text-neutral-200"
        >
          {items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      idx < lines.length &&
      lines[idx].trim() &&
      !lines[idx].trim().startsWith('#') &&
      !lines[idx].trim().startsWith('> ') &&
      !lines[idx].trim().startsWith('- ') &&
      !lines[idx].trim().startsWith('* ') &&
      !/^\d+\.\s+/.test(lines[idx].trim())
    ) {
      paraLines.push(lines[idx].trim());
      idx += 1;
    }
    blocks.push(
      <p
        key={`p-${blockKey++}`}
        className="text-sm sm:text-base text-neutral-200 leading-relaxed"
      >
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return <div className={`space-y-4 ${className}`}>{blocks}</div>;
};
