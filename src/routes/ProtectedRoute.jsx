import { Navigate, Outlet } from "react-router-dom";
import { useSelector } from "react-redux";

// Same rules as the City Lifestyle panel:
//  - no token                 -> back to /login
//  - adminOnly                -> only Admin accounts; anyone else (a Checker/User
//                                created in User Management) is sent to /profile,
//                                the one page every logged-in account has
//  - permission="..."         -> Admin always passes; others need that permission
//
// role / permissions are read from the live profile first and then from the
// user cached at login, field by field (so a field missing in one of them can
// never blank out the other).
const ProtectedRoute = ({ permission = null, adminOnly = false, allowRoles = null }) => {
  const token = localStorage.getItem("token");

  const profile = useSelector((state) => state.auth.profile);
  const authUser = useSelector((state) => state.auth.user);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  const role = profile?.role ?? authUser?.role;

  // Landing page for a non-admin account (never an adminOnly page -> no redirect loop).
  const roleLandingPage = "/profile";

  if (adminOnly && role !== "admin") {
    return <Navigate to={roleLandingPage} replace />;
  }

  if (allowRoles && !allowRoles.includes(role)) {
    return <Navigate to={roleLandingPage} replace />;
  }

  if (permission) {
    const permissions = Array.isArray(profile?.permissions)
      ? profile.permissions
      : Array.isArray(authUser?.permissions)
      ? authUser.permissions
      : [];

    const hasAccess = role === "admin" || permissions.includes(permission);

    if (!hasAccess) {
      return <Navigate to={roleLandingPage} replace />;
    }
  }

  return <Outlet />;
};

export default ProtectedRoute;
