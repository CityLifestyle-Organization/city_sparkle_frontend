import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FaPlus, FaEdit, FaTrash } from "react-icons/fa";

import DashboardLayout from "../components/DashboardLayout";
import Modal from "../components/Modal";
import {
  listEventsApi,
  createEventApi,
  updateEventApi,
  changeEventStatusApi,
  deleteEventApi,
} from "../services/eventService";
import { getApiErrorMessage } from "../utilits/apiError";
import { showSuccess, showError } from "../utilits/toast";
import { confirmDialog } from "../utilits/appSwal";
import "../assets/CSS/Events.css";

// Values a WhatsApp template variable can be (same keys as the backend, utils/waTemplateVars.js).
const WA_VAR_KEYS = [
  ["name", "Guest name"],
  ["title", "Event title"],
  ["edition", "Edition"],
  ["editionName", "Edition, else title"],
  ["date", "13-12-2026"],
  ["longDate", "13 December 2026"],
  ["time", "Start time"],
  ["venue", "Venue + address"],
  ["venueName", "Venue name"],
  ["address", "Address"],
  ["mapLink", "Google Maps link"],
  ["dressCode", "Dress code"],
];
const WA_VAR_LOOKUP = new Map(WA_VAR_KEYS.map(([k]) => [k.toLowerCase(), k]));
const WA_VAR_LABELS = Object.fromEntries(WA_VAR_KEYS);

