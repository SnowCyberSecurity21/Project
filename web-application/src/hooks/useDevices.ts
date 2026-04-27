import { useQuery } from '@tanstack/react-query';
import { getDevices } from '@/api/devices';

export interface DeviceParams {
  page?: number;
  pageSize?: number;
}

export function useDevices(params: DeviceParams = {}) {
  const { page = 1, pageSize = 100 } = params;
  return useQuery({
    queryKey: ['devices', page, pageSize],
    queryFn: () => getDevices(page, pageSize),
    refetchInterval: 30_000,
  });
}
