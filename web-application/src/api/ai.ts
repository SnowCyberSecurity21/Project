import api from './client';
import type { AIAnalysis } from '@/types';

export async function analyzeWithAI(threatId: string, additionalContext?: string): Promise<AIAnalysis> {
  const { data } = await api.post<AIAnalysis>('/ai/analyze', {
    threat_id: threatId,
    additional_context: additionalContext || undefined,
  });
  return data;
}

export async function getAnalyses(threatId: string): Promise<AIAnalysis[]> {
  const { data } = await api.get<AIAnalysis[]>(`/ai/analyses/${threatId}`);
  return data;
}
