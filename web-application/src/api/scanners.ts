import api from './client';
import type { ScannerOverview, ScanRunItem, BrandAsset, ScannerPattern, DiscoveredDomain } from '@/types';

export async function getScannerOverview(): Promise<ScannerOverview> {
  const { data } = await api.get<ScannerOverview>('/scanners/status');
  return data;
}

export async function triggerScanner(type: string): Promise<{ task_id: string; message: string }> {
  const { data } = await api.post(`/scanners/${type}/run`);
  return data;
}

export async function getScanHistory(scannerType?: string, limit = 20): Promise<{ items: ScanRunItem[]; total: number }> {
  const { data } = await api.get('/scanners/history', { params: { scanner_type: scannerType, limit } });
  return data;
}

export async function getBrandAssets(): Promise<BrandAsset[]> {
  const { data } = await api.get<BrandAsset[]>('/brand-assets');
  return data;
}

export async function createBrandAsset(body: { asset_type: string; value: string }): Promise<BrandAsset> {
  const { data } = await api.post<BrandAsset>('/brand-assets', body);
  return data;
}

export async function deleteBrandAsset(id: string): Promise<void> {
  await api.delete(`/brand-assets/${id}`);
}

export async function getScannerPatterns(): Promise<ScannerPattern[]> {
  const { data } = await api.get<ScannerPattern[]>('/brand-assets/patterns');
  return data;
}

export async function createScannerPattern(body: { pattern_type: string; regex_pattern: string; description?: string }): Promise<ScannerPattern> {
  const { data } = await api.post<ScannerPattern>('/brand-assets/patterns', body);
  return data;
}

export async function updateScannerPattern(id: string, body: { is_active?: boolean; regex_pattern?: string; description?: string }): Promise<ScannerPattern> {
  const { data } = await api.patch<ScannerPattern>(`/brand-assets/patterns/${id}`, body);
  return data;
}

export async function deleteScannerPattern(id: string): Promise<void> {
  await api.delete(`/brand-assets/patterns/${id}`);
}

export async function getDiscoveredDomains(params?: {
  status?: string;
  dns_resolved?: boolean;
  source?: string;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<{ items: DiscoveredDomain[]; total: number }> {
  const { data } = await api.get('/scanners/domains', { params });
  return data;
}

export async function updateDiscoveredDomain(id: string, body: { status?: string; notes?: string }): Promise<DiscoveredDomain> {
  const { data } = await api.patch<DiscoveredDomain>(`/scanners/domains/${id}`, body);
  return data;
}
