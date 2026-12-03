import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/components/ui/ToastNotification';
import { ProtectedRoute } from '@/components/shared/ProtectedRoute';
import { FloatingChatbot } from '@/components/shared/FloatingChatbot';

import WelcomePage from '@/pages/public/WelcomePage';
import HelpPage from '@/pages/public/HelpPage';
import ExistingCustomerFlow from '@/pages/existing-customer/ExistingCustomerFlow';
import OpenAccountFlow from '@/pages/new-customer/OpenAccountFlow';
import LoginPage from '@/pages/auth/LoginPage';
import DashboardPage from '@/pages/customer/DashboardPage';
import AccountsPage from '@/pages/customer/AccountsPage';
import ProductsPage from '@/pages/customer/ProductsPage';
import ProductDetailPage from '@/pages/customer/ProductDetailPage';
import ProductApplyPage from '@/pages/customer/ProductApplyPage';
import ApplicationsListPage from '@/pages/customer/ApplicationsListPage';
import ProductApplicationDetailPage from '@/pages/customer/ProductApplicationDetailPage';
import KycDocumentsPage from '@/pages/customer/KycDocumentsPage';
import NotificationsPage from '@/pages/customer/NotificationsPage';
import SupportPage from '@/pages/customer/SupportPage';
import ProfilePage from '@/pages/customer/ProfilePage';
import ApplicationTrackingPage from '@/pages/customer/ApplicationTrackingPage';
import StaffVideoKycPage from '@/pages/staff/StaffVideoKycPage';
import StaffPortalPage from '@/pages/staff/StaffPortalPage';
import StaffSupportPage from '@/pages/staff/StaffSupportPage';
import StaffAuditPage from '@/pages/staff/StaffAuditPage';
import UnauthorizedPage from '@/pages/shared/UnauthorizedPage';
import NotFoundPage from '@/pages/shared/NotFoundPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 0, gcTime: 0 },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/" element={<Navigate to="/welcome" replace />} />
              <Route path="/welcome" element={<WelcomePage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/existing-customer" element={<ExistingCustomerFlow />} />
              <Route path="/open-account" element={<OpenAccountFlow />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              {/* Authenticated Customer Portal */}
              <Route path="/dashboard" element={<ProtectedRoute allowedRoles={['Customer']}><DashboardPage /></ProtectedRoute>} />
              <Route path="/accounts" element={<ProtectedRoute allowedRoles={['Customer']}><AccountsPage /></ProtectedRoute>} />
              <Route path="/products" element={<ProtectedRoute allowedRoles={['Customer']}><ProductsPage /></ProtectedRoute>} />
              <Route path="/products/:productId" element={<ProtectedRoute allowedRoles={['Customer']}><ProductDetailPage /></ProtectedRoute>} />
              <Route path="/apply/:productId" element={<ProtectedRoute allowedRoles={['Customer']}><ProductApplyPage /></ProtectedRoute>} />
              <Route path="/applications" element={<ProtectedRoute allowedRoles={['Customer']}><ApplicationsListPage /></ProtectedRoute>} />
              <Route path="/product-applications/:applicationId" element={<ProtectedRoute allowedRoles={['Customer']}><ProductApplicationDetailPage /></ProtectedRoute>} />
              <Route path="/kyc-documents" element={<ProtectedRoute allowedRoles={['Customer']}><KycDocumentsPage /></ProtectedRoute>} />
              <Route path="/notifications" element={<ProtectedRoute allowedRoles={['Customer']}><NotificationsPage /></ProtectedRoute>} />
              <Route path="/support" element={<ProtectedRoute allowedRoles={['Customer']}><SupportPage /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute allowedRoles={['Customer']}><ProfilePage /></ProtectedRoute>} />

              <Route path="/applications/:applicationId" element={<ApplicationTrackingPage />} />

              {/* Multi-Role Staff Portal */}
              <Route
                path="/staff/applications"
                element={
                  <ProtectedRoute allowedRoles={['KycReviewer', 'KycAgent', 'Admin']}>
                    <StaffPortalPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff/video-kyc"
                element={
                  <ProtectedRoute allowedRoles={['KycReviewer', 'KycAgent', 'Admin']}>
                    <StaffVideoKycPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff/support"
                element={
                  <ProtectedRoute allowedRoles={['KycReviewer', 'KycAgent', 'SupportAgent', 'Admin']}>
                    <StaffSupportPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff/audit"
                element={
                  <ProtectedRoute allowedRoles={['Admin']}>
                    <StaffAuditPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            <FloatingChatbot />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
