import { useQuery } from '@tanstack/react-query';
import { fetchMetadataCountry } from '@/api/servers';
import { ageLabel, type AgeLabel } from '@/domain/age-rating';
import { queryKeys } from './query-keys';
import { useActiveSession } from './useSession';

/**
 * The colors of an age rating's official label, usable as a style; undefined when it has none of
 * its own. Only a rating that does not say its country asks for the one chosen on the server.
 */
export function useAgeLabel(rating: string | null): AgeLabel | undefined {
  const { api, key } = useActiveSession();
  const label = ageLabel(rating ?? '');
  const { data: country } = useQuery({
    queryKey: queryKeys.metadataCountry(key.serverId),
    queryFn: ({ signal }) => fetchMetadataCountry(api, signal),
    staleTime: Infinity,
    enabled: Boolean(rating) && !label,
  });
  return label ?? ageLabel(rating ?? '', country);
}
