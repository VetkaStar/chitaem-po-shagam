import { RotateCcw, Star } from 'lucide-react';

/** A decorative mark inside the result. The result itself stays readable. */
export default function CompletionCelebration({
  motion,
  review = false,
}: {
  motion: boolean;
  review?: boolean;
}) {
  if (review)
    return (
      <span className="completion-mark completion-review" aria-hidden="true">
        <RotateCcw strokeWidth={1.8} />
      </span>
    );
  return (
    <span className="completion-mark" data-motion={motion} aria-hidden="true">
      <svg className="completion-rays" viewBox="0 0 180 100" fill="none">
        <path
          d="M37 24l-7-8M26 48l-12-2M36 73l-9 7M143 24l7-8M154 48l12-2M144 73l9 7"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="18" cy="67" r="3" fill="var(--primary)" />
        <circle cx="162" cy="30" r="3" fill="var(--primary)" />
      </svg>
      <Star className="completion-star" strokeWidth={1.5} />
    </span>
  );
}
