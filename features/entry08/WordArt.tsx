import { illustrations, wordIllustrations } from '../../content/illustrations';
import { illustrationSources } from '../../content/illustration-sources';

/** An already reviewed illustration, only on model or support screens. */
export function WordArt({
  word,
  conceal = false,
}: {
  word: string;
  conceal?: boolean;
}) {
  const id = wordIllustrations[word.trim().toUpperCase()];
  const frame = id ? illustrations[id]?.variants.main : null;
  if (!frame) return null;
  return (
    <img
      className="guided-art"
      width={frame.width}
      height={frame.height}
      src={frame.src + '?v=2'}
      srcSet={illustrationSources[frame.src]}
      sizes="150px"
      alt={conceal ? 'Иллюстрация к заданию' : frame.alt}
    />
  );
}
