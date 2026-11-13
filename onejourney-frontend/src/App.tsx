import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/components/ui/ToastNotification';
import LandingPage from '@/pages/public/LandingPage';
import HelpPage from '@/pages/public/HelpPage';
import ProductsPage from '@/pages/public/ProductsPage';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import DashboardPage from '@/pages/customer/DashboardPage';
import ProfilePage from '@/pages/customer/ProfilePage';
import ApplicationPage from '@/pages/customer/ApplicationPage';
import ApplicationsPage from '@/pages/customer/ApplicationsPage';
import ApplicationStatusPage from '@/pages/customer/ApplicationStatusPage';
import SupportPage from '@/pages/customer/SupportPage';
import AgentPage from '@/pages/agent/AgentPage';
import UnauthorizedPage from '@/pages/shared/UnauthorizedPage';
import NotFoundPage from '@/pages/shared/NotFoundPage';
import { ProtectedRoute } from '@/components/shared/ProtectedRoute';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/customer/products" element={<ProductsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />
              <Route path="/customer/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
              <Route path="/customer/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
              <Route path="/customer/apply/:productId" element={<ProtectedRoute><ApplicationPage /></ProtectedRoute>} />
              <Route path="/customer/applications" element={<ProtectedRoute><ApplicationsPage /></ProtectedRoute>} />
              <Route path="/customer/applications/:id" element={<ProtectedRoute><ApplicationStatusPage /></ProtectedRoute>} />
              <Route path="/customer/support" element={<ProtectedRoute><SupportPage /></ProtectedRoute>} />
              <Route path="/agent" element={<ProtectedRoute allowedRoles={['SupportAgent', 'Admin']}><AgentPage /></ProtectedRoute>} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
