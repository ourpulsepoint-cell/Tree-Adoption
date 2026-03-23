import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import AppHeader from "@/components/AppHeader";
import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import FollowUpPage from "@/pages/FollowUpPage";
import PointsPage from "@/pages/PointsPage";
import ProfilePage from "@/pages/ProfilePage";
import AdminPage from "@/pages/AdminPage";
import NotFound from "./pages/NotFound.tsx";
import { Loader2 } from "lucide-react";

const TreeFormPage = lazy(() => import("@/pages/TreeFormPage"));
const MapPage = lazy(() => import("@/pages/MapPage"));
const NationalDashboardPage = lazy(() => import("@/pages/NationalDashboardPage"));
const SponsorPage = lazy(() => import("@/pages/SponsorPage"));
const ReportsPage = lazy(() => import("@/pages/ReportsPage"));

const queryClient = new QueryClient();

function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <LoginPage />;

  return (
    <>
      <AppHeader />
      <Suspense fallback={<div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/plant" element={<TreeFormPage />} />
          <Route path="/followup" element={<FollowUpPage />} />
          <Route path="/points" element={<PointsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/national" element={<NationalDashboardPage />} />
          <Route path="/sponsors" element={<SponsorPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuthProvider>
          <BrowserRouter>
            <AuthGate />
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
