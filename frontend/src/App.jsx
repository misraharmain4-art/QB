import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LocationProvider } from './context/LocationContext';
import ProtectedRoute from './components/common/ProtectedRoute';

// ── Auth pages ────────────────────────────────────────────────────────────────
import LoginPage            from './pages/auth/LoginPage';
import RegisterPage         from './pages/auth/RegisterPage';
import ForgotPasswordPage   from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage    from './pages/auth/ResetPasswordPage';
import OAuthCallbackPage    from './pages/auth/OAuthCallbackPage';

// ── Customer pages ────────────────────────────────────────────────────────────
import HomePage             from './pages/customer/HomePage';
import StoresPage           from './pages/customer/StoresPage';
import StoreDetailPage      from './pages/customer/StoreDetailPage';
import ProductDetailPage    from './pages/customer/ProductDetailPage';
import CartPage             from './pages/customer/CartPage';
import CheckoutPage         from './pages/customer/CheckoutPage';
import OrdersPage           from './pages/customer/OrdersPage';
import OrderDetailPage      from './pages/customer/OrderDetailPage';
import ProfilePage          from './pages/customer/ProfilePage';

// ── Shopkeeper pages ──────────────────────────────────────────────────────────
import SKDashboard          from './pages/shopkeeper/SKDashboard';
import SKStorePage          from './pages/shopkeeper/SKStorePage';
import SKInventoryPage      from './pages/shopkeeper/SKInventoryPage';
import SKOrdersPage         from './pages/shopkeeper/SKOrdersPage';
import SKOrderDetailPage    from './pages/shopkeeper/SKOrderDetailPage';
import SKEarningsPage       from './pages/shopkeeper/SKEarningsPage';

// ── Delivery partner pages ────────────────────────────────────────────────────
import DPDashboard          from './pages/delivery/DPDashboard';
import DPAssignmentsPage    from './pages/delivery/DPAssignmentsPage';
import DPDeliveryPage       from './pages/delivery/DPDeliveryPage';
import DPEarningsPage       from './pages/delivery/DPEarningsPage';

// ── Admin pages ───────────────────────────────────────────────────────────────
import AdminDashboard       from './pages/admin/AdminDashboard';
import AdminUsersPage       from './pages/admin/AdminUsersPage';
import AdminStoresPage      from './pages/admin/AdminStoresPage';
import AdminOrdersPage      from './pages/admin/AdminOrdersPage';
import AdminFinancePage     from './pages/admin/AdminFinancePage';
import AdminConfigPage      from './pages/admin/AdminConfigPage';

// ── Layouts ───────────────────────────────────────────────────────────────────
import CustomerLayout       from './layouts/CustomerLayout';
import DashboardLayout      from './layouts/DashboardLayout';

// ── Misc ──────────────────────────────────────────────────────────────────────
import NotFoundPage         from './pages/NotFoundPage';
import InfoPage             from './pages/InfoPage';

export default function App() {
  return (
    <AuthProvider>
      <LocationProvider>
        <Routes>
        {/* ── Public auth routes ─────────────────────────────────────────── */}
        <Route path="/login"           element={<LoginPage />} />
        <Route path="/register"        element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password"  element={<ResetPasswordPage />} />
        <Route path="/auth/callback"   element={<OAuthCallbackPage />} />

        {/* ── Customer routes ────────────────────────────────────────────── */}
        <Route element={<CustomerLayout />}>
          <Route path="/"                      element={<HomePage />} />
          <Route path="/stores"                element={<StoresPage />} />
          <Route path="/stores/:storeId"       element={<StoreDetailPage />} />
          <Route path="/products/:productId"   element={<ProductDetailPage />} />
          <Route path="/faq"                   element={<InfoPage type="faq" />} />
          <Route path="/terms"                 element={<InfoPage type="terms" />} />
          <Route path="/privacy"               element={<InfoPage type="privacy" />} />

          <Route element={<ProtectedRoute role="customer" />}>
            <Route path="/cart"                element={<CartPage />} />
            <Route path="/checkout"            element={<CheckoutPage />} />
            <Route path="/orders"              element={<OrdersPage />} />
            <Route path="/orders/:orderId"     element={<OrderDetailPage />} />
            <Route path="/profile"             element={<ProfilePage />} />
          </Route>
        </Route>

        {/* ── Shopkeeper routes ──────────────────────────────────────────── */}
        <Route element={<ProtectedRoute role="shopkeeper" />}>
          <Route element={<DashboardLayout role="shopkeeper" />}>
            <Route path="/shopkeeper"                      element={<SKDashboard />} />
            <Route path="/shopkeeper/store"                element={<SKStorePage />} />
            <Route path="/shopkeeper/inventory"            element={<SKInventoryPage />} />
            <Route path="/shopkeeper/orders"               element={<SKOrdersPage />} />
            <Route path="/shopkeeper/orders/:orderId"      element={<SKOrderDetailPage />} />
            <Route path="/shopkeeper/earnings"             element={<SKEarningsPage />} />
          </Route>
        </Route>

        {/* ── Delivery partner routes ────────────────────────────────────── */}
        <Route element={<ProtectedRoute role="delivery_partner" />}>
          <Route element={<DashboardLayout role="delivery_partner" />}>
            <Route path="/delivery"                        element={<DPDashboard />} />
            <Route path="/delivery/assignments"            element={<DPAssignmentsPage />} />
            <Route path="/delivery/assignments/:id"        element={<DPDeliveryPage />} />
            <Route path="/delivery/earnings"               element={<DPEarningsPage />} />
          </Route>
        </Route>

        {/* ── Admin routes ───────────────────────────────────────────────── */}
        <Route element={<ProtectedRoute role="admin" />}>
          <Route element={<DashboardLayout role="admin" />}>
            <Route path="/admin"           element={<AdminDashboard />} />
            <Route path="/admin/users"     element={<AdminUsersPage />} />
            <Route path="/admin/stores"    element={<AdminStoresPage />} />
            <Route path="/admin/orders"    element={<AdminOrdersPage />} />
            <Route path="/admin/finance"   element={<AdminFinancePage />} />
            <Route path="/admin/config"    element={<AdminConfigPage />} />
          </Route>
        </Route>

        {/* ── Catch-all ──────────────────────────────────────────────────── */}
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*"    element={<Navigate to="/404" replace />} />
        </Routes>
      </LocationProvider>
    </AuthProvider>
  );
}
