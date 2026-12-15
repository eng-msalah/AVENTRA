import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import { useAppDispatch } from '@/shared/store/hooks';
import { initSession } from '@/features/auth/authSlice';
import { RequireAuth } from '@/features/auth/components/RequireAuth';
import { RequireAdmin } from '@/features/auth/components/RequireAdmin';
import { RequireSuperadmin } from '@/features/auth/components/RequireSuperadmin';
import { LoadingGate, LoadingScreen } from '@/shared/components/ui';
import Layout from '@/shared/components/layout/Layout';

// Every page is code-split: its chunk (and the components/forms it imports)
// downloads only when the route is actually visited.
const LoginScreen = lazy(() => import('@/features/auth/pages/LoginScreen').then((m) => ({ default: m.LoginScreen })));
const LegalPage = lazy(() => import('@/features/legal/pages/LegalPage'));
const FaqPage = lazy(() => import('@/features/faq/pages/FaqPage'));
const SuperAdminLayout = lazy(() => import('@/features/superadmin/pages/SuperAdminLayout'));
const SuperAdminCompaniesPage = lazy(() => import('@/features/superadmin/pages/SuperAdminCompaniesPage'));
const SuperAdminDashboardPage = lazy(() => import('@/features/superadmin/pages/SuperAdminDashboardPage'));
const SuperAdminOverviewPage = lazy(() => import('@/features/superadmin/pages/SuperAdminOverviewPage'));
const SuperAdminAgenciesPage = lazy(() => import('@/features/superadmin/pages/SuperAdminAgenciesPage'));
const SuperAdminSystemHealthPage = lazy(() => import('@/features/superadmin/pages/SuperAdminSystemHealthPage'));
const SuperAdminPlatformSettingsPage = lazy(
  () => import('@/features/superadmin/pages/SuperAdminPlatformSettingsPage'),
);
const SuperAdminAuditLogPage = lazy(() => import('@/features/superadmin/pages/SuperAdminAuditLogPage'));
const SuperAdminAnnouncementsPage = lazy(() => import('@/features/superadmin/pages/SuperAdminAnnouncementsPage'));
const DashboardPage = lazy(() => import('@/features/dashboard/pages/DashboardPage'));
const ReportsPage = lazy(() => import('@/features/reports/pages/ReportsPage'));
const BookingsPage = lazy(() => import('@/features/bookings/pages/BookingsPage'));
const TransfersPage = lazy(() => import('@/features/transfers/pages/TransfersPage'));
const CarsPage = lazy(() => import('@/features/cars/pages/CarsPage'));
const ExcursionsPage = lazy(() => import('@/features/excursions/pages/ExcursionsPage'));
const ProvidersPage = lazy(() => import('@/features/providers/pages/ProvidersPage'));
const FlightsPage = lazy(() => import('@/features/flights/pages/FlightsPage'));
const AirlinesPage = lazy(() => import('@/features/airlines/pages/AirlinesPage'));
const HotelsPage = lazy(() => import('@/features/hotels/pages/HotelsPage'));
const HotelProfilePage = lazy(() => import('@/features/hotels/pages/HotelProfilePage'));
const EmployeesPage = lazy(() => import('@/features/employees/pages/EmployeesPage'));
const EmployeeProfilePage = lazy(() => import('@/features/employees/pages/EmployeeProfilePage'));
const ClientProfilePage = lazy(() => import('@/features/clients/pages/ClientProfilePage'));
const ClientsPage = lazy(() => import('@/features/clients/pages/ClientsPage'));
const InquiriesPage = lazy(() => import('@/features/inquiries/pages/InquiriesPage'));
const ConverterPage = lazy(() => import('@/features/converter/pages/ConverterPage'));
const EmailTemplatesPage = lazy(() => import('@/features/emailTemplates/pages/EmailTemplatesPage'));
const WhatsappTemplatesPage = lazy(() => import('@/features/whatsappTemplates/pages/WhatsappTemplatesPage'));
const SettingsLayout = lazy(() => import('@/features/settings/pages/SettingsLayout'));
const SettingsIndexPage = lazy(() => import('@/features/settings/pages/SettingsIndexPage'));
const SettingsPreferencesPage = lazy(() => import('@/features/settings/pages/SettingsPreferencesPage'));
const SettingsCitiesPage = lazy(() => import('@/features/settings/pages/SettingsCitiesPage'));
const SettingsTermsPage = lazy(() => import('@/features/settings/pages/SettingsTermsPage'));
const SettingsCurrenciesPage = lazy(() => import('@/features/settings/pages/SettingsCurrenciesPage'));
const SettingsWhatsAppPage = lazy(() => import('@/features/settings/pages/SettingsWhatsAppPage'));


