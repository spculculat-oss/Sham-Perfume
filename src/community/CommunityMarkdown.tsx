import React from 'react';
import { CommunityText } from './CommunityText';

/**
 * Safe, deliberately small renderer for member-authored text. It recognizes Markdown pipe tables and
 * delegates every cell and non-table line to CommunityText (React text nodes + HTTP(S) links only).
 * No HTML from a post is ever interpreted.
 */
export function CommunityMarkdown({ text, hashtags = false, className = '' }: { text: string; hashtags?: boolean; className?: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let block = 0;

  while (i < lines.length) {
    if (i + 1 < lines.length && isTableRow(lines[i]) && isSeparator(lines[i + 1])) {
      const headers = cells(lines[i]);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && isTableRow(lines[i])) rows.push(cells(lines[i++]));
      const columnCount = Math.max(headers.length, ...rows.map((row) => row.length));
      const key = `table-${block++}`;
      blocks.push(
        <div key={key} className="my-3 max-w-full overflow-x-auto rounded-lg border border-stone-200">
          <table className="w-full border-collapse text-start text-sm">
            <thead className="bg-amber-50">
              <tr>{Array.from({ length: columnCount }, (_, col) => <th key={col} scope="col" className="border-b border-e border-stone-200 px-3 py-2 text-start font-bold last:border-e-0"><CommunityText text={headers[col] ?? ''} hashtags={hashtags} /></th>)}</tr>
            </thead>
            <tbody>{rows.map((row, ri) => (
              <tr key={ri} className={ri % 2 ? 'bg-stone-50/70' : 'bg-white'}>
                {Array.from({ length: columnCount }, (_, col) => <td key={col} className="border-t border-e border-stone-200 px-3 py-2 align-top last:border-e-0"><CommunityText text={row[col] ?? ''} hashtags={hashtags} /></td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>,
      );
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && !(i + 1 < lines.length && isTableRow(lines[i]) && isSeparator(lines[i + 1]))) paragraph.push(lines[i++]);
    // Keep blank lines and normal authored line breaks without adding paragraph markup that changes text.
    blocks.push(<div key={`text-${block++}`} className="whitespace-pre-wrap break-words"><CommunityText text={paragraph.join('\n')} hashtags={hashtags} /></div>);
  }

  return <div className={className}>{blocks}</div>;
}

function isTableRow(line: string): boolean {
  const value = line.trim();
  return value.includes('|');
}

function cells(line: string): string[] {
  let source = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const result: string[] = [];
  let current = '';
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '\\' && source[i + 1] === '|') { current += '|'; i++; }
    else if (char === '|') { result.push(current.trim()); current = ''; }
    else current += char;
  }
  result.push(current.trim());
  return result;
}

function isSeparator(line: string): boolean {
  const value = line.trim();
  if (!value.includes('|')) return false;
  const parts = cells(value);
  return parts.length > 0 && parts.every((cell) => /^:?-{3,}:?$/.test(cell));
}
