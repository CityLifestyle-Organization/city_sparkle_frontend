import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FaPlus, FaEdit, FaTrash, FaPowerOff } from "react-icons/fa";

import DashboardLayout from "../components/DashboardLayout";
import { listEventsApi, changeEventStatusApi, deleteEventApi } from "../services/eventService";
import { getApiErrorMessage } from "../utilits/apiError";
import { showSuccess, showError } from "../utilits/toast";
import { confirmDialog } from "../utilits/appSwal";
import "../assets/CSS/Events.css";

const formatWhen = (iso) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "-";

export default function Events() {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await listEventsApi();
      setEvents(res.data.items || []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load events"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (event) => {
    try {
      const res = await changeEventStatusApi(event._id, !event.isActive);
      showSuccess(res.message);
      load();
    } catch (err) {
      showError(getApiErrorMessage(err, "Failed to change the status"));
    }
  };

  const handleDelete = async (event) => {
    const ok = await confirmDialog({
      title: "Delete this event?",
      text: `"${event.title}" will be removed from the list. Invitation cards will no longer use its message.`,
      confirmText: "Yes, delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      const res = await deleteEventApi(event._id);
      showSuccess(res.message);
      load();
    } catch (err) {
      showError(getApiErrorMessage(err, "Failed to delete the event"));
    }
  };

  const message = loading ? "Loading..." : error || (events.length === 0 ? "No events yet. Click \u201cCreate Event\u201d." : "");

  return (
    <DashboardLayout title="Events">
      <div className="evPage">
        <div className="evTop">
          <div>
            <h1 className="appPageTitle">Events</h1>
            <div className="evCrumb">
              <Link to="/dashboard">Dashboard</Link>
              <span>-</span>
              <span className="evCrumb__cur">Events</span>
            </div>
          </div>
          <Link to="/events/create" className="evBtn evBtn--primary">
            <FaPlus /> Create Event
          </Link>
        </div>

        <div className="evInfo">
          The <b>Active event</b> is the running / upcoming one that starts first (else the latest finished one).
          Invitation Cards send <b>its</b> WhatsApp message &ndash; so for a new event just create it here with the new
          approved template name. No code or .env change.
        </div>

        <div className="evCard">
          <div className="evTableWrap">
            <table className="evTable">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Date &amp; time</th>
                  <th>Venue</th>
                  <th>Invitation card template</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {message ? (
                  <tr>
                    <td colSpan={6} className="evEmpty">
                      {message}
                    </td>
                  </tr>
                ) : (
                  events.map((ev) => (
                    <tr key={ev._id}>
                      <td data-label="Event">
                        <div>
                          <div className="evName">{ev.title}</div>
                          {ev.edition && <div className="evMuted">{ev.edition}</div>}
                        </div>
                      </td>
                      <td data-label="Date & time">{formatWhen(ev.startDateTime)}</td>
                      <td data-label="Venue">{ev.venueName || "-"}</td>
                      <td data-label="Template">
                        {ev.waInviteCardTemplate ? (
                          <code className="evCode">{ev.waInviteCardTemplate}</code>
                        ) : (
                          <span className="evMuted">Default (.env)</span>
                        )}
                      </td>
                      <td data-label="Status">
                        <span>
                          {ev.isCurrent && <span className="evBadge evBadge--live">Active event</span>}
                          <span className={`evBadge ${ev.isActive ? "" : "evBadge--off"}`}>{ev.isActive ? "On" : "Off"}</span>
                        </span>
                      </td>
                      <td data-label="Action">
                        <div className="evActions">
                          <button type="button" className="evBtn evBtn--sm" onClick={() => navigate(`/events/${ev._id}/edit`)}>
                            <FaEdit /> Edit
                          </button>
                          <button type="button" className="evBtn evBtn--sm" onClick={() => handleToggle(ev)}>
                            <FaPowerOff /> {ev.isActive ? "Switch off" : "Switch on"}
                          </button>
                          <button type="button" className="evBtn evBtn--sm evBtn--danger" onClick={() => handleDelete(ev)}>
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
