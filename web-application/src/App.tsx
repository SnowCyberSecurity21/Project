import { Routes, Route, Navigate } from 'react-router-dom';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import AppLayout from '@/components/layout/AppLayout';
import LoginPage from '@/pages/LoginPage';
import DashboardPage from '@/pages/DashboardPage';
import ThreatsPage from '@/pages/ThreatsPage';
import ThreatDetailPage from '@/pages/ThreatDetailPage';
import DevicesPage from '@/pages/DevicesPage';
import AuditPage from '@/pages/AuditPage';
import ScannersPage from '@/pages/ScannersPage';
import BrandAssetsPage from '@/pages/BrandAssetsPage';
import DiscoveredDomainsPage from '@/pages/DiscoveredDomainsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/threats" element={<ThreatsPage />} />
          <Route path="/threats/:id" element={<ThreatDetailPage />} />
          <Route path="/scanners" element={<ScannersPage />} />
          <Route path="/brand-assets" element={<BrandAssetsPage />} />
          <Route path="/domains" element={<DiscoveredDomainsPage />} />
          <Route path="/devices" element={<DevicesPage />} />
          <Route path="/audit" element={<AuditPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
