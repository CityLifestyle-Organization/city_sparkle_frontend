import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { toast } from "react-toastify";
import { api, errorText, fileUrl } from "../api";
import Modal from "../components/Modal";
import PhotoLightbox from "../components/PhotoLightbox";
import "../assets/CSS/ContactBookTags.css";

// ONE page used twice:
//   mode="inquiry" -> Sparkle Inquiry : people waiting for a decision.  Actions: Fit / Unfit
//   mode="contact" -> Contact Book    : people marked Fit.              Actions: Move back / Delete
const CONFIG = {
  inquiry: {
    title: "Sparkle Inquiry",
    subtitle: "New entries from the /sparkle form. Mark each one Fit or Unfit.",
    endpoint: "/inquiries",
    empty: "No pending inquiries.",
    dateLabel: "Submitted",
    dateKey: "createdAt",
  },
  contact: {
    title: "Contact Book",
    subtitle: "Sparkle (marked Fit), Parv, City Lifestyle, Let's Run and Achieve contacts together.",
    endpoint: "/contact-book",
    empty: "No contacts yet. Mark an inquiry as Fit to add it here.",
    dateLabel: "Added",
    dateKey: "decidedAt",
  },
};

const fmt = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

const SOURCE_TABS = [
  { value: "", label: "All", key: "all" },
  { value: "sparkle", label: "Sparkle", key: "sparkle" },
  { value: "cl", label: "Parv", key: "cl" },
  { value: "creator", label: "City Lifestyle", key: "creator" },
  { value: "lr", label: "Let's Run", key: "lr" },
  { value: "cafe", label: "Achieve", key: "cafe" },
];
const TAG_LABEL = { sparkle: "Sparkle", cl: "Parv", creator: "City Lifestyle", lr: "Let's Run", cafe: "Achieve" };

function InstagramCell({ id }) {
  if (!id) return "-";
  return (
    <a className="igLink" href={`https://instagram.com/${encodeURIComponent(id)}`} target="_blank" rel="noopener noreferrer">
      @{id}
    </a>
  );
}

function Avatar({ entry, size = 40, zoom = false }) {
  const src = fileUrl(entry.profileImage);
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const initials = (entry.fullName || "?").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return src && !broken ? (
    <>
      <img
        className={`avatar${zoom ? " avatar--zoom" : ""}`}
        style={{ width: size, height: size }}
        src={src}
        alt={entry.fullName}
        title={zoom ? "Click to view photo" : undefined}
        onError={() => setBroken(true)}
        onClick={zoom ? () => setOpen(true) : undefined}
      />
      {open && <PhotoLightbox src={src} name={entry.fullName} onClose={() => setOpen(false)} />}
    </>
  ) : (
    <span className="avatar avatar--ph" style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials}</span>
  );
}

