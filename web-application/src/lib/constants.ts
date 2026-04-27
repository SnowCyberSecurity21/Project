export const API_URL = import.meta.env.VITE_API_URL || '/api/v1';

export const STATUS_COLORS: Record<string, string> = {
  new: '#FFB020',
  confirmed: '#FF3B5C',
  false_positive: '#7D8CA1',
  actioned: '#00FF88',
  archived: '#484F58',
};

export const STATUS_LABELS: Record<string, string> = {
  new: 'Yangi',
  confirmed: 'Tasdiqlangan',
  false_positive: "Noto'g'ri",
  actioned: "Chora ko'rilgan",
  archived: 'Arxivlangan',
};

export const SOURCE_LABELS: Record<string, string> = {
  AUTO_SMS: 'SMS',
  AUTO_TELEGRAM: 'Telegram',
  MANUAL: 'Qo\'lda',
};

export const LABEL_COLORS: Record<string, string> = {
  DANGEROUS: '#FF3B5C',
  SUSPICIOUS: '#FFB020',
  SAFE: '#00FF88',
};

export const SEVERITY_COLORS: Record<string, string> = {
  critical: '#FF3B5C',
  high: '#FF6B35',
  medium: '#FFB020',
  low: '#00FF88',
};
