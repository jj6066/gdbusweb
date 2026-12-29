import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom'
import PageNotFound from './lib/PageNotFound.jsx'
import { AuthProvider, useAuth } from '@/lib/AuthContext'
import UserNotRegisteredError from '@/components/UserNotRegisteredError'
import { ElderlyModeProvider } from '@/lib/ElderlyModeContext'
import AppLayout from '@/components/layout/AppLayout'

import RouteInfo from '@/pages/RouteInfo';
import RouteMapPage from '@/pages/RouteMapPage';
import RouteTimetable from '@/pages/RouteTimetable';
import Home from "@/pages/Home"
import BusSearch from "@/pages/BusSearch"
import ReportProblem from "@/pages/ReportProblem"
import LowFloorRequest from "@/pages/LowFloorRequest"
import TrackCase from "@/pages/TrackCase"
import LostFound from "@/pages/LostFound"
import TicketIssue from "@/pages/TicketIssue"
import RoutePlanner from "@/pages/RoutePlanner"
import VehicleTracker from "@/pages/VehicleTracker"
import RouteAlerts from "@/pages/RouteAlerts"
import Recruit from "@/pages/Recruit"
import AboutStations from "@/pages/AboutStations"
import About from "@/pages/About"
import SexualHarassmentPrevention from "@/pages/SexualHarassmentPrevention"
import PassengerContract from "@/pages/PassengerContract"
import PowerBankSafety from "@/pages/PowerBankSafety"
import StationInfo from "@/pages/StationInfo"
import Links from "@/pages/Links"
import RouteOverview from "@/pages/RouteOverview"
import StopInfo from "@/pages/StopInfo"
import CorporateCulture from "@/pages/CorporateCulture"
import CaseManagement from "@/pages/CaseManagement"
import AnnouncementDetail from "@/pages/AnnouncementDetail"
import InfoCenter from "@/pages/InfoCenter"
import ShareholderArea from "@/pages/ShareholderArea"
import StaffPage from "@/pages/Staff"
import Login from "@/pages/Login"

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth()

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    )
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />
    } else if (authError.type === 'auth_required') {
      navigateToLogin()
      return null
    }
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/bus-search" element={<BusSearch />} />
        <Route path="/report" element={<ReportProblem />} />
        <Route path="/low-floor" element={<LowFloorRequest />} />
        <Route path="/track" element={<TrackCase />} />
        <Route path="/lost-found" element={<LostFound />} />
        <Route path="/ticket-issue" element={<TicketIssue />} />
        <Route path="/route-planner" element={<RoutePlanner />} />
        <Route path="/vehicle-tracker" element={<VehicleTracker />} />
        <Route path="/route-alerts" element={<RouteAlerts />} />
        <Route path="/announcements/:slug" element={<AnnouncementDetail />} />
        <Route path="/recruit" element={<Recruit />} />
        <Route path="/about/stations" element={<AboutStations />} />
        <Route path="/links" element={<Links />} />
        <Route path="/route-overview" element={<RouteOverview />} />
        <Route path="/stop-info" element={<StopInfo />} />
        <Route path="/about" element={<About />} />
        <Route path="/sexual-harassment-prevention" element={<SexualHarassmentPrevention />} />
        <Route path="/passenger-contract" element={<PassengerContract />} />
        <Route path="/power-bank-safety" element={<PowerBankSafety />} />
        <Route path="/station-info" element={<StationInfo />} />
        <Route path="/route-info/:id" element={<RouteInfo />} />
        <Route path="/route-map/:id" element={<RouteMapPage />} />
        <Route path="/route-timetable/:id" element={<RouteTimetable />} />
        <Route path="/corporate-culture" element={<CorporateCulture />} />
        <Route path="/case-management" element={<CaseManagement />} />
        <Route path="/info-center" element={<InfoCenter />} />
        <Route path="/shareholder-area" element={<ShareholderArea />} />
        <Route path="/staff" element={<StaffPage />} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  )
}

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <ElderlyModeProvider>
          <Router>
            <AuthenticatedApp />
          </Router>
          <Toaster />
          <SonnerToaster position="top-center" richColors />
        </ElderlyModeProvider>
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App
