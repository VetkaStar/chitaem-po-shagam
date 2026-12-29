import type { ReactNode } from 'react';
import { guideParts, type ReadingFocus } from '@/lib/reading-guide';
export default function ReadingGuide({
  text,
  focus,
  highlight,
  progress,
  selected,
  color = false,
  onSelect,
}: {
  text: string;
  focus: ReadingFocus;
  highlight: boolean;
  progress: number;
  selected?: number;
  color?: boolean;
  onSelect: (source: number, text: string) => void;
}) {
  // Keep the syllables and punctuation of a printed word together while
  // preserving the offsets and separate click targets of each reading part.
  const contents: ReactNode[] = [];
  let token: ReactNode[] = [];
  let letters = 0;
  const flush = () => {
    if (!token.length) return;
    contents.push(
      token.length === 1 ? (
        token[0]
      ) : (
        <span className="guide-token" key={'word-' + contents.length}>
          {token}
        </span>
      ),
    );
    token = [];
  };
  for (const part of guideParts(text, focus)) {
    if (!part.letters) {
      for (const piece of part.text.match(/\s+|\S+/gu) ?? []) {
        if (/^\s/u.test(piece)) {
          flush();
          contents.push(piece);
        } else token.push(piece);
      }
      continue;
    }
    const start = letters;
    const end = letters + part.letters;
    letters = end;
    const current =
      selected !== undefined
        ? part.start === selected
        : start <= progress && progress < end;
    token.push(
      <button
        type="button"
        key={part.start}
        className={highlight && current ? 'guide-current' : ''}
        aria-current={current ? 'step' : undefined}
        aria-label={`Читать: ${part.text}`}
        onClick={() => onSelect(part.start, part.text)}
      >
        {color
          ? Array.from(part.text).map((c, j) => (
              <span
                key={j}
                className={
                  /[аеёиоуыэюя]/iu.test(c)
                    ? 'vowel'
                    : /[а-яё]/iu.test(c)
                      ? 'consonant'
                      : ''
                }
              >
                {c}
              </span>
            ))
          : part.text}
      </button>,
    );
  }
  flush();
  return <span className="reading-guide">{contents}</span>;
}
