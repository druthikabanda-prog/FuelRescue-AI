import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { LandingPage } from "@/pages/LandingPage";
import { AuthPage } from "@/pages/AuthPage";
import type { UserRole } from "@/types";

// Route-level code splitting for faster initial load
const TravellerPortal = lazy(() =>
  import("@/pages/TravellerPortal").then((m) => ({ default: m.TravellerPortal }))
);
const ProviderDashboard = lazy(() =>
  import("@/pages/ProviderDashboard").then((m) => ({ default: m.ProviderDashboard }))
);
const AdminDashboard = lazy(() =>
  import("@/pages/AdminDashboard").then((m) => ({ default: m.AdminDashboard }))
);
const IoTSimulationPage = lazy(() =>
  import("@/pages/IoTSimulationPage").then((m) => ({ default: m.IoTSimulationPage }))
);
const ArchitecturePage = lazy(() =>
  import("@/pages/ArchitecturePage").then((m) => ({ default: m.ArchitecturePage }))
);

function PageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
      Loading…
    </div>
  );
}

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/auth" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback =
      user.role === "admin" ? "/admin" : user.role === "provider" ? "/provider" : "/traveller";
    return <Navigate to={fallback} replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route
          path="/traveller"
          element={
            <ProtectedRoute allowedRoles={["traveller", "provider", "admin"]}>
              <TravellerPortal />
            </ProtectedRoute>
          }
        />
        <Route
          path="/provider"
          element={
            <ProtectedRoute allowedRoles={["provider", "admin"]}>
              <ProviderDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="/iot-simulation" element={<IoTSimulationPage />} />
        <Route path="/architecture" element={<ArchitecturePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
