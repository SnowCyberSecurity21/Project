import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getThreats, getThreat, updateThreat, getThreatTimeline, type ThreatFilters } from '@/api/threats';

export function useThreatList(filters: ThreatFilters) {
  return useQuery({
    queryKey: ['threats', filters],
    queryFn: () => getThreats(filters),
    refetchInterval: 30_000,
  });
}

export function useThreatDetail(id: string) {
  return useQuery({
    queryKey: ['threats', id],
    queryFn: () => getThreat(id),
    enabled: !!id,
  });
}

export function useThreatTimeline(id: string) {
  return useQuery({
    queryKey: ['threats', id, 'timeline'],
    queryFn: () => getThreatTimeline(id),
    enabled: !!id,
  });
}

export function useUpdateThreat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; status?: string; manual_tags?: string[]; analyst_notes?: string }) =>
      updateThreat(id, body),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['threats'] });
      qc.invalidateQueries({ queryKey: ['threats', vars.id] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
