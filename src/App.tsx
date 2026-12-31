import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { I18nProvider } from "@/lib/i18n";
import { AdminAuthProvider } from "@/lib/auth/AdminAuthContext";
import { SiteSettingsProvider } from "@/lib/settings/SiteSettingsContext";
import { SiteLayout } from "@/components/site/SiteLayout";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { RequirePermission } from "@/pages/admin/RequirePermission";

const Home = lazy(() => import("@/pages/Home"));
const Equipment = lazy(() => import("@/pages/Equipment"));
const EquipmentDetail = lazy(() => import("@/pages/EquipmentDetail"));
const Services = lazy(() => import("@/pages/Services"));
const About = lazy(() => import("@/pages/About"));
const RequestQuote = lazy(() => import("@/pages/RequestQuote"));
const Contact = lazy(() => import("@/pages/Contact"));
const NotFound = lazy(() => import("@/pages/NotFound"));

const AdminLogin = lazy(() => import("@/pages/admin/AdminLogin"));
const AdminGuard = lazy(() => import("@/pages/admin/AdminGuard"));
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const AdminInventoryList = lazy(() => import("@/pages/admin/AdminInventoryList"));
const AdminInventoryNew = lazy(() => import("@/pages/admin/AdminInventoryNew"));
const AdminInventoryEdit = lazy(() => import("@/pages/admin/AdminInventoryEdit"));
const AdminLeads = lazy(() => import("@/pages/admin/AdminLeads"));
const AdminSettings = lazy(() => import("@/pages/admin/AdminSettings"));
const AdminCategories = lazy(() => import("@/pages/admin/AdminCategories"));
const AdminDataQuality = lazy(() => import("@/pages/admin/AdminDataQuality"));
const AdminTeam = lazy(() => import("@/pages/admin/AdminTeam"));
const AdminActivityLog = lazy(() => import("@/pages/admin/AdminActivityLog"));

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <I18nProvider>
        <SiteSettingsProvider>
          <AdminAuthProvider>
            <BrowserRouter>
              <Suspense fallback={null}>
                <Routes>
                  <Route element={<SiteLayout />}>
                    <Route index element={<Home />} />
                    <Route path="equipment" element={<Equipment />} />
                    <Route path="equipment/:slug" element={<EquipmentDetail />} />
                    <Route path="services" element={<Services />} />
                    <Route path="about" element={<About />} />
                    <Route path="request-quote" element={<RequestQuote />} />
                    <Route path="contact" element={<Contact />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>

                  <Route path="admin/login" element={<AdminLogin />} />
                  <Route path="admin" element={<AdminGuard />}>
                    <Route element={<AdminLayout />}>
                      <Route index element={<AdminDashboard />} />
                      <Route path="inventory" element={<AdminInventoryList />} />
                      <Route
                        path="inventory/new"
                        element={
                          <RequirePermission check="manageInventory">
                            <AdminInventoryNew />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="inventory/:id/edit"
                        element={
                          <RequirePermission check="manageInventory">
                            <AdminInventoryEdit />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="categories"
                        element={
                          <RequirePermission check="manageInventory">
                            <AdminCategories />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="data-quality"
                        element={
                          <RequirePermission check="manageInventory">
                            <AdminDataQuality />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="leads"
                        element={
                          <RequirePermission check={(p) => p.manageLeads || p.isSalesRep}>
                            <AdminLeads />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="team"
                        element={
                          <RequirePermission check="manageEmployees">
                            <AdminTeam />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="activity-log"
                        element={
                          <RequirePermission check="manageEmployees">
                            <AdminActivityLog />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="settings"
                        element={
                          <RequirePermission check="manageSettings">
                            <AdminSettings />
                          </RequirePermission>
                        }
                      />
                    </Route>
                  </Route>
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AdminAuthProvider>
        </SiteSettingsProvider>
      </I18nProvider>
    </MotionConfig>
  );
}
