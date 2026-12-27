'use client';
import { illustrationSources } from '@/content/illustration-sources';
import { illustrationSizes } from './use-illustration-preload';
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  illustrations,
  type IllustrationId,
  type IllustrationVariant,
} from '@/content/illustrations';

const variants: IllustrationVariant[] = ['main', 'alternate', 'context'];

/** One fixed-size frame for all variants; context can also be requested by answer help. */
export default function IllustrationGallery({
  assetId,
  compact = false,
  concealAnswer = false,
  context = false,
  onContextChange,
}: {
  assetId: IllustrationId;
  compact?: boolean;
  concealAnswer?: boolean;
  context?: boolean;
  onContextChange?: (value: boolean) => void;
}) {
  const [selected, setSelected] = useState<IllustrationVariant>('main');
  const variant = context ? 'context' : selected;
  const item = illustrations[assetId];
  const availableVariants = variants.filter((name, index) =>
    variants.findIndex((candidate) => item.variants[candidate].src === item.variants[name].src) === index,
  );
  const picture = item.variants[variant];
  const index = availableVariants.findIndex((name) => item.variants[name].src === picture.src);
  return (
    <div
      className={
        'illustration-gallery' +
        (assetId.startsWith('scene-') ? ' illustration-landscape' : '')
      }
    >
      <img
        className="reviewed-illustration"
        src={picture.src + '?v=2'}
        srcSet={illustrationSources[picture.src]}
        sizes={illustrationSizes(assetId)}
        alt={concealAnswer ? 'Картинка предмета для задания' : picture.alt}
        width={picture.width}
        height={picture.height}
        loading="eager"
        decoding="async"
      />
      {availableVariants.length > 1 && <div className="illustration-navigation">
        <span className={compact ? 'ui-visually-hidden' : 'illustration-position'} aria-live="polite">
          Картинка {index + 1} из {availableVariants.length}
          {variant === 'context' ? ' · в окружении' : ''}
        </span>
        <button
          type="button"
          className="text-button"
          aria-label="Посмотреть другую картинку"
          title={compact ? 'Посмотреть другую картинку' : undefined}
          onClick={() => {
            const next = availableVariants[(index + 1) % availableVariants.length];
            setSelected(next);
            onContextChange?.(next === 'context');
          }}
        >
          <RefreshCw size={15} aria-hidden="true" />
          {compact ? <span>{index + 1} / {availableVariants.length}</span> : 'Посмотреть другую картинку'}
        </button>
      </div>}
    </div>
  );
}
