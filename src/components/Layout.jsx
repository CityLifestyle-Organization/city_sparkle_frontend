import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import logo from "../assets/logo.png";

export default function Layout() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState({ pending: 0, fit: 0, unfit: 0 });

  const refreshStats = useCallback(() => {
    api.get("/stats").then((r) => setStats(r.data.data)).catch(() => {});
  }, []);
  useEffect(refreshStats, [refreshStats]);

  const nav = (to, label, count) => (
    <NavLink to={to} onClick={() => setOpen(false)} className={({ isActive }) => `side__link ${isActive ? "is-active" : ""}`}>
      <span>{label}</span>
      {count > 0 && <b className="side__badge">{count}</b>}
    </NavLink>
  );

  return (
    <div className="shell">
      <aside className={`side ${open ? "is-open" : ""}`}>
        <div className="side__brand">
          <img src={logo} alt="City Sparkle" />
          <span>City Sparkle</span>
        </div>
        <nav className="side__nav">
          {nav("/inquiries", "Sparkle Inquiry", stats.pending)}
          {nav("/contact-book", "Contact Book", 0)}
        </nav>
        <div className="side__foot">
          <div className="side__user">{admin?.name}</div>
          <button
            className="btn btn--ghost btn--block"
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Logout
          </button>
        </div>
      </aside>
      {open && <div className="side__shade" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button className="burger" onClick={() => setOpen(true)} aria-label="Menu">☰</button>
          <span className="topbar__title">City Sparkle Panel</span>
        </header>
        <div className="content">
          <Outlet context={{ stats, refreshStats }} />
        </div>
      </div>
    </div>
  );
}
