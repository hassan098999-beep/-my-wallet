import React from 'react';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-black text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface FormattedTextProps {
  content: string;
}

export const FormattedText: React.FC<FormattedTextProps> = ({ content }) => {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keyPrefix: string) => {
    if (!listItems) return;
    if (listItems.ordered) {
      blocks.push(
        <ol key={`${keyPrefix}-ol`} className="space-y-1.5 pr-4 list-decimal text-xs md:text-sm leading-relaxed">
          {listItems.items.map((item, i) => (
            <li key={i} className="text-slate-700 dark:text-slate-200">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`${keyPrefix}-ul`} className="space-y-1.5 text-xs md:text-sm leading-relaxed">
          {listItems.items.map((item, i) => (
            <li key={i} className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-500 mt-2 shrink-0" />
              <span className="flex-1">{renderInline(item)}</span>
            </li>
          ))}
        </ul>
      );
    }
    listItems = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`l-${idx}`);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (!listItems || listItems.ordered) {
        flushList(`l-${idx}`);
        listItems = { ordered: false, items: [] };
      }
      listItems.items.push(bulletMatch[1]);
      return;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (!listItems || !listItems.ordered) {
        flushList(`l-${idx}`);
        listItems = { ordered: true, items: [] };
      }
      listItems.items.push(orderedMatch[1]);
      return;
    }

    flushList(`l-${idx}`);

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${idx}`}
          className="text-sm md:text-base font-black text-slate-900 dark:text-white pt-1.5 first:pt-0"
        >
          {renderInline(headingMatch[1])}
        </h4>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="text-xs md:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
        {renderInline(line)}
      </p>
    );
  });

  flushList('end');

  return <div className="space-y-2 text-right">{blocks}</div>;
};

export default FormattedText;
