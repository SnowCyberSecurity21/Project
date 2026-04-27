import api from './client';

export interface CheckResult {
  status: string;
  url: string;
  final_url: string;
  page_title: string;
  screenshot_key: string | null;
  screenshot_url: string | null;
  captured_at: string;
  error: string | null;
}

export interface ReportResult {
  report_key: string;
  pdf_size: number;
  email_sent: boolean;
  email_error: string | null;
  recipient: string;
}

export async function checkThreatUrl(threatId: string): Promise<CheckResult> {
  const { data } = await api.post<CheckResult>(`/threats/${threatId}/check`);
  return data;
}

export function getScreenshotImageUrl(objectKey: string): string {
  // Build a direct URL to the image proxy endpoint (no auth needed).
  const base = api.defaults.baseURL || '/api/v1';
  return `${base}/screenshot-image/${objectKey}`;
}

export async function getScreenshotUrl(objectKey: string): Promise<{ url: string }> {
  return { url: getScreenshotImageUrl(objectKey) };
}

export async function sendReportToCentralBank(threatId: string): Promise<ReportResult> {
  const { data } = await api.post<ReportResult>(`/threats/${threatId}/report`);
  return data;
}

export async function downloadReport(threatId: string): Promise<Blob> {
  const { data } = await api.get(`/threats/${threatId}/report/download`, {
    responseType: 'blob',
  });
  return data;
}
