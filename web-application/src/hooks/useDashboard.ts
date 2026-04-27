import { useQuery } from '@tanstack/react-query';
import { getStats, getTrends, getTopSenders, getTopUrls, getTagDistribution, getSourceBreakdown } from '@/api/dashboard';

export function useStats() {
  return useQuery({ queryKey: ['dashboard', 'stats'], queryFn: getStats, refetchInterval: 30_000 });
}

export function useTrends(days = 30) {
  return useQuery({ queryKey: ['dashboard', 'trends', days], queryFn: () => getTrends(days) });
}

export function useTopSenders(limit = 5) {
  return useQuery({ queryKey: ['dashboard', 'top-senders', limit], queryFn: () => getTopSenders(limit) });
}

export function useTopUrls(limit = 5) {
  return useQuery({ queryKey: ['dashboard', 'top-urls', limit], queryFn: () => getTopUrls(limit) });
}

export function useTagDistribution() {
  return useQuery({ queryKey: ['dashboard', 'tags'], queryFn: getTagDistribution });
}

export function useSourceBreakdown() {
  return useQuery({ queryKey: ['dashboard', 'source-breakdown'], queryFn: getSourceBreakdown });
}
