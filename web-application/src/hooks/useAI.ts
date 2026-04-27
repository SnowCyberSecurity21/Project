import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { analyzeWithAI, getAnalyses } from '@/api/ai';

export function useAIAnalyses(threatId: string) {
  return useQuery({
    queryKey: ['ai', 'analyses', threatId],
    queryFn: () => getAnalyses(threatId),
    enabled: !!threatId,
  });
}

export function useAnalyzeWithAI() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ threatId, context }: { threatId: string; context?: string }) =>
      analyzeWithAI(threatId, context),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['ai', 'analyses', vars.threatId] });
      qc.invalidateQueries({ queryKey: ['threats', vars.threatId] });
    },
  });
}
