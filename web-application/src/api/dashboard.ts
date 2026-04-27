import api from './client';
import type { DashboardStats, ThreatTrend, TopSender, TopUrl, TagDistribution, SourceBreakdownItem } from '@/types';

export async function getStats(): Promise<DashboardStats> {
  const { data } = await api.get<DashboardStats>('/dashboard/stats');
  return data;
}

export async function getTrends(days = 30): Promise<ThreatTrend[]> {
  const { data } = await api.get<ThreatTrend[]>('/dashboard/trends', { params: { days } });
  return data;
}

export async function getTopSenders(limit = 10): Promise<TopSender[]> {
  const { data } = await api.get<TopSender[]>('/dashboard/top-senders', { params: { limit } });
  return data;
}

export async function getTopUrls(limit = 10): Promise<TopUrl[]> {
  const { data } = await api.get<TopUrl[]>('/dashboard/top-urls', { params: { limit } });
  return data;
}

export async function getTagDistribution(): Promise<TagDistribution[]> {
  const { data } = await api.get<TagDistribution[]>('/dashboard/tag-distribution');
  return data;
}

export async function getSourceBreakdown(): Promise<SourceBreakdownItem[]> {
  const { data } = await api.get<SourceBreakdownItem[]>('/dashboard/source-breakdown');
  return data;
}
