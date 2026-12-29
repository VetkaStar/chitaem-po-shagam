export type TextFragment = { line: number; start: number; end: number };
/** Visual pages preserve offsets and never mutate the logical exercise lines. */
export function paginateText(
  lines: string[],
  available: number,
  measure: (line: number, start: number, end: number) => number,
): TextFragment[][] {
  const pages: TextFragment[][] = [];
  let page: TextFragment[] = [],
    used = 0;
  const height = Math.max(1, available);
  const flush = () => {
    if (page.length) pages.push(page);
    page = [];
    used = 0;
  };
  lines.forEach((text, line) => {
    const boundaries = [...text.matchAll(/\S+\s*/gu)].map(
      (match) => match.index! + match[0].length,
    );
    if (!boundaries.length) boundaries.push(text.length);
    let start = 0,
      from = 0;
    while (from < boundaries.length) {
      // Most authored lines fit at once. For long lines, probe a growing
      // prefix before bisecting instead of repeatedly laying out half a story.
      const remaining = height - used;
      let fit = -1,
        fitHeight = 0;
      const fits = (index: number) => {
        const measured = measure(line, start, boundaries[index]);
        if (measured > remaining) return false;
        fit = index;
        fitHeight = measured;
        return true;
      };
      let hi = Math.min(from + 7, boundaries.length - 1);
      while (fits(hi) && hi < boundaries.length - 1) {
        hi = Math.min(from + (hi - from + 1) * 2 - 1, boundaries.length - 1);
      }
      let lo = fit < 0 ? from : fit + 1;
      hi--;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (fits(mid)) lo = mid + 1;
        else hi = mid - 1;
      }
      if (fit < 0 && page.length) {
        flush();
        continue;
      }
      // A single unbreakable token is still present; CSS wraps it at any character.
      if (fit < 0) {
        fit = from;
        fitHeight = measure(line, start, boundaries[fit]);
      }
      const end = boundaries[fit];
      page.push({ line, start, end });
      used += fitHeight;
      start = end;
      from = fit + 1;
      if (from < boundaries.length) flush();
    }
  });
  flush();
  return pages;
}