const parseWaVars = (value) => {
  const keys = [];
  const invalid = [];
  String(value || "")
    .split(/[,\n]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .forEach((raw) => {
      const key = WA_VAR_LOOKUP.get(raw.toLowerCase());
      if (key) keys.push(key);
      else invalid.push(raw);
    });
  return { keys, invalid };
};

const EMPTY_FORM = {
  title: "",
  edition: "",
  description: "",
  startDateTime: "",
  endDateTime: "",
  venueName: "",
  address: "",
  mapLink: "",
  dressCode: "",
  waInviteCardTemplate: "",
  waInviteCardLanguage: "",
  waInviteCardVars: "",
  isActive: true,
};

// ISO (UTC) -> value of <input type="datetime-local"> in the admin's own time zone.
const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toIso = (local) => (local ? new Date(local).toISOString() : "");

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
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const varsRef = useRef(null);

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

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (event) => {
    setEditingId(event._id);
    setForm({
      ...EMPTY_FORM,
      ...Object.fromEntries(Object.keys(EMPTY_FORM).map((k) => [k, event[k] ?? EMPTY_FORM[k]])),
      startDateTime: toLocalInput(event.startDateTime),
      endDateTime: toLocalInput(event.endDateTime),
    });
    setFormError("");
    setModalOpen(true);
  };

  const closeModal = useCallback(() => {
    if (!saving) setModalOpen(false);
  }, [saving]);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // Click a chip -> append that word to the variables box.
  const insertVar = (key) => {
    setForm((f) => {
      const current = String(f.waInviteCardVars || "").trim().replace(/,\s*$/, "");
      return { ...f, waInviteCardVars: current ? `${current}, ${key}` : key };
    });
    varsRef.current?.focus();
  };

  const handleSave = async () => {
    setFormError("");
    if (!form.title.trim()) return setFormError("Event title is required.");
    if (!form.startDateTime) return setFormError("Start date & time is required.");
    if (form.endDateTime && new Date(form.endDateTime) < new Date(form.startDateTime)) {
      return setFormError("End date & time cannot be before the start.");
    }
    const { invalid } = parseWaVars(form.waInviteCardVars);
    if (invalid.length) return setFormError(`Not a valid variable: ${invalid.join(", ")}`);

    const body = {
      ...form,
      startDateTime: toIso(form.startDateTime),
      endDateTime: toIso(form.endDateTime),
    };

    setSaving(true);
    try {
      const res = editingId ? await updateEventApi(editingId, body) : await createEventApi(body);
      showSuccess(res.message || "Saved.");
      setModalOpen(false);
      load();
    } catch (err) {
      setFormError(getApiErrorMessage(err, "Failed to save the event"));
    } finally {
      setSaving(false);
    }
  };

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

  const { keys: varKeys, invalid: varInvalid } = parseWaVars(form.waInviteCardVars);
  const shownKeys = varKeys.length ? varKeys : ["name"];

  return (
    <DashboardLayout title="Events">
      <div className="eventsPage__top">
        <div>
          <h1 className="appPageTitle">Events</h1>
          <div className="breadcrumb">
            <Link to="/dashboard">
              <span style={{ color: "#9a9ca8" }}>Dashboard</span>
            </Link>
            <span>-</span>
            <span className="active">Events</span>
          </div>
        </div>
        <button type="button" className="eventsPage__primary" onClick={openCreate}>
          <FaPlus /> Create Event
        </button>
      </div>

      <div className="appCard eventsPage__card">
        <p className="eventsPage__note">
          The <b>Active</b> event is the running / upcoming one that starts first (else the latest finished one).
          Invitation Cards use <b>its</b> WhatsApp template &ndash; so for a new event just create it here with the new
          approved template name. No code or .env change.
        </p>

        <div className="eventsPage__tableWrap">
          <table className="eventsPage__table">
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
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading...</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6}>{error}</td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={6}>No events yet. Click &ldquo;Create Event&rdquo;.</td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev._id}>
                    <td>
                      <strong>{ev.title}</strong>
                      {ev.edition && <div className="eventsPage__muted">{ev.edition}</div>}
                    </td>
                    <td>{formatWhen(ev.startDateTime)}</td>
                    <td>{ev.venueName || "-"}</td>
                    <td>
                      {ev.waInviteCardTemplate ? (
                        <code>{ev.waInviteCardTemplate}</code>
                      ) : (
                        <span className="eventsPage__muted">Default (.env)</span>
                      )}
                    </td>
                    <td>
                      {ev.isCurrent && <span className="eventsPage__badge eventsPage__badge--live">Active event</span>}
                      <span className={`eventsPage__badge ${ev.isActive ? "" : "eventsPage__badge--off"}`}>
                        {ev.isActive ? "On" : "Off"}
                      </span>
                    </td>
                    <td className="eventsPage__actions">
                      <button type="button" title="Edit" onClick={() => openEdit(ev)}>
                        <FaEdit />
                      </button>
                      <button type="button" onClick={() => handleToggle(ev)}>
                        {ev.isActive ? "Switch off" : "Switch on"}
                      </button>
                      <button type="button" title="Delete" className="eventsPage__danger" onClick={() => handleDelete(ev)}>
                        <FaTrash />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <Modal
          wide
          title={editingId ? "Edit Event" : "Create Event"}
          onClose={closeModal}
          footer={
            <div className="eventsForm__foot">
              <button type="button" className="eventsForm__btn" onClick={closeModal} disabled={saving}>
                Cancel
              </button>
              <button type="button" className="eventsForm__btn eventsForm__btn--primary" onClick={handleSave} disabled={saving}>
                {saving ? "Saving..." : editingId ? "Update Event" : "Create Event"}
              </button>
            </div>
          }
        >
          <div className="eventsForm">
            {formError && <div className="eventsForm__error">{formError}</div>}

            <h4 className="eventsForm__section">Event details</h4>
            <div className="eventsForm__grid">
              <label>
                Event title *
                <input value={form.title} onChange={setField("title")} placeholder="Sparkle Night" />
              </label>
              <label>
                Edition (optional)
                <input value={form.edition} onChange={setField("edition")} placeholder="Sparkle 2" />
              </label>
              <label>
                Start date &amp; time *
                <input type="datetime-local" value={form.startDateTime} onChange={setField("startDateTime")} />
              </label>
              <label>
                End date &amp; time (optional)
                <input type="datetime-local" value={form.endDateTime} onChange={setField("endDateTime")} />
              </label>
              <label>
                Venue name
                <input value={form.venueName} onChange={setField("venueName")} />
              </label>
              <label>
                Dress code
                <input value={form.dressCode} onChange={setField("dressCode")} />
              </label>
              <label className="eventsForm__full">
                Address
                <input value={form.address} onChange={setField("address")} />
              </label>
              <label className="eventsForm__full">
                Google Maps link
                <input value={form.mapLink} onChange={setField("mapLink")} placeholder="https://maps.app.goo.gl/..." />
              </label>
            </div>

            <h4 className="eventsForm__section">Invitation card message (WhatsApp)</h4>
            <p className="eventsForm__hint">
              The card <b>image</b> is uploaded in Invitation Cards &rarr; &ldquo;Upload Card Design&rdquo;. Here is only the{" "}
              <b>message</b> that goes with it. Leave blank to keep the default template of the server (.env).
            </p>
            <div className="eventsForm__grid">
              <label>
                Template name
                <input
                  value={form.waInviteCardTemplate}
                  onChange={setField("waInviteCardTemplate")}
                  placeholder="approved template with IMAGE header"
                />
              </label>
              <label>
                Language
                <input value={form.waInviteCardLanguage} onChange={setField("waInviteCardLanguage")} placeholder="en" />
              </label>
            </div>

            <div className="eventsForm__chips">
              <span>Click a word to add it to the variables:</span>
              {WA_VAR_KEYS.map(([key, label]) => (
                <button key={key} type="button" title={label} onClick={() => insertVar(key)}>
                  {key}
                </button>
              ))}
            </div>

            <label className="eventsForm__full">
              Template variables
              <textarea
                ref={varsRef}
                rows={2}
                spellCheck={false}
                value={form.waInviteCardVars}
                onChange={setField("waInviteCardVars")}
                placeholder="name, title, date, time, venueName, mapLink"
              />
            </label>
            <small className="eventsForm__hint">
              First word = {"{{1}}"}, second = {"{{2}}"} and so on. Blank = only {"{{1}}"} = guest name.
            </small>

            <div className="eventsForm__preview">
              <span>{varKeys.length ? "This is what will be sent:" : "Default (nothing typed):"}</span>
              <ol>
                {shownKeys.map((key, idx) => (
                  <li key={`${key}-${idx}`}>
                    <code>{`{{${idx + 1}}}`}</code> <b>{key}</b> &ndash; {WA_VAR_LABELS[key]}
                  </li>
                ))}
              </ol>
              {varInvalid.length > 0 && <span className="eventsForm__warn">Not a valid variable: {varInvalid.join(", ")}</span>}
            </div>

            <label className="eventsForm__check">
              <input
                type="checkbox"
                checked={Boolean(form.isActive)}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              />
              Event is ON (can become the Active event)
            </label>
          </div>
        </Modal>
      )}
    </DashboardLayout>
  );
}