// Stable root references: created once at module scope, so the Suspense
// fallbacks below never re-render while a route chunk is in flight.
const pageFallback = <LoadingScreen />;

// Route fallbacks that render INSIDE the app/superadmin shell (below the
// fixed header). They use .ld-gate, not .ld-screen, so the illustration
// stays centered in the visible content area without a 100dvh
// full-viewport block or an opaque background over the shell.
const pageFallbackNested = <LoadingGate />;

export default function App() {
  const { lang, dir } = useI18n();
  const dispatch = useAppDispatch();

  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;
  }, [dir, lang]);

  // Ask the server to restore the cookie-backed session once at boot.
  useEffect(() => {
    void dispatch(initSession());
  }, [dispatch]);


  
  return (
    <div dir={dir}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Suspense fallback={pageFallback}><LoginScreen /></Suspense>} />
          {/* Public legal documents: reachable signed-out (linked from the login
              screen footer), so they must stay outside <RequireAuth>. Each one is
              its own route and owns its sections; the shell is shared. `key`
              forces a clean remount when moving between documents so the reveal
              sweep, active-section state and scroll offset all reset. */}
          <Route path="/terms" element={<Suspense fallback={pageFallback}><LegalPage key="terms" doc="terms" /></Suspense>} />
          <Route path="/privacy" element={<Suspense fallback={pageFallback}><LegalPage key="privacy" doc="privacy" /></Suspense>} />
          <Route path="/sla" element={<Suspense fallback={pageFallback}><LegalPage key="sla" doc="sla" /></Suspense>} />
          <Route path="/dpa" element={<Suspense fallback={pageFallback}><LegalPage key="dpa" doc="dpa" /></Suspense>} />
          <Route path="/faq" element={<Suspense fallback={pageFallback}><FaqPage /></Suspense>} />
          {/* Platform Super Admin panel: standalone, outside the tenant shell. */}
          {/* Overview, Dashboard and Agencies are full-screen consoles that
              share the SuperAdminShell (own sidebar + header), so they sit
              outside the SuperAdminLayout shell. */}
          <Route
            path="/superadmin/overview"
            element={
              <RequireSuperadmin>
                <Suspense fallback={pageFallback}><SuperAdminOverviewPage /></Suspense>
              </RequireSuperadmin>
            }
          />
          <Route
            path="/superadmin/dashboard"
            element={
              <RequireSuperadmin>
                <Suspense fallback={pageFallback}><SuperAdminDashboardPage /></Suspense>
              </RequireSuperadmin>
            }
          />
          <Route
            path="/superadmin/agencies"
            element={
              <RequireSuperadmin>
                <Suspense fallback={pageFallback}><SuperAdminAgenciesPage /></Suspense>
              </RequireSuperadmin>
            }
          />
          <Route
            path="/superadmin/health"
            element={
              <RequireSuperadmin>
                <Suspense fallback={pageFallback}><SuperAdminSystemHealthPage /></Suspense>
              </RequireSuperadmin>
            }
          />
          <Route
            path="/superadmin/audit"
            element={
              <RequireSuperadmin>
                <Suspense fallback={pageFallback}><SuperAdminAuditLogPage /></Suspense>
              </RequireSuperadmin>
            }
          />
          <Route
            path="/superadmin/announcements"
            element={
              <RequireSuperadmin>
                <Suspense fallback={pageFallback}><SuperAdminAnnouncementsPage /></Suspense>
              </RequireSuperadmin>
            }
          />
          <Route
            path="/superadmin/platform-settings"
            element={
              <RequireSuperadmin>
                <Suspense fallback={pageFallback}><SuperAdminPlatformSettingsPage /></Suspense>
              </RequireSuperadmin>
            }
          />
          <Route
            path="/superadmin"
            element={
              <RequireSuperadmin>
                <Suspense fallback={pageFallback}><SuperAdminLayout /></Suspense>
              </RequireSuperadmin>
            }
          >
            <Route index element={<Navigate to="/superadmin/dashboard" replace />} />
            <Route path="companies" element={<Suspense fallback={pageFallbackNested}><SuperAdminCompaniesPage /></Suspense>} />
          </Route>
          <Route
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route path="/" element={<Suspense fallback={pageFallbackNested}><DashboardPage /></Suspense>} />
            <Route path="/reports" element={<Suspense fallback={pageFallbackNested}><ReportsPage /></Suspense>} />
            <Route path="/bookings" element={<Suspense fallback={pageFallbackNested}><BookingsPage /></Suspense>} />
            <Route path="/transfers" element={<Suspense fallback={pageFallbackNested}><TransfersPage /></Suspense>} />
            <Route path="/cars" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><CarsPage /></RequireAdmin></Suspense>} />
            <Route path="/excursions" element={<Suspense fallback={pageFallbackNested}><ExcursionsPage /></Suspense>} />
            <Route path="/providers" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><ProvidersPage /></RequireAdmin></Suspense>} />
            <Route path="/flights" element={<Suspense fallback={pageFallbackNested}><FlightsPage /></Suspense>} />
            <Route path="/airlines" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><AirlinesPage /></RequireAdmin></Suspense>} />
            {/* Hotels are shared reference data: every signed-in user may
                browse them; all mutating controls are admin-only (enforced
                server-side too). */}
            <Route path="/hotels" element={<Suspense fallback={pageFallbackNested}><HotelsPage /></Suspense>} />
            <Route path="/hotels/:hotelId" element={<Suspense fallback={pageFallbackNested}><HotelProfilePage /></Suspense>} />
            <Route path="/employees" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><EmployeesPage /></RequireAdmin></Suspense>} />
            <Route path="/employees/me" element={<Suspense fallback={pageFallbackNested}><EmployeeProfilePage /></Suspense>} />
            <Route path="/employees/:employeeId" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><EmployeeProfilePage /></RequireAdmin></Suspense>} />
            <Route path="/clients" element={<Suspense fallback={pageFallbackNested}><ClientsPage /></Suspense>} />
            <Route path="/inquiries" element={<Suspense fallback={pageFallbackNested}><InquiriesPage /></Suspense>} />
            {/* Personal utility: convert amounts with live exchange rates. */}
            <Route path="/converter" element={<Suspense fallback={pageFallbackNested}><ConverterPage /></Suspense>} />
            {/* Canonical route uses the Client's stable _id. Legacy name-based
                URLs are still resolved by ClientProfilePage for old bookmarks. */}
            <Route path="/clients/:clientId" element={<Suspense fallback={pageFallbackNested}><ClientProfilePage /></Suspense>} />
            <Route path="/email-templates" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><EmailTemplatesPage /></RequireAdmin></Suspense>} />
            <Route path="/whatsapp-templates" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><WhatsappTemplatesPage /></RequireAdmin></Suspense>} />
            <Route path="/settings" element={<Suspense fallback={pageFallbackNested}><SettingsLayout /></Suspense>}>
              <Route index element={<Suspense fallback={pageFallbackNested}><SettingsIndexPage /></Suspense>} />
              <Route path="preferences" element={<Suspense fallback={pageFallbackNested}><SettingsPreferencesPage /></Suspense>} />
              <Route path="cities" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><SettingsCitiesPage /></RequireAdmin></Suspense>} />
              <Route path="terms" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><SettingsTermsPage /></RequireAdmin></Suspense>} />
              <Route path="currencies" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><SettingsCurrenciesPage /></RequireAdmin></Suspense>} />
              <Route path="whatsapp" element={<Suspense fallback={pageFallbackNested}><RequireAdmin><SettingsWhatsAppPage /></RequireAdmin></Suspense>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </div>
  );
}
