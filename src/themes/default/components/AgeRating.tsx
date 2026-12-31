import { useAgeLabel } from '@/hooks/useAgeLabel';

/**
 * An age rating in the theme's box, filled with the color of the country's official label. Labels
 * in black and white, such as the American ones, leave the box as it is.
 */
export function AgeRating({ rating, className }: { rating: string; className?: string }) {
  return (
    <span className={className} style={useAgeLabel(rating)}>
      {rating}
    </span>
  );
}
