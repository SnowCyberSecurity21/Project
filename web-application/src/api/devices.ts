import api from './client';
import type { PaginatedResponse, Device } from '@/types';

export async function getDevices(page = 1, pageSize = 20): Promise<PaginatedResponse<Device>> {
  const { data } = await api.get('/devices', { params: { page, page_size: pageSize } });
  return data;
}

export async function getDevice(id: string): Promise<Device> {
  const { data } = await api.get<Device>(`/devices/${id}`);
  return data;
}
