import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';

export interface PublicConfig {
  /** True only under the API's "demo" profile. A real association's deployment always says false. */
  demo: boolean;
}

/** GET /api/config, fetched once per page load. */
export function usePublicConfig() {
  return useQuery({
    queryKey: ['public-config'],
    queryFn: () => api.get<PublicConfig>('/config'),
    staleTime: Infinity,
    retry: false,
  });
}
