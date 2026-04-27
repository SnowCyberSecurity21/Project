import api from './client';
import type { PaginatedResponse, AuditEntry } from '@/types';

export interface AuditFilters {
  action?: string;
  user_id?: string;
  entity_type?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

export async function getAuditLog(filters: AuditFilters = {}): Promise<PaginatedResponse<AuditEntry>> {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([_, v]) => v !== undefined && v !== '' && v !== null)
  );
  const { data } = await api.get('/audit', { params });
  return data;
}
