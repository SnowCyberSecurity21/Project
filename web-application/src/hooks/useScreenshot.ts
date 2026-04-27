import { useMutation, useQueryClient } from '@tanstack/react-query';
import { checkThreatUrl, sendReportToCentralBank } from '@/api/screenshot';

export function useCheckThreatUrl() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (threatId: string) => checkThreatUrl(threatId),
    onSuccess: (_, threatId) => {
      qc.invalidateQueries({ queryKey: ['threats', threatId] });
    },
  });
}

export function useSendReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (threatId: string) => sendReportToCentralBank(threatId),
    onSuccess: (_, threatId) => {
      qc.invalidateQueries({ queryKey: ['threats', threatId] });
      qc.invalidateQueries({ queryKey: ['threats'] });
    },
  });
}
