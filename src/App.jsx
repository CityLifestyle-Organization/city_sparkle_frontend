import "./App.css";
import "./assets/CSS/PageShell.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { useDispatch } from "react-redux";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { getProfile } from "./redux/auth/authSlice";
import { updateSiteMeta } from "./utilits/updateSiteMeta";
import useIdleLogout from "./hooks/useIdleLogout";
import useFloatingActionMenus from "./hooks/useFloatingActionMenus";

import ProtectedRoute from "./routes/ProtectedRoute";
import TopProgressLoader from "./components/TopProgressLoader";

// Public pages
import Home from "./pages/Home";
const PublicSparkleForm = lazy(() => import("./pages/PublicSparkleForm"));
const GuestCard = lazy(() => import("./pages/GuestCard"));
const Login = lazy(() => import("./pages/Login"));

// Admin panel
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const SparkleEntries = lazy(() => import("./pages/SparkleEntries"));
const CompanyCategory = lazy(() => import("./pages/CompanyCategory"));
const Events = lazy(() => import("./pages/Events"));
const EventForm = lazy(() => import("./pages/EventForm"));
const InviteCards = lazy(() => import("./pages/InviteCards"));
const InviteQrCards = lazy(() => import("./pages/InviteQrCards"));
const GuestCardDesign = lazy(() => import("./pages/GuestCardDesign"));
const User = lazy(() => import("./pages/User"));
const Role = lazy(() => import("./pages/Role"));
const Admin = lazy(() => import("./pages/Admin"));
const Profile = lazy(() => import("./pages/Profile"));

function SiteMetaHandler() {
  const location = useLocation();
  useEffect(() => {
    updateSiteMeta();
  }, [location.pathname]);
  return null;
}

// Logs the person out after 20 minutes without any activity.
function IdleLogoutHandler() {
  useIdleLogout();
  return null;
}

// Keeps every row "Action" dropdown fully visible.
function FloatingActionMenusHandler() {
  useFloatingActionMenus();
  return null;
}

function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    // Public pages don't need the admin profile.
    const path = window.location.pathname;
    const isPublicSitePage = path === "/" || path === "/sparkle" || path === "/guest-card";

    if (localStorage.getItem("token") && !isPublicSitePage) {
      dispatch(getProfile());
    }
  }, [dispatch]);

  return (
    <>
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnHover
        draggable
        theme="light"
      />

      <BrowserRouter>
        <SiteMetaHandler />
        <IdleLogoutHandler />
        <FloatingActionMenusHandler />
        <TopProgressLoader />

        <Suspense fallback={null}>
          <Routes>
            {/* Public (no login) */}
            <Route path="/" element={<Home />} />
            <Route path="/home" element={<Navigate to="/" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/sparkle" element={<PublicSparkleForm />} />
            {/* Guest uploads a photo + types a name, downloads the card */}
            <Route path="/guest-card" element={<GuestCard />} />

            {/* Any logged-in account */}
            <Route element={<ProtectedRoute />}>
              <Route path="/profile" element={<Profile />} />
            </Route>

            {/* Admin only */}
            <Route element={<ProtectedRoute adminOnly />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/inquiries" element={<SparkleEntries mode="inquiry" />} />
              <Route path="/company-categories" element={<CompanyCategory />} />
              <Route path="/contact-book" element={<SparkleEntries mode="contact" />} />
              <Route path="/events" element={<Events />} />
              <Route path="/events/create" element={<EventForm />} />
              <Route path="/events/:id/edit" element={<EventForm />} />
              <Route path="/invite-cards" element={<InviteCards />} />
              <Route path="/invite-qr-cards" element={<InviteQrCards />} />
              <Route path="/guest-card-design" element={<GuestCardDesign />} />
              <Route path="/user" element={<User />} />
              <Route path="/role" element={<Role />} />
              <Route path="/admin" element={<Admin />} />
            </Route>

            <Route path="*" element={<Navigate to="/sparkle" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </>
  );
}

export default App;
