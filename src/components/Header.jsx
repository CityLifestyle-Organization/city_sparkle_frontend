import { HiOutlineMenu, HiOutlineLogout } from "react-icons/hi";
import "../assets/CSS/Header.css";
import ApkDownloadButton from "./ApkDownloadButton";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { clearAuth, getProfile } from "../redux/auth/authSlice";
import Swal from "sweetalert2";

export default function Header({ title = "Dashboard" }) {
  const profile = useSelector((state) => state.auth.profile);
  const authUser = useSelector((state) => state.auth.user);
  const token = useSelector((state) => state.auth.token);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Current logged-in user
  // Prefer profile API data, otherwise use login data
  const currentUser = profile || authUser;

  // Previously nothing in the app dispatched getProfile() until the user
  // navigated to /profile (Profile.jsx's own mount effect) — that's why
  // the Header only ever showed the latest profileImage AFTER visiting
  // the profile page once. Header now fetches the authoritative profile
  // itself as soon as it mounts, so state.auth.profile (and therefore
  // `currentUser`, and the avatar below) is fresh immediately. Guarded by
  // `!profile` so this only fires once per session — once populated,
  // `state.auth.profile` stays in the store across route changes and
  // Header re-mounts, and is only cleared again on logout.
  useEffect(() => {
    if (token && !profile) {
      dispatch(getProfile());
    }
  }, [dispatch, token, profile]);

  // Open sidebar
  const handleMenuClick = () => {
    window.dispatchEvent(new Event("toggle-sidebar"));
  };

  // Profile image — same field/fallback pattern already used in User.jsx's
  // list view (user.profileImage || LOGO_AVATAR), except the generated
  // avatar's initials are now based on the CURRENT user's own name
  // (falls back to "U" only if no name is available yet) instead of a
  // hardcoded "cl", so the header always shows initials that actually
  // match whoever is logged in.
  const LOGO_AVATAR = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    currentUser?.name || "U"
  )}&background=17a2b8&color=fff&bold=true`;

  const PROFILE_IMAGE_URL = currentUser?.profileImage || LOGO_AVATAR;

  // Logout
  const handleLogout = async () => {
    if (!token) return;

    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Are you sure you want to logout?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Logout",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    // Clear local auth state
    dispatch(clearAuth());

    // After logout go straight to the login page (not the home page)
    navigate("/login", { replace: true });
  };

  return (
    <>
      <header className="header">
        {/* Hamburger */}
        <button
          type="button"
          className="hamburgerButton"
          onClick={handleMenuClick}
          aria-label="Open sidebar"
        >
          <HiOutlineMenu />
        </button>

        {/* Page Title */}
        <span className="pageTitle">{title}</span>

        <div className="headerRight">
          {/* Download the Android app */}
          <ApkDownloadButton />

          {/* Logout */}
          <button
            type="button"
            className="logoutButton"
            onClick={handleLogout}
            aria-label="Logout"
            title="Logout"
          >
            <HiOutlineLogout />
          </button>

          {/* Profile — display-only for Checker: no click, no /profile nav */}
          <div
            onClick={() => navigate("/profile")}
            className="profileWrap"
          >
            <img
              src={PROFILE_IMAGE_URL}
              alt={currentUser?.name || "User profile"}
              className="profileImage"
              // If the saved profile image URL is broken / unreachable, fall
              // back to the generated initials avatar instead of showing the
              // browser's broken-image icon + alt text in the header.
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = LOGO_AVATAR;
              }}
            />
          </div>
        </div>
      </header>

    </>
  );
}