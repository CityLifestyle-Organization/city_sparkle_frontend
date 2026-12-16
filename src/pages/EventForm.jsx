import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft } from "react-icons/fa";

import DashboardLayout from "../components/DashboardLayout";
import { createEventApi, getEventApi, updateEventApi } from "../services/eventService";
import { getApiErrorMessage } from "../utilits/apiError";
import { showSuccess } from "../utilits/toast";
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

// Sample values for the preview (same look as what the guest will receive).
const sampleMap = (f) => {
  const d = f.startDateTime ? new Date(f.startDateTime) : null;
  const ok = d && !Number.isNaN(d.getTime());
  const venue = [f.venueName, f.address].filter((x) => x && x.trim()).join(", ");
  return {
    name: "Guest Name",
    title: f.title || "the event",
    edition: f.edition,
    editionName: f.edition || f.title,
    date: ok ? d.toLocaleDateString("en-GB").replace(/\//g, "-") : "",
    longDate: ok ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" }) : "",
    time: ok ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true }) : "",
    venue,
    venueName: f.venueName,
    address: f.address,
    mapLink: f.mapLink || f.address,
    dressCode: f.dressCode,
  };
};

export default function EventForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [tab, setTab] = useState(1);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const varsRef = useRef(null);

  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getEventApi(id)
      .then((res) => {
        if (!alive) return;
        const ev = res.data;
        setForm({
          ...EMPTY_FORM,
          ...Object.fromEntries(Object.keys(EMPTY_FORM).map((k) => [k, ev[k] ?? EMPTY_FORM[k]])),
          startDateTime: toLocalInput(ev.startDateTime),
          endDateTime: toLocalInput(ev.endDateTime),
        });
      })
      .catch((err) => alive && setError(getApiErrorMessage(err, "Failed to load the event")))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id, isEdit]);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const insertVar = (key) => {
    setForm((f) => {
      const current = String(f.waInviteCardVars || "").trim().replace(/,\s*$/, "");
      return { ...f, waInviteCardVars: current ? `${current}, ${key}` : key };
    });
    varsRef.current?.focus();
  };

  const validate = () => {
    if (!form.title.trim()) return setTab(1), "Event title is required.";
    if (!form.startDateTime) return setTab(1), "Start date & time is required.";
    if (form.endDateTime && new Date(form.endDateTime) < new Date(form.startDateTime)) {
      return setTab(1), "End date & time cannot be before the start.";
    }
    const { invalid } = parseWaVars(form.waInviteCardVars);
    if (invalid.length) return setTab(2), `Not a valid variable: ${invalid.join(", ")}`;
    return "";
  };

  const handleSave = async () => {
    const problem = validate();
    setError(problem);
    if (problem) return;

    const body = { ...form, startDateTime: toIso(form.startDateTime), endDateTime: toIso(form.endDateTime) };
    setSaving(true);
    try {
      const res = isEdit ? await updateEventApi(id, body) : await createEventApi(body);
      showSuccess(res.message || "Saved.");
      navigate("/events");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to save the event"));
    } finally {
      setSaving(false);
    }
  };

  const { keys: varKeys, invalid: varInvalid } = parseWaVars(form.waInviteCardVars);
  const shownKeys = varKeys.length ? varKeys : ["name"];
  const sample = sampleMap(form);
  const title = isEdit ? "Edit Event" : "Create Event";

  return (
    <DashboardLayout title="Events">
      <div className="evPage">
        <div className="evCard evForm">
          <div className="evForm__head">
            <h1 className="appPageTitle">{title}</h1>
            <div className="evCrumb">
              <Link to="/dashboard">Dashboard</Link>
              <span>-</span>
              <Link to="/events">Events</Link>
              <span>-</span>
              <span className="evCrumb__cur">{title}</span>
            </div>
            <Link to="/events" className="evForm__back">
              <FaArrowLeft /> Back to Events
            </Link>
          </div>

          <div className="evTabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 1} className={`evTab ${tab === 1 ? "evTab--on" : ""}`} onClick={() => setTab(1)}>
              <span className="evTab__n">1</span> Event details
            </button>
            <button type="button" role="tab" aria-selected={tab === 2} className={`evTab ${tab === 2 ? "evTab--on" : ""}`} onClick={() => setTab(2)}>
              <span className="evTab__n">2</span> Invitation card message
            </button>
          </div>

          {error && <p className="evError" style={{ marginTop: 18 }}>{error}</p>}

          {loading ? (
            <div className="evForm__body">Loading...</div>
          ) : (
            <div className="evForm__body">
              {/* ---------- TAB 1 ---------- */}
              {tab === 1 && (
                <div className="evGrid">
                  <div className="evCol">
                    <div className="evField">
                      <label className="evLabel" htmlFor="ev-title">Event title <i>*</i></label>
                      <input id="ev-title" className="evInput" value={form.title} onChange={setField("title")} placeholder="Sparkle Night" />
                    </div>
                    <div className="evField">
                      <label className="evLabel" htmlFor="ev-edition">Edition (optional)</label>
                      <input id="ev-edition" className="evInput" value={form.edition} onChange={setField("edition")} placeholder="Sparkle 2" />
                    </div>
                    <div className="evRow">
                      <div className="evField">
                        <label className="evLabel" htmlFor="ev-start">Start date &amp; time <i>*</i></label>
                        <input id="ev-start" type="datetime-local" className="evInput" value={form.startDateTime} onChange={setField("startDateTime")} />
                      </div>
                      <div className="evField">
                        <label className="evLabel" htmlFor="ev-end">End date &amp; time</label>
                        <input id="ev-end" type="datetime-local" className="evInput" value={form.endDateTime} onChange={setField("endDateTime")} />
                      </div>
                    </div>
                    <div className="evField">
                      <label className="evLabel" htmlFor="ev-desc">Description (optional)</label>
                      <textarea id="ev-desc" className="evInput" value={form.description} onChange={setField("description")} />
                    </div>
                  </div>

                  <div className="evCol">
                    <div className="evRow">
                      <div className="evField">
                        <label className="evLabel" htmlFor="ev-venue">Venue name</label>
                        <input id="ev-venue" className="evInput" value={form.venueName} onChange={setField("venueName")} />
                      </div>
                      <div className="evField">
                        <label className="evLabel" htmlFor="ev-dress">Dress code</label>
                        <input id="ev-dress" className="evInput" value={form.dressCode} onChange={setField("dressCode")} />
                      </div>
                    </div>
                    <div className="evField">
                      <label className="evLabel" htmlFor="ev-address">Address</label>
                      <textarea id="ev-address" className="evInput" value={form.address} onChange={setField("address")} />
                    </div>
                    <div className="evField">
                      <label className="evLabel" htmlFor="ev-map">Google Maps link</label>
                      <input id="ev-map" className="evInput" value={form.mapLink} onChange={setField("mapLink")} placeholder="https://maps.app.goo.gl/..." />
                    </div>
                    <label className="evSwitch">
                      <input type="checkbox" checked={Boolean(form.isActive)} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
                      <span>
                        <b>Event is ON</b>
                        <small>Only an ON event can become the Active event.</small>
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* ---------- TAB 2 ---------- */}
              {tab === 2 && (
                <div className="evGrid evGrid--wide">
                  <div className="evCol">
                    <h3 className="evSub">WhatsApp message with the card</h3>
                    <p className="evHint">
                      The card <b>image</b> is uploaded in Invitation Cards &rarr; &ldquo;Upload Card Design&rdquo;. Here is only the{" "}
                      <b>message</b> that goes with it. Leave blank to keep the default template of the server (.env).
                    </p>

                    <div className="evRow">
                      <div className="evField">
                        <label className="evLabel" htmlFor="ev-tpl">Template name</label>
                        <input id="ev-tpl" data-no-autocap="true" autoCapitalize="none" spellCheck={false} className="evInput" value={form.waInviteCardTemplate} onChange={setField("waInviteCardTemplate")} placeholder="approved template with IMAGE header" />
                      </div>
                      <div className="evField">
                        <label className="evLabel" htmlFor="ev-lang">Language</label>
                        <input id="ev-lang" data-no-autocap="true" autoCapitalize="none" spellCheck={false} className="evInput" value={form.waInviteCardLanguage} onChange={setField("waInviteCardLanguage")} placeholder="en" />
                      </div>
                    </div>

                    <div className="evField">
                      <span className="evLabel">Click a word to add it as the next variable</span>
                      <div className="evChips">
                        {WA_VAR_KEYS.map(([key, label]) => (
                          <button key={key} type="button" className="evChip" title={label} onClick={() => insertVar(key)}>
                            {key}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="evField">
                      <label className="evLabel" htmlFor="ev-vars">Template variables</label>
                      <textarea
                        id="ev-vars"
                        ref={varsRef}
                        className="evInput"
                        rows={3}
                        spellCheck={false}
                        value={form.waInviteCardVars}
                        onChange={setField("waInviteCardVars")}
                        placeholder="name, title, date, time, venueName, mapLink"
                      />
                      <p className="evHint">
                        First word = {"{{1}}"}, second = {"{{2}}"} and so on. Blank = only {"{{1}}"} = guest name.
                      </p>
                      {varInvalid.length > 0 && <span className="evWarn">Not a valid variable: {varInvalid.join(", ")}</span>}
                    </div>
                  </div>

                  <div className="evCol">
                    <div className="evPhone">
                      <p className="evPhone__title">{varKeys.length ? "This is what will be sent" : "Default (nothing typed)"}</p>
                      <div className="evBubble">
                        <div className="evBubble__img">
                          <div>
                            Your card design
                            <b>Guest Name</b>
                          </div>
                        </div>
                        <ol className="evBubble__list">
                          {shownKeys.map((key, idx) => (
                            <li key={`${key}-${idx}`}>
                              <code>{`{{${idx + 1}}}`}</code>
                              <span>
                                <b>{key}</b> <em>{WA_VAR_LABELS[key]}</em>
                                <br />
                                {String(sample[key] || "").trim() || <em>(empty &rarr; sent as &ldquo;-&rdquo;)</em>}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="evFoot">
            <button type="button" className="evBtn" onClick={() => navigate("/events")} disabled={saving}>
              Cancel
            </button>
            {tab === 1 && (
              <button type="button" className="evBtn" onClick={() => setTab(2)}>
                Next: Invitation card message
              </button>
            )}
            <button type="button" className="evBtn evBtn--primary" onClick={handleSave} disabled={saving || loading}>
              {saving ? "Saving..." : isEdit ? "Update Event" : "Create Event"}
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}