function Details({ e }) {
  const rows = [
    ["WhatsApp", e.whatsappNumber],
    ["Company", e.companyName],
    ["Designation", e.designation],
    ["Category", e.companyCategory],
    ["Area", e.area],
    ["Address", e.address],
    ["Email", e.email],
    ["Instagram", e.instagramId ? `https://instagram.com/${e.instagramId}` : ""],
    ["Source", (e.tags || []).map((t) => TAG_LABEL[t] || t).join(", ")],
    ["References", (e.references || []).join(", ")],
    ["Submitted", fmt(e.createdAt)],
  ];
  return (
    <div className="details">
      <div className="details__top">
        <Avatar entry={e} size={72} zoom />
        <h4>{e.fullName}</h4>
      </div>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v ? (k === "Instagram" ? <a href={v} target="_blank" rel="noreferrer">{v}</a> : v) : "-"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function EntriesPage({ mode }) {
  const cfg = CONFIG[mode];
  const { stats, refreshStats } = useOutletContext();

  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [source, setSource] = useState("");
  const [summary, setSummary] = useState({ all: 0 });
  const [connected, setConnected] = useState({});
  const [view, setView] = useState(null);
  const [confirm, setConfirm] = useState(null); // { entry, action }
  const [busy, setBusy] = useState(false);

  // reset when switching between Inquiry <-> Contact Book
  useEffect(() => {
    setPage(1);
    setSearchText("");
    setSearch("");
    setSource("");
  }, [mode]);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchText]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get(cfg.endpoint, { params: { page, limit, search, ...(mode === "contact" && source ? { source } : {}) } })
      .then((res) => {
        if (cancelled) return;
        if (res.data.summary) setSummary(res.data.summary);
        if (res.data.connected) setConnected(res.data.connected);
        setRows(res.data.data);
        setPagination(res.data.pagination);
        setError(false);
        // list got shorter (last row of last page handled) -> step back
        if (res.data.data.length === 0 && page > 1) setPage(page - 1);
      })
      .catch(() => !cancelled && setError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [cfg.endpoint, mode, page, limit, search, source, reload]);

  const run = async () => {
    const { entry, action } = confirm;
    setBusy(true);
    try {
      let res;
      if (action === "fit" || action === "unfit") res = await api.patch(`/inquiries/${entry._id}/decision`, { decision: action });
      else if (action === "back") res = await api.patch(`/contact-book/${entry._id}/move-back`);
      else res = await api.delete(`/contact-book/${entry._id}`);
      toast.success(res.data.message);
      setConfirm(null);
      setReload((n) => n + 1);
      refreshStats();
    } catch (err) {
      toast.error(errorText(err));
      setConfirm(null);
      setReload((n) => n + 1);
      refreshStats();
    } finally {
      setBusy(false);
    }
  };

  const CONFIRM_TEXT = {
    fit: (n) => ({ title: "Mark as Fit?", body: `${n} will be moved to the Contact Book.`, btn: "Yes, Fit", cls: "btn--ok" }),
    unfit: (n) => ({
      title: "Mark as Unfit?",
      body: `${n} will be removed from Sparkle Inquiry and will not be shown anywhere in this panel.`,
      btn: "Yes, Unfit",
      cls: "btn--danger",
    }),
    back: (n) => ({ title: "Move back to Inquiry?", body: `${n} will be removed from the Contact Book and shown in Sparkle Inquiry again.`, btn: "Move back", cls: "btn--primary" }),
    delete: (n) => ({ title: "Delete contact?", body: `${n} will be deleted from the Contact Book.`, btn: "Delete", cls: "btn--danger" }),
  };
  const ct = confirm ? CONFIRM_TEXT[confirm.action](confirm.entry.fullName) : null;

  const cards =
    mode === "inquiry"
      ? [
          { label: "Pending", value: stats.pending, color: "#3b82c4" },
          { label: "Fit (Contact Book)", value: stats.fit, color: "#2f9e57" },
          { label: "Unfit", value: stats.unfit, color: "#d64545" },
        ]
      : [{ label: "Contacts", value: summary.all ?? stats.fit, color: "#2f9e57" }];

  return (
    <div className="page">
      <div className="page__head">
        <div>
          <h1>{cfg.title}</h1>
          <p>{cfg.subtitle}</p>
        </div>
      </div>

      <div className="stats">
        {cards.map((c) => (
          <div key={c.label} className="stat" style={{ "--c": c.color }}>
            <span>{c.label}</span>
            <b>{c.value}</b>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="toolbar">
          <input className="search" placeholder="Search name, number, company, area, reference..." value={searchText} onChange={(e) => setSearchText(e.target.value)} />
          <label className="rows">
            Rows
            <select value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}>
              {[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
        </div>

        {mode === "contact" && (
          <div className="srcTabs" role="tablist">
            {SOURCE_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={source === t.value}
                className={`srcTab${source === t.value ? " srcTab--on" : ""}`}
                disabled={t.value && t.value !== "sparkle" && connected[t.value] === false}
                title={t.value && t.value !== "sparkle" && connected[t.value] === false ? "Not connected (add its database address in .env)" : undefined}
                onClick={() => {
                  setSource(t.value);
                  setPage(1);
                }}
              >
                {t.label}
                <b>{summary[t.key] ?? 0}</b>
              </button>
            ))}
          </div>
        )}

        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Instagram Link</th>
                {mode === "contact" && <th>Source</th>}
                <th>WhatsApp</th>
                <th>Company</th>
                <th>Category</th>
                <th>Area</th>
                <th>References</th>
                <th>{cfg.dateLabel}</th>
                <th className="th--act">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 ? (
                <tr><td colSpan={mode === "contact" ? 11 : 10} className="empty">Loading...</td></tr>
              ) : error ? (
                <tr><td colSpan={mode === "contact" ? 11 : 10} className="empty empty--err">Could not load data. <button className="btn btn--link" onClick={() => setReload((n) => n + 1)}>Retry</button></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={mode === "contact" ? 11 : 10} className="empty">{search ? "No results found." : cfg.empty}</td></tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={r._id}>
                    <td>{(pagination.page - 1) * pagination.limit + i + 1}</td>
                    <td>
                      <div className="who">
                        <Avatar entry={r} zoom />
                        <button className="btn btn--link who__name" onClick={() => setView(r)}>{r.fullName}</button>
                      </div>
                    </td>
                    <td><InstagramCell id={r.instagramId} /></td>
                    {mode === "contact" && (
                      <td>
                        <span className="srcTags">
                          {(r.tags || []).map((t) => (
                            <span key={t} className={`srcTag srcTag--${t}`}>{TAG_LABEL[t] || t}</span>
                          ))}
                        </span>
                      </td>
                    )}
                    <td><a href={`https://wa.me/91${r.whatsappNumber}`} target="_blank" rel="noreferrer">{r.whatsappNumber}</a></td>
                    <td>{r.companyName || "-"}{r.designation && <small>{r.designation}</small>}</td>
                    <td>{r.companyCategory || "-"}</td>
                    <td>{r.area || "-"}</td>
                    <td>{(r.references || []).join(", ") || "-"}</td>
                    <td className="nowrap">{fmt(r[cfg.dateKey])}</td>
                    <td className="td--act">
                      <button className="btn btn--sm btn--light" onClick={() => setView(r)}>View</button>
                      {mode === "inquiry" ? (
                        <>
                          <button className="btn btn--sm btn--ok" onClick={() => setConfirm({ entry: r, action: "fit" })}>Fit</button>
                          <button className="btn btn--sm btn--danger" onClick={() => setConfirm({ entry: r, action: "unfit" })}>Unfit</button>
                        </>
                      ) : (r.tags || []).includes("sparkle") ? (
                        <>
                          <button className="btn btn--sm btn--light" onClick={() => setConfirm({ entry: r, action: "back" })}>Move back</button>
                          <button className="btn btn--sm btn--danger" onClick={() => setConfirm({ entry: r, action: "delete" })}>Delete</button>
                        </>
                      ) : (
                        <span className="readOnly">Other app</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span>{pagination.total} total</span>
          <div>
            <button className="btn btn--sm btn--light" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
            <span className="pager__num">Page {pagination.page} of {pagination.totalPages}</span>
            <button className="btn btn--sm btn--light" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </div>

      {view && (
        <Modal
          title="Details"
          onClose={() => setView(null)}
          footer={
            mode === "inquiry" ? (
              <>
                <button className="btn btn--ok" onClick={() => { setConfirm({ entry: view, action: "fit" }); setView(null); }}>Fit</button>
                <button className="btn btn--danger" onClick={() => { setConfirm({ entry: view, action: "unfit" }); setView(null); }}>Unfit</button>
              </>
            ) : null
          }
        >
          <Details e={view} />
        </Modal>
      )}

      {confirm && (
        <Modal
          title={ct.title}
          onClose={() => !busy && setConfirm(null)}
          footer={
            <>
              <button className="btn btn--light" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
              <button className={`btn ${ct.cls}`} disabled={busy} onClick={run}>{busy ? "Please wait..." : ct.btn}</button>
            </>
          }
        >
          <p className="confirmText">{ct.body}</p>
        </Modal>
      )}
    </div>
  );
}
