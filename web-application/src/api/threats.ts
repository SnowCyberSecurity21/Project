import api from './client';
import type { Threat, ThreatListResponse } from '@/types';

export interface ThreatFilters {
  page?: number;
  page_size?: number;
  status?: string;
  label?: string;
  source?: string;
  risk_min?: number;
  risk_max?: number;
  sender?: string;
  url?: string;
  tag?: string;
  date_from?: string;
  date_to?: string;
  sort_by?: string;
  sort_order?: string;
  search?: string;
}

export async function getThreats(filters: ThreatFilters = {}): Promise<ThreatListResponse> {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([_, v]) => v !== undefined && v !== '' && v !== null)
  );
  const { data } = await api.get<ThreatListResponse>('/threats', { params });
  return data;
}

export async function getThreat(id: string): Promise<Threat> {
  const { data } = await api.get<Threat>(`/threats/${id}`);
  return data;
}

export async function updateThreat(id: string, body: { status?: string; manual_tags?: string[]; analyst_notes?: string }): Promise<Threat> {
  const { data } = await api.patch<Threat>(`/threats/${id}`, body);
  return data;
}

export interface TimelineEntry {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
  user_id?: string;
}

export async function getThreatTimeline(id: string): Promise<TimelineEntry[]> {
  const { data } = await api.get<TimelineEntry[]>(`/threats/${id}/timeline`);
  return data;
}
