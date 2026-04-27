export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  last_login_at: string | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface Threat {
  id: string;
  mobile_id: string;
  source: string;
  message_truncated: string | null;
  risk_score: number;
  confidence: number | null;
  label: string;
  status: string;
  reasons: string[];
  recommendations: string[];
  sender_name: string | null;
  source_app: string | null;
  detected_file_name: string | null;
  detected_file_type: string | null;
  detected_url: string | null;
  screenshot_key: string | null;
  auto_tags: string[];
  manual_tags: string[];
  analyst_notes: string | null;
  device_id: string;
  received_at: string;
  analyzed_at_device: string | null;
  has_ai_analysis: boolean;
}

export interface ThreatListResponse {
  items: Threat[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AIAnalysis {
  id: string;
  threat_id: string;
  severity_assessment: string | null;
  threat_type: string | null;
  analysis_text: string;
  recommended_actions: string[];
  ioc_indicators: {
    urls?: string[];
    domains?: string[];
    phone_numbers?: string[];
    file_hashes?: string[];
    keywords?: string[];
  } | null;
  similar_pattern_description: string | null;
  confidence_score: number | null;
  model_used: string;
  created_at: string;
}

export interface DashboardStats {
  total_threats: number;
  threats_today: number;
  threats_this_week: number;
  new_count: number;
  confirmed_count: number;
  false_positive_count: number;
  actioned_count: number;
  unique_devices: number;
  top_risk_score: number;
  avg_risk_score: number;
  scanner_threats_total: number;
  scanner_threats_today: number;
  brand_assets_monitored: number;
  custom_patterns_active: number;
  total_scans_today: number;
}

export interface ThreatTrend {
  date: string;
  count: number;
  dangerous: number;
  suspicious: number;
}

export interface TopSender {
  sender_name: string;
  threat_count: number;
  avg_risk_score: number;
  latest_at: string;
}

export interface TopUrl {
  url: string;
  threat_count: number;
  first_seen: string;
  latest_seen: string;
}

export interface TagDistribution {
  tag: string;
  count: number;
}

export interface SourceBreakdownItem {
  source: string;
  count: number;
}

export interface Device {
  id: string;
  device_hash: string;
  app_version: string;
  first_seen_at: string;
  last_seen_at: string;
  total_threats_reported: number;
}

export interface AuditEntry {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, any> | null;
  ip_address: string | null;
  created_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ScannerStatus {
  type: string;
  display_name: string;
  schedule: string;
  last_run: string | null;
  last_status: string | null;
  last_duration_seconds: number | null;
  last_threats_found: number;
  last_items_scanned: number;
  total_threats_found: number;
  total_scans: number;
  success_rate: number;
  health: string;
}

export interface ScannerOverview {
  scanners: ScannerStatus[];
  overall: {
    total_scans_all_time: number;
    total_threats_found_all_time: number;
    avg_scan_duration_seconds: number;
    scanners_healthy: number;
    scanners_degraded: number;
    scanners_failed: number;
  };
}

export interface ScanRunItem {
  id: string;
  scanner_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_seconds: number | null;
  threats_found: number;
  items_scanned: number;
  errors: Record<string, any> | null;
  details: Record<string, any> | null;
}

export interface BrandAsset {
  id: string;
  asset_type: string;
  value: string;
  is_active: boolean;
  created_at: string;
}

export interface ScannerPattern {
  id: string;
  pattern_type: string;
  regex_pattern: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  matches_found: number;
  last_matched_at: string | null;
}

export interface DiscoveredDomain {
  id: string;
  domain: string;
  status: string;
  source: string;
  ip_address: string | null;
  dns_resolved: boolean;
  risk_score: number | null;
  matched_brand: string | null;
  matched_pattern: string | null;
  similarity_score: number | null;
  ssl_issuer: string | null;
  ssl_issued_at: string | null;
  first_seen_at: string;
  last_checked_at: string;
  check_count: number;
  threat_id: string | null;
  notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
}
