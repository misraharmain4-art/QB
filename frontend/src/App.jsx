import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LocationProvider } from './context/LocationContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import LoadingSpinner from './components/common/LoadingSpinner';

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
const NeighborhoodDealsPage = lazy(() => import('./pages/customer/NeighborhoodDealsPage'));
const RewardsPage           = lazy(() => import('./pages/customer/RewardsPage'));
const HouseholdPlannerPage  = lazy(() => import('./pages/customer/HouseholdPlannerPage'));
const CustomerReturnsPage   = lazy(() => import('./pages/customer/CustomerReturnsPage'));

// ── Shopkeeper pages (lazy-loaded) ────────────────────────────────────────────
const SKDashboard       = lazy(() => import('./pages/shopkeeper/SKDashboard'));
const SKStorePage       = lazy(() => import('./pages/shopkeeper/SKStorePage'));
const SKInventoryPage   = lazy(() => import('./pages/shopkeeper/SKInventoryPage'));
const SKOrdersPage      = lazy(() => import('./pages/shopkeeper/SKOrdersPage'));
const SKOrderDetailPage = lazy(() => import('./pages/shopkeeper/SKOrderDetailPage'));
const SKEarningsPage    = lazy(() => import('./pages/shopkeeper/SKEarningsPage'));
const SKExpiryPage      = lazy(() => import('./pages/shopkeeper/SKExpiryPage'));
const SKAssistantPage   = lazy(() => import('./pages/shopkeeper/SKAssistantPage'));
const SKReturnsPage     = lazy(() => import('./pages/shopkeeper/SKReturnsPage'));

// ── Delivery partner pages (lazy-loaded) ──────────────────────────────────────
const DPDashboard       = lazy(() => import('./pages/delivery/DPDashboard'));
const DPAssignmentsPage = lazy(() => import('./pages/delivery/DPAssignmentsPage'));
const DPDeliveryPage    = lazy(() => import('./pages/delivery/DPDeliveryPage'));
const DPEarningsPage    = lazy(() => import('./pages/delivery/DPEarningsPage'));
const DPReturnPickupsPage = lazy(() => import('./pages/delivery/DPReturnPickupsPage'));

// ── Admin pages (lazy-loaded) ─────────────────────────────────────────────────
const AdminDashboard    = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminUsersPage    = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminStoresPage   = lazy(() => import('./pages/admin/AdminStoresPage'));
const AdminOrdersPage   = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminReturnsPage  = lazy(() => import('./pages/admin/AdminReturnsPage'));
const AdminFinancePage    = lazy(() => import('./pages/admin/AdminFinancePage'));
const AdminConfigPage     = lazy(() => import('./pages/admin/AdminConfigPage'));
const AdminProductsPage   = lazy(() => import('./pages/admin/AdminProductsPage'));
const AdminCategoriesPage = lazy(() => import('./pages/admin/AdminCategoriesPage'));
const AdminExpiryPage     = lazy(() => import('./pages/admin/AdminExpiryPage'));
const AdminDeliveriesPage = lazy(() => import('./pages/admin/AdminDeliveriesPage'));
const AdminDeliveryPartnersPage = lazy(() => import('./pages/admin/AdminDeliveryPartnersPage'));
const AdminCouponsPage    = lazy(() => import('./pages/admin/AdminCouponsPage'));
const AdminOperationsPage = lazy(() => import('./pages/admin/AdminOperationsPage'));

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
        <Suspense fallback={<LoadingSpinner fullscreen />}>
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
          <Route path="/deals"                 element={<NeighborhoodDealsPage />} />
          <Route path="/faq"                   element={<InfoPage type="faq" />} />
          <Route path="/terms"                 element={<InfoPage type="terms" />} />
          <Route path="/privacy"               element={<InfoPage type="privacy" />} />

          <Route element={<ProtectedRoute role="customer" />}>
            <Route path="/cart"                element={<CartPage />} />
            <Route path="/checkout"            element={<CheckoutPage />} />
            <Route path="/orders"              element={<OrdersPage />} />
            <Route path="/orders/:orderId"     element={<OrderDetailPage />} />
            <Route path="/rewards"             element={<RewardsPage />} />
            <Route path="/planner"             element={<HouseholdPlannerPage />} />
            <Route path="/returns"             element={<CustomerReturnsPage />} />
            <Route path="/profile"             element={<ProfilePage />} />
          </Route>
        </Route>

        {/* ── Shopkeeper routes ──────────────────────────────────────────── */}
        <Route element={<ProtectedRoute role="shopkeeper" />}>
          <Route element={<DashboardLayout role="shopkeeper" />}>
            <Route path="/shopkeeper"                      element={<SKDashboard />} />
            <Route path="/shopkeeper/store"                element={<SKStorePage />} />
            <Route path="/shopkeeper/inventory"            element={<SKInventoryPage />} />
            <Route path="/shopkeeper/expiry"               element={<SKExpiryPage />} />
            <Route path="/shopkeeper/assistant"            element={<SKAssistantPage />} />
            <Route path="/shopkeeper/returns"              element={<SKReturnsPage />} />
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
            <Route path="/delivery/returns"                element={<DPReturnPickupsPage />} />
            <Route path="/delivery/earnings"               element={<DPEarningsPage />} />
          </Route>
        </Route>

        {/* ── Admin routes ───────────────────────────────────────────────── */}
        <Route element={<ProtectedRoute role="admin" />}>
          <Route element={<DashboardLayout role="admin" />}>
            <Route path="/admin"           element={<AdminDashboard />} />
            <Route path="/admin/users"     element={<AdminUsersPage />} />
            <Route path="/admin/stores"     element={<AdminStoresPage />} />
            <Route path="/admin/products"   element={<AdminProductsPage />} />
            <Route path="/admin/categories" element={<AdminCategoriesPage />} />
            <Route path="/admin/orders"     element={<AdminOrdersPage />} />
            <Route path="/admin/returns"    element={<AdminReturnsPage />} />
            <Route path="/admin/deliveries" element={<AdminDeliveriesPage />} />
            <Route path="/admin/delivery-partners" element={<AdminDeliveryPartnersPage />} />
            <Route path="/admin/expiry"     element={<AdminExpiryPage />} />
            <Route path="/admin/coupons"    element={<AdminCouponsPage />} />
            <Route path="/admin/finance"    element={<AdminFinancePage />} />
            <Route path="/admin/operations" element={<AdminOperationsPage />} />
            <Route path="/admin/config"     element={<AdminConfigPage />} />
          </Route>
        </Route>

        {/* ── Catch-all ──────────────────────────────────────────────────── */}
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*"    element={<Navigate to="/404" replace />} />
        </Routes>
        </Suspense>
      </LocationProvider>
    </AuthProvider>
  );
}
