import { useQuery } from '@tanstack/react-query';
import { getAuditLog, type AuditFilters } from '@/api/audit';

export function useAuditLog(params: AuditFilters = {}) {
  return useQuery({
    queryKey: ['audit', params],
    queryFn: () => getAuditLog(params),
  });
}
