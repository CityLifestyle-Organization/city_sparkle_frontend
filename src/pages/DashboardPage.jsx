import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import DashboardCard from "../components/DashboardCard";
import api from "../api/axios";
import "../assets/CSS/DashboardPage.css";
import "../assets/CSS/DashboardResponsive.css";

// City Sparkle dashboard - same look as the City Lifestyle dashboard
// (cards in sections, "i" info button on every number, skeleton while loading).
const num = (v) => String(Number(v) || 0);

export default function DashboardPage() {
  const profile = useSelector((state) => state.auth.profile);
  const authUser = useSelector((state) => state.auth.user);
  const currentUser = profile || authUser;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [stats, invite, users, admins] = await Promise.all([
        api.get("/stats"),
        api.get("/invite-guests", { params: { page: 1, limit: 1 } }),
        api.get("/users", { params: { page: 1, limit: 1 } }),
        api.get("/admin"),
      ]);
      setData({
        stats: stats.data?.data || {},
        invite: invite.data?.data?.counts || {},
        users: users.data?.data?.pagination?.total ?? 0,
        admins: Array.isArray(admins.data?.data) ? admins.data.data.length : 0,
      });
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const inquiryCards = useMemo(
    () => [
      {
        key: "pending",
        title: "Pending Inquiries",
        amountValue: num(data?.stats?.pending),
        infoText: "Entries submitted from the public Sparkle form that are still waiting for a Fit / Unfit decision.",
      },
    ],
    [data]
  );

  const decisionCards = useMemo(
    () => [
      {
        key: "fit",
        title: "Fit (Contact Book)",
        amountValue: num(data?.stats?.fit),
        infoText: "Inquiries you marked Fit. They are kept in the Contact Book.",
      },
      {
        key: "unfit",
        title: "Unfit",
        amountValue: num(data?.stats?.unfit),
        infoText: "Inquiries you marked Unfit. They are not shown anywhere in the panel.",
      },
    ],
    [data]
  );

  const contactCards = useMemo(
    () => [
      {
        key: "contacts",
        title: "Total Contacts",
        amountValue: num(data?.stats?.fit),
        infoText: "Everyone in the Contact Book (all inquiries marked Fit).",
      },
    ],
    [data]
  );

  const inviteCards = useMemo(
    () => [
      {
        key: "inviteAll",
        title: "Total Guests",
        amountValue: num(data?.invite?.all),
        infoText: "All guests added to Invitation Cards (imported from a CSV or added by hand).",
      },
      {
        key: "inviteSent",
        title: "Cards Sent",
        amountValue: num(data?.invite?.sent),
        infoText: "Guests whose invitation card has been sent on WhatsApp.",
      },
      {
        key: "invitePending",
        title: "Pending",
        amountValue: num((data?.invite?.pending || 0) + (data?.invite?.sending || 0)),
        infoText: "Guests whose card is waiting to be sent (or is being sent right now).",
      },
      {
        key: "inviteFailed",
        title: "Failed",
        amountValue: num(data?.invite?.failed),
        infoText: "Cards that could not be sent. Open Invitation Cards and send them again.",
      },
    ],
    [data]
  );

  const userCards = useMemo(
    () => [
      {
        key: "users",
        title: "Total Users",
        amountValue: num(data?.users),
        infoText: "Checker / User accounts created in User Management.",
      },
      {
        key: "admins",
        title: "Total Admins",
        amountValue: num(data?.admins),
        infoText: "Admin accounts that can log in to this panel.",
      },
    ],
    [data]
  );

  const sections = [
    {
      key: "booking",
      title: "Sparkle Inquiry",
      subtitle: "New entries from the public form",
      to: "/inquiries",
      linkLabel: "View Inquiries",
      cards: inquiryCards,
    },
    {
      key: "quantity",
      title: "Inquiry Decisions",
      subtitle: "What you decided so far",
      to: "/contact-book",
      linkLabel: "View Contact Book",
      cards: decisionCards,
    },
    {
      key: "entry",
      title: "Contact Book",
      subtitle: "Everyone marked Fit",
      to: "/contact-book",
      linkLabel: "View Contact Book",
      cards: contactCards,
    },
    {
      key: "attendance",
      title: "Invitation Cards",
      subtitle: "WhatsApp invitation cards",
      to: "/invite-cards",
      linkLabel: "View Invitation Cards",
      cards: inviteCards,
    },
    {
      key: "crew",
      title: "User Management",
      subtitle: "People who can log in to this panel",
      to: "/user",
      linkLabel: "View Users",
      cards: userCards,
    },
  ];

  return (
    <div className="dashboardPage appPage">
      <Sidebar />

      <div className="mainArea appMain">
        <Header />

        <div className="content appContent">
          <div className="dashboardPage-topRow">
            <div>
              <h1 className="pageDashboardTitle appPageTitle">Dashboard</h1>
              <p className="pageSubtitle" style={{ margin: 0 }}>Dashboard</p>
            </div>
          </div>

          <div className="dashboardPage-body">
            {error && (
              <div className="dashboardErrorBar">
                <span className="dashboardError">{error}</span>
                <button type="button" className="dashboardRetryBtn" onClick={load}>
                  Retry
                </button>
              </div>
            )}

            {loading && !data ? (
              <>
                <section className="eventInfoCard">
                  <div className="skeletonBlock skeletonAmount" />
                  <div className="skeletonBlock skeletonRow" style={{ marginTop: 14 }} />
                </section>
                <div className="dashSections">
                  {["booking", "quantity", "entry", "attendance", "crew"].map((k) => (
                    <section className={`dashSection dashSection--${k}`} key={k}>
                      <DashboardCardSkeleton />
                    </section>
                  ))}
                </div>
              </>
            ) : error && !data ? null : (
              <>
                <section className="eventInfoCard">
                  <div className="eventInfoCard__head">
                    <span className="eventInfoCard__tag">City Sparkle</span>
                    <h2 className="eventInfoCard__title">Sparkle Panel</h2>
                  </div>

                  <dl className="eventInfoCard__grid">
                    <div className="eventInfoCard__item">
                      <dt>Logged in as</dt>
                      <dd>{currentUser?.name || "-"}</dd>
                    </div>
                    <div className="eventInfoCard__item">
                      <dt>Role</dt>
                      <dd style={{ textTransform: "capitalize" }}>{currentUser?.role || "-"}</dd>
                    </div>
                    <div className="eventInfoCard__item">
                      <dt>Public Form</dt>
                      <dd>
                        <a href="/sparkle" target="_blank" rel="noreferrer">
                          {window.location.origin}/sparkle
                        </a>
                      </dd>
                    </div>
                  </dl>
                </section>

                <div className="dashSections">
                  {sections.map((section) => (
                    <section className={`dashSection dashSection--${section.key}`} key={section.key}>
                      <div className="dashSection__head">
                        <div>
                          <h2 className="dashSection__title">{section.title}</h2>
                          <p className="dashSection__sub">{section.subtitle}</p>
                        </div>
                        <Link className="dashSection__link" to={section.to}>
                          {section.linkLabel} &rarr;
                        </Link>
                      </div>

                      <div className="dashSection__cards">
                        {section.cards.map((card) => (
                          <DashboardCard
                            key={card.key}
                            compact
                            title={card.title}
                            amountValue={card.amountValue}
                            amountLabel={card.title}
                            hideBody
                            infoText={card.infoText}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DashboardCardSkeleton() {
  return (
    <div className="card card--compact cardSkeleton">
      <div className="skeletonBlock skeletonAmount" />
      <div className="skeletonBlock skeletonRow" style={{ marginBottom: 0 }} />
    </div>
  );
}
