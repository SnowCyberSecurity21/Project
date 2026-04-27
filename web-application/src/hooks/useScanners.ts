import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getScannerOverview,
  triggerScanner,
  getScanHistory,
  getBrandAssets,
  createBrandAsset,
  deleteBrandAsset,
  getScannerPatterns,
  createScannerPattern,
  updateScannerPattern,
  deleteScannerPattern,
  getDiscoveredDomains,
  updateDiscoveredDomain,
} from '@/api/scanners';
import { useToastStore } from '@/stores/toastStore';

export function useScannerOverview() {
  return useQuery({
    queryKey: ['scanners', 'overview'],
    queryFn: getScannerOverview,
    refetchInterval: 30_000,
  });
}

export function useTriggerScanner() {
  const qc = useQueryClient();
  const addToast = useToastStore.getState().addToast;

  return useMutation({
    mutationFn: triggerScanner,
    onSuccess: (_data, type) => {
      addToast(`Skaner "${type}" ishga tushirildi`, 'success');
      setTimeout(() => qc.invalidateQueries({ queryKey: ['scanners'] }), 2000);
    },
    onError: (_err, type) => {
      addToast(`Skaner "${type}" ishga tushmadi`, 'error');
    },
  });
}

export function useScanHistory(scannerType?: string, limit = 20) {
  return useQuery({
    queryKey: ['scanners', 'history', scannerType, limit],
    queryFn: () => getScanHistory(scannerType, limit),
  });
}

export function useBrandAssets() {
  return useQuery({
    queryKey: ['brand-assets'],
    queryFn: getBrandAssets,
  });
}

export function useCreateBrandAsset() {
  const qc = useQueryClient();
  const addToast = useToastStore.getState().addToast;

  return useMutation({
    mutationFn: createBrandAsset,
    onSuccess: () => {
      addToast("Aktiv qo'shildi", 'success');
      qc.invalidateQueries({ queryKey: ['brand-assets'] });
    },
    onError: () => addToast("Aktiv qo'shishda xatolik", 'error'),
  });
}

export function useDeleteBrandAsset() {
  const qc = useQueryClient();
  const addToast = useToastStore.getState().addToast;

  return useMutation({
    mutationFn: deleteBrandAsset,
    onSuccess: () => {
      addToast("Aktiv o'chirildi", 'info');
      qc.invalidateQueries({ queryKey: ['brand-assets'] });
    },
    onError: () => addToast("O'chirishda xatolik", 'error'),
  });
}

export function useScannerPatterns() {
  return useQuery({
    queryKey: ['scanner-patterns'],
    queryFn: getScannerPatterns,
  });
}

export function useCreateScannerPattern() {
  const qc = useQueryClient();
  const addToast = useToastStore.getState().addToast;

  return useMutation({
    mutationFn: createScannerPattern,
    onSuccess: () => {
      addToast("Shablon qo'shildi", 'success');
      qc.invalidateQueries({ queryKey: ['scanner-patterns'] });
    },
    onError: () => addToast("Shablon qo'shishda xatolik", 'error'),
  });
}

export function useUpdateScannerPattern() {
  const qc = useQueryClient();
  const addToast = useToastStore.getState().addToast;

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { is_active?: boolean; regex_pattern?: string; description?: string } }) =>
      updateScannerPattern(id, body),
    onSuccess: () => {
      addToast('Shablon yangilandi', 'success');
      qc.invalidateQueries({ queryKey: ['scanner-patterns'] });
    },
    onError: () => addToast('Shablonni yangilashda xatolik', 'error'),
  });
}

export function useDeleteScannerPattern() {
  const qc = useQueryClient();
  const addToast = useToastStore.getState().addToast;

  return useMutation({
    mutationFn: deleteScannerPattern,
    onSuccess: () => {
      addToast("Shablon o'chirildi", 'info');
      qc.invalidateQueries({ queryKey: ['scanner-patterns'] });
    },
    onError: () => addToast("O'chirishda xatolik", 'error'),
  });
}

export function useDiscoveredDomains(params?: {
  status?: string;
  dns_resolved?: boolean;
  source?: string;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  return useQuery({
    queryKey: ['discovered-domains', params],
    queryFn: () => getDiscoveredDomains(params),
    refetchInterval: 30_000,
  });
}

export function useUpdateDiscoveredDomain() {
  const qc = useQueryClient();
  const addToast = useToastStore.getState().addToast;

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { status?: string; notes?: string } }) =>
      updateDiscoveredDomain(id, body),
    onSuccess: () => {
      addToast('Domen yangilandi', 'success');
      qc.invalidateQueries({ queryKey: ['discovered-domains'] });
    },
    onError: () => addToast('Domenni yangilashda xatolik', 'error'),
  });
}
