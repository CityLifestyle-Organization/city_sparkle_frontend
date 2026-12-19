import { Link } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FaSearch, FaSort, FaSortUp, FaSortDown, FaEye, FaCheck, FaTimes, FaUndo, FaTrash, FaFileExcel } from "react-icons/fa";

import CommonListLayout from "../components/CommonListLayout";
import CommonPageHeader from "../components/CommonPageHeader";
import CommonSearch from "../components/CommonSearch";
import CommonSelect from "../components/CommonSelect";
import MultiSelectFilter from "../components/MultiSelectFilter";
import CommonTable from "../components/CommonTable";
import CommonPagination from "../components/CommonPagination";
import { ContactAvatar } from "../components/ContactAvatar";

import api from "../api/axios";
import { confirmDialog } from "../utilits/appSwal";
import { getErrorText } from "../utilits/apiError";
import { showError, showSuccess } from "../utilits/toast";
import { formatDateTime } from "../utilits/dateFormat";
import { saveBlob } from "../utilits/download";
import { ALL_ROWS_OPTION } from "../utilits/rowsPerPage";

// Same look as the other list pages (Company Category styles) + Sparkle extras.
import "../assets/CSS/CompanyCategory.css";
import "../assets/CSS/SparkleInquiry.css";
import "../assets/CSS/ContactBookTags.css";
import "../assets/CSS/SparkleTheme.css"; // Sparkle logo colours + responsive layout
import "../assets/CSS/SparkleFormSwitch.css";
import "../assets/CSS/SourceTagColors.css";

const ROWS_PER_PAGE_OPTIONS = [5, 10, 20, 50, 100].map((n) => ({ value: n, label: String(n) }));
ROWS_PER_PAGE_OPTIONS.push(ALL_ROWS_OPTION);

// ONE page used twice:
//   mode="inquiry" -> Sparkle Inquiry : entries from the /sparkle form waiting for a decision (Fit / Unfit)
//   mode="contact" -> Contact Book    : everyone marked Fit (Move back / Delete)
const CONFIG = {
  inquiry: {
    title: "Sparkle Inquiry",
    endpoint: "/inquiries",
    dateLabel: "Submitted",
    dateKey: "createdAt",
    searchHint: "Search name, number, company...",
    empty: "No pending inquiries. Entries submitted from the /sparkle form appear here.",
  },
  contact: {
    title: "Contact Book",
    endpoint: "/contact-book",
    dateLabel: "Added",
    dateKey: "decidedAt",
    searchHint: "Search name, number, company...",
    empty: "No contacts yet. Mark an inquiry as Fit to add it here.",
  },
};

// Contact Book = Sparkle (marked Fit) + Parv + City Lifestyle + Let's Run + Achieve.
const SOURCE_TABS = [
  { value: "", label: "All", key: "all" },
  { value: "cl", label: "Parv", key: "cl" },
  { value: "cafe", label: "Achieve", key: "cafe" },
  { value: "lr", label: "Let's Run", key: "lr" },
  { value: "creator", label: "City Lifestyle", key: "creator" },
  { value: "sparkle", label: "Sparkle", key: "sparkle" },
];
const TAG_LABEL = { sparkle: "Sparkle", cl: "Parv", creator: "City Lifestyle", lr: "Let's Run", cafe: "Achieve" };

const SORTABLE_COLUMNS = ["fullName", "whatsappNumber", "area", "createdAt", "decidedAt"];

const CONFIRM = {
  fit: (n) => ({ title: "Mark as Fit?", text: `${n} will be moved to the Contact Book.`, confirmText: "Yes, Fit", tone: "info" }),
  unfit: (n) => ({
    title: "Mark as Unfit?",
    text: `${n} will be moved to the Unfit list.`,
    confirmText: "Yes, Unfit",
    tone: "danger",
  }),
  bulkFit: (n) => ({ title: `Mark ${n} as Fit?`, text: `${n} selected inquiries will be moved to the Contact Book.`, confirmText: "Yes, Fit all", tone: "info" }),
  bulkUnfit: (n) => ({
    title: `Mark ${n} as Unfit?`,
    text: `${n} selected inquiries will be moved to the Unfit list.`,
    confirmText: "Yes, Unfit all",
    tone: "danger",
  }),
  back: (n) => ({ title: "Move back to Inquiry?", text: `${n} will be removed from the Contact Book and shown in Sparkle Inquiry again.`, confirmText: "Move back", tone: "warning" }),
  delete: (n) => ({ title: "Delete contact?", text: `${n} will be deleted from the Contact Book.`, confirmText: "Delete", tone: "danger" }),
};

function Details({ entry, onClose }) {
  const rows = [
    ["WhatsApp", entry.whatsappNumber],
    ["Company", entry.companyName],
    ["Designation", entry.designation],
    ["Category", entry.companyCategory],
    ["Area", entry.area],
    ["Address", entry.address],
    ["Email", entry.email],
    ["Instagram", entry.instagramId ? `https://instagram.com/${entry.instagramId}` : ""],
    ...(entry.tags && entry.tags.length ? [["Source", entry.tags.map((t) => TAG_LABEL[t] || t).join(", ")]] : []),
    ["References", (entry.references || []).join(", ")],
    ["Submitted", formatDateTime(entry.createdAt)],
  ];
  return (
    <div className="sparkleInq__modalOverlay" onClick={onClose}>
      <div className="sparkleInq__modal" onClick={(e) => e.stopPropagation()}>
        <div className="sparkleInq__modalHead">
          <h3>Details</h3>
          <button type="button" className="sparkleInq__modalClose" onClick={onClose} aria-label="Close">
            <FaTimes />
          </button>
        </div>
        <div className="sparkleInq__modalPerson">
          <ContactAvatar src={entry.profileImage} name={entry.fullName} size={72} zoom />
          <h4>{entry.fullName}</h4>
        </div>
        <dl className="sparkleInq__modalGrid">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                {v ? (
                  k === "Instagram" ? (
                    <a href={v} target="_blank" rel="noreferrer">{v}</a>
                  ) : (
                    v
                  )
                ) : (
                  "-"
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export default function SparkleEntries({ mode = "inquiry" }) {
  const cfg = CONFIG[mode];

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({ pending: 0, fit: 0, unfit: 0 });
  const [source, setSource] = useState(""); // Contact Book tab: "" = all apps
  const [tab, setTab] = useState("pending"); // Inquiry tab: "pending" | "unfit"
  const [summary, setSummary] = useState({ all: null });
  const [connected, setConnected] = useState({});
  // Several categories / references can be ticked at once (empty = all).
  const [categoryFilter, setCategoryFilter] = useState([]);
  const [referenceFilter, setReferenceFilter] = useState([]);
  const [filterOpts, setFilterOpts] = useState({ categories: [], references: [] });
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [search, setSearch] = useState("");
  // Contact Book = Full Name A -> Z by default; Sparkle Inquiry = newest first. Click a heading to change.
  const [sortBy, setSortBy] = useState(mode === "contact" ? "fullName" : cfg.dateKey);
  const [sortOrder, setSortOrder] = useState(mode === "contact" ? "asc" : "desc");
  const [refreshKey, setRefreshKey] = useState(0);
  const [view, setView] = useState(null);
  const [selected, setSelected] = useState([]); // ids ticked in the table (current page)
  const [exporting, setExporting] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  // Public /sparkle form: open / closed (Inquiry page only).
  const [formOpen, setFormOpen] = useState(null); // null = still loading
  const [formBusy, setFormBusy] = useState(false);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  // A new page / search / sort / refresh / other list = start with nothing ticked.
  useEffect(() => {
    setSelected([]);
  }, [mode, currentPage, rowsPerPage, search, sortBy, sortOrder, source, tab, categoryFilter, referenceFilter, refreshKey]);

  const allOnPageSelected = rows.length > 0 && rows.every((r) => selected.includes(r._id));
  const toggleOne = useCallback((id) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])), []);
  const toggleAll = useCallback(() => setSelected(allOnPageSelected ? [] : rows.map((r) => r._id)), [allOnPageSelected, rows]);

  // Fit / Unfit for every ticked inquiry in ONE request.
  const runBulk = useCallback(
    async (decision) => {
      if (!selected.length || bulkBusy) return;
      const ok = await confirmDialog(CONFIRM[decision === "fit" ? "bulkFit" : "bulkUnfit"](selected.length));
      if (!ok) return;
      setBulkBusy(true);
      try {
        const res = await api.patch("/inquiries/bulk-decision", { ids: selected, decision });
        showSuccess(res.data?.message || "Done.");
      } catch (err) {
        showError(getErrorText(err, "Action failed."));
      } finally {
        setBulkBusy(false);
      }
      if (selected.length >= rows.length && currentPage > 1) setCurrentPage((p) => p - 1);
      else refresh();
    },
    [selected, bulkBusy, rows.length, currentPage, refresh]
  );

  // CSV report: the ticked rows if any are ticked, otherwise everything matching the search.
  const handleExport = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const params = { search, sortBy, sortOrder };
      if (mode === "inquiry") params.status = tab;
      if (mode === "contact" && source) params.source = source;
      if (categoryFilter.length) params.category = categoryFilter.join("||");
      if (referenceFilter.length) params.reference = referenceFilter.join("||");
      if (selected.length) params.ids = selected.join(",");
      const res = await api.get(`${cfg.endpoint}/export`, { params, responseType: "blob", timeout: 120000 });
      const stamp = new Date().toISOString().slice(0, 10);
      saveBlob(new Blob([res.data], { type: "text/csv;charset=utf-8" }), `${mode === "inquiry" ? "sparkle-inquiry" : "sparkle-contact-book"}-${stamp}.csv`);
      showSuccess("Report exported.");
    } catch (err) {
      showError("Failed to export the report.");
    } finally {
      setExporting(false);
    }
  }, [exporting, search, sortBy, sortOrder, selected, cfg.endpoint, mode, tab, source, categoryFilter, referenceFilter]);

  useEffect(() => {
    if (mode !== "inquiry") return undefined;
    let cancelled = false;
    api
      .get("/sparkle-form", { silent: true })
      .then((res) => !cancelled && setFormOpen(res.data?.data?.formOpen !== false))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const toggleForm = useCallback(async () => {
    if (formBusy || formOpen === null) return;
    const next = !formOpen;
    const ok = await confirmDialog({
      title: next ? "Open the form?" : "Close the form?",
      text: next
        ? "People will be able to submit the City Sparkle form again."
        : "People who open the form will see a closed message and cannot submit.",
      confirmText: next ? "Yes, open" : "Yes, close",
      tone: next ? "info" : "danger",
    });
    if (!ok) return;
    setFormBusy(true);
    try {
      const res = await api.put("/sparkle-form", { formOpen: next });
      setFormOpen(res.data?.data?.formOpen !== false);
      showSuccess(res.data?.message || "Saved.");
    } catch (err) {
      showError(getErrorText(err, "Could not change the form."));
    } finally {
      setFormBusy(false);
    }
  }, [formBusy, formOpen]);

  // Switching Inquiry <-> Contact Book starts a fresh list.
  useEffect(() => {
    setCurrentPage(1);
    setSearchTerm("");
    setSearch("");
    setSortBy(cfg.dateKey);
    setSortOrder("desc");
    setSource("");
    setTab("pending");
    setCategoryFilter("");
    setReferenceFilter("");
    setSummary({ all: null });
    setRows([]);
    setLoading(true);
  }, [mode, cfg.dateKey]);

  // Debounce the search box.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchTerm.trim());
      setCurrentPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    api
      .get(cfg.endpoint, { params: { page: currentPage, limit: rowsPerPage, search, sortBy, sortOrder, ...(mode === "inquiry" ? { status: tab } : {}), ...(mode === "contact" && source ? { source } : {}), ...(categoryFilter.length ? { category: categoryFilter.join("||") } : {}), ...(referenceFilter.length ? { reference: referenceFilter.join("||") } : {}) } })
      .then((res) => {
        if (cancelled) return;
        const body = res.data || {};
        setRows(body.data || []);
        setTotal(body.pagination?.total || 0);
        setTotalPages(body.pagination?.totalPages || 1);
        if (body.summary) setSummary(body.summary);
        if (body.connected) setConnected(body.connected);
        setListError(false);
      })
      .catch(() => {
        if (!cancelled) setListError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    api
      .get("/stats", { silent: true })
      .then((res) => !cancelled && setStats(res.data?.data || { pending: 0, fit: 0, unfit: 0 }))
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [cfg.endpoint, mode, currentPage, rowsPerPage, search, sortBy, sortOrder, source, tab, categoryFilter, referenceFilter, refreshKey]);

  // Options of the Category / Reference dropdowns (Contact Book only).
  useEffect(() => {
    let cancelled = false;
    api
      .get(mode === "contact" ? "/contact-book/filters" : "/inquiries/filters", {
        silent: true,
        ...(mode === "inquiry" ? { params: { status: tab } } : {}),
      })
      .then((res) => !cancelled && setFilterOpts(res.data?.data || { categories: [], references: [] }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mode, tab, refreshKey]);

  const handleSort = useCallback((field) => {
    setSortBy((prevField) => {
      if (prevField === field) {
        setSortOrder((prevOrder) => (prevOrder === "asc" ? "desc" : "asc"));
        return prevField;
      }
      setSortOrder("asc");
      return field;
    });
    setCurrentPage(1);
  }, []);

  const runAction = useCallback(
    async (row, action) => {
      const ok = await confirmDialog(CONFIRM[action](row.fullName));
      if (!ok) return;
      try {
        let res;
        if (action === "fit" || action === "unfit") res = await api.patch(`/inquiries/${row._id}/decision`, { decision: action });
        else if (action === "back") res = await api.patch(`/contact-book/${row._id}/move-back`);
        else res = await api.delete(`/contact-book/${row._id}`);
        showSuccess(res.data?.message || "Done.");
      } catch (err) {
        showError(getErrorText(err, "Action failed."));
      }
      setView(null);
      if (rows.length === 1 && currentPage > 1) setCurrentPage((p) => p - 1);
      else refresh();
    },
    [rows.length, currentPage, refresh]
  );

  const renderSortableHeader = useCallback(
    (label, field) => (
      <span
        className="companyCategoryPage__sortHeader"
        role="button"
        tabIndex={0}
        aria-label={`Sort by ${label}`}
        onClick={() => handleSort(field)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleSort(field);
          }
        }}
      >
        <span className={`companyCategoryPage__sortIcon ${sortBy === field ? "companyCategoryPage__sortIconActive" : ""}`}>
          {sortBy === field ? sortOrder === "asc" ? <FaSortUp /> : <FaSortDown /> : <FaSort />}
        </span>
        {label}
      </span>
    ),
    [sortBy, sortOrder, handleSort]
  );

  const columns = useMemo(() => {
    const col = (key, label, extra = {}) => {
      const isSortable = SORTABLE_COLUMNS.includes(key);
      return { key, label: isSortable ? renderSortableHeader(label, key) : label, ...(isSortable ? { sortable: false } : {}), ...extra };
    };

    const selectCol = {
      key: "select",
      sortable: false,
      hideSortIcon: true,
      cellClassName: "spk-c-select",
      label: (
        <input
          type="checkbox"
          className="sparkleInq__check"
          checked={allOnPageSelected}
          onChange={toggleAll}
          disabled={rows.length === 0}
          aria-label="Select all on this page"
        />
      ),
      render: (row) => (
        <input
          type="checkbox"
          className="sparkleInq__check"
          checked={selected.includes(row._id)}
          onChange={() => toggleOne(row._id)}
          aria-label={`Select ${row.fullName}`}
        />
      ),
    };

    return [
      selectCol,
      {
        // Serial number 1, 2, 3 ... continues on the next pages (page 2 of 10 rows starts at 11).
        key: "serial",
        label: "No.",
        sortable: false,
        hideSortIcon: true,
        render: (row, rowIndex) => (currentPage - 1) * rowsPerPage + rowIndex + 1,
      },
      col("fullName", "Name", {
        cellClassName: "spk-c-name",
        render: (row) => (
          <span className="sparkleInq__person">
            <ContactAvatar src={row.profileImage} name={row.fullName} size={38} zoom />
            <span>
              {row.fullName}
            </span>
          </span>
        ),
      }),
      col("instagramId", "Instagram Link", {
        sortable: false,
        cellClassName: "spk-c-insta",
        render: (row) =>
          row.instagramId ? (
            <a className="spk-insta" href={`https://instagram.com/${encodeURIComponent(row.instagramId)}`} target="_blank" rel="noreferrer">
              @{row.instagramId}
            </a>
          ) : (
            <span className="sparkleInq__muted">-</span>
          ),
      }),
      ...(mode === "contact"
        ? [
            {
              key: "tags",
              label: "Source",
              sortable: false,
              cellClassName: "spk-c-source",
              render: (row) => (
                <span className="srcTags">
                  {(row.tags || []).map((t) => (
                    <span key={t} className={`srcTag srcTag--${t}`}>
                      {TAG_LABEL[t] || t}
                    </span>
                  ))}
                </span>
              ),
            },
          ]
        : []),
      col("whatsappNumber", "WhatsApp", {
        cellClassName: "spk-c-wa",
        render: (row) => (
          <a href={`https://wa.me/91${row.whatsappNumber}`} target="_blank" rel="noreferrer">
            {row.whatsappNumber}
          </a>
        ),
      }),
      col("companyName", "Company", {
        sortable: false,
        cellClassName: "spk-c-company",
        render: (row) =>
          row.companyName || row.designation ? (
            <span>
              {row.companyName || "-"}
              {row.designation && <span className="sparkleInq__sub">{row.designation}</span>}
            </span>
          ) : (
            <span className="sparkleInq__muted">-</span>
          ),
      }),
      col("companyCategory", "Category", { sortable: false, cellClassName: "spk-c-cat", render: (row) => row.companyCategory || "-" }),
      col("area", "Area", { cellClassName: "spk-c-area", render: (row) => row.area || "-" }),
      col("references", "Reference", {
        sortable: false,
        cellClassName: "spk-c-ref",
        render: (row) => (row.references?.length ? row.references.join(", ") : "-"),
      }),
      col(cfg.dateKey, cfg.dateLabel, { cellClassName: "spk-c-date", render: (row) => formatDateTime(row[cfg.dateKey]) }),
      {
        key: "actions",
        label: "Action",
        sortable: false,
        cellClassName: "spk-c-act",
        render: (row) => (
          <span className="sparkleInq__actions">
            <button type="button" className="sparkleInq__btn sparkleInq__btn--view" title="View" aria-label={`View ${row.fullName}`} onClick={() => setView(row)}>
              <FaEye />
            </button>
            {mode === "inquiry" ? (
              <>
                <button type="button" className="sparkleInq__btn sparkleInq__btn--fit" title="Fit" aria-label={`Mark ${row.fullName} Fit`} onClick={() => runAction(row, "fit")}>
                  <FaCheck />
                </button>
                {tab === "pending" && (
                  <button type="button" className="sparkleInq__btn sparkleInq__btn--unfit" title="Unfit" aria-label={`Mark ${row.fullName} Unfit`} onClick={() => runAction(row, "unfit")}>
                    <FaTimes />
                  </button>
                )}
              </>
            ) : (row.tags || []).includes("sparkle") ? (
              <>
                <button type="button" className="sparkleInq__btn sparkleInq__btn--back" title="Move back to Inquiry" aria-label={`Move ${row.fullName} back`} onClick={() => runAction(row, "back")}>
                  <FaUndo />
                </button>
                <button type="button" className="sparkleInq__btn sparkleInq__btn--unfit" title="Delete" aria-label={`Delete ${row.fullName}`} onClick={() => runAction(row, "delete")}>
                  <FaTrash />
                </button>
              </>
            ) : (
              <span className="readOnly">Read only</span>
            )}
          </span>
        ),
      },
    ];
  }, [renderSortableHeader, runAction, mode, tab, cfg.dateKey, cfg.dateLabel, allOnPageSelected, toggleAll, toggleOne, selected, rows.length, currentPage, rowsPerPage]);

  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rows.length, total);

  const cards =
    mode === "inquiry"
      ? [
          { label: "Pending", value: stats.pending, color: "#3b82c4" },
          { label: "Fit (Contact Book)", value: stats.fit, color: "#2f9e57" },
          { label: "Unfit", value: stats.unfit, color: "#d64545" },
        ]
      : [];

  return (
    <CommonListLayout
      pageClassName={`companyCategoryPage__page spk spk--${mode}`}
      mainAreaClassName="companyCategoryPage__mainArea"
      contentClassName="companyCategoryPage__content"
      headerTitle={cfg.title}
      outsideMainArea={view && <Details entry={view} onClose={() => setView(null)} />}
    >
      <CommonPageHeader
        containerClassName="companyCategoryPage__topRow"
        title={cfg.title}
        titleClassName="companyCategoryPage__pageTitle"
        titleStyle={{ textAlign: "start", display: "block" }}
        leftWrapperClassName="sparkleInq__headLeft"
        actions={
          mode === "inquiry" && formOpen !== null ? (
            <div className="formSwitch">
              <span className="formSwitch__label">
                Form: <b className={formOpen ? "formSwitch__on" : "formSwitch__off"}>{formOpen ? "Open" : "Closed"}</b>
              </span>
              <button
                type="button"
                className={`formSwitch__btn${formOpen ? " formSwitch__btn--on" : ""}`}
                role="switch"
                aria-checked={formOpen}
                aria-label={formOpen ? "Close the form" : "Open the form"}
                title={formOpen ? "Click to close the form" : "Click to open the form"}
                disabled={formBusy}
                onClick={toggleForm}
              >
                <span className="formSwitch__knob" />
              </button>
            </div>
          ) : null
        }
        breadcrumb={
          <div className="companyCategoryPage__breadcrumb">
            <Link to="/dashboard" className="appBreadcrumbLink">Dashboard</Link>
            <span>-</span>
            <span className="companyCategoryPage__breadcrumbActive">{cfg.title}</span>
          </div>
        }
      />

      {cards.length > 0 && (
      <div className="sparkleInq__stats sparkleInq__stats--auto">
        {cards.map((card) => (
          <div key={card.label} className="sparkleInq__stat sparkleInq__stat--static" style={{ "--sparkle-color": card.color }}>
            <span className="sparkleInq__statLabel">
              <span className="sparkleInq__dot" />
              {card.label}
            </span>
            <span className="sparkleInq__statValue">{card.value}</span>
          </div>
        ))}
      </div>
      )}

      <div className="companyCategoryPage__tableCard appCard">
        {mode === "contact" && (
          <div className="srcTabs" role="tablist">
            {SOURCE_TABS.map((t) => {
              const off = t.value && t.value !== "sparkle" && connected[t.value] === false;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={source === t.value}
                  className={`srcTab srcTab--${t.key}${source === t.value ? " srcTab--on" : ""}`}
                  disabled={off}
                  title={off ? "Not connected (add its database address in .env)" : undefined}
                  onClick={() => {
                    setSource(t.value);
                    setCurrentPage(1);
                  }}
                >
                  {t.label}
                  <b>{summary[t.key] ?? 0}</b>
                </button>
              );
            })}
          </div>
        )}

        {mode === "inquiry" && (
          <div className="srcTabs" role="tablist">
            {[
              { value: "pending", label: "Pending", count: stats.pending },
              { value: "unfit", label: "Unfit", count: stats.unfit },
            ].map((t) => (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={tab === t.value}
                className={`srcTab${tab === t.value ? " srcTab--on" : ""}`}
                onClick={() => {
                  if (tab === t.value) return;
                  setTab(t.value);
                  setRows([]);
                  setCurrentPage(1);
                }}
              >
                {t.label}
                <b>{t.count}</b>
              </button>
            ))}
          </div>
        )}

        <div className="companyCategoryPage__tableControls">
          <CommonSelect
            className="companyCategoryPage__rowsSelect"
            value={rowsPerPage}
            onChange={(e) => {
              setRowsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            options={ROWS_PER_PAGE_OPTIONS}
          />

          <CommonSearch
            containerClassName="companyCategoryPage__searchBox"
            inputClassName="companyCategoryPage__searchInput"
            icon={<FaSearch />}
            type="text"
            placeholder={cfg.searchHint}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />

          <MultiSelectFilter
            className="spk-filter"
            value={categoryFilter}
            onChange={(v) => {
              setCategoryFilter(v);
              setCurrentPage(1);
              setSelected([]);
            }}
            placeholder="All Company Categories"
            options={filterOpts.categories.map((c) => ({ value: c, label: c }))}
          />
          <MultiSelectFilter
            className="spk-filter"
            value={referenceFilter}
            onChange={(v) => {
              setReferenceFilter(v);
              setCurrentPage(1);
              setSelected([]);
            }}
            placeholder="All References"
            options={filterOpts.references.map((r) => ({ value: r, label: r }))}
          />

          <button
            type="button"
            className="sparkleInq__toolBtn sparkleInq__toolBtn--export"
            onClick={handleExport}
            disabled={exporting || total === 0}
          >
            <FaFileExcel />
            {exporting ? "Exporting..." : selected.length ? `Export CSV (${selected.length})` : "Export CSV"}
          </button>
        </div>

        {mode === "inquiry" && selected.length > 0 && (
          <div className="sparkleInq__bulkBar">
            <span className="sparkleInq__bulkCount">{selected.length} selected</span>
            <button type="button" className="sparkleInq__toolBtn sparkleInq__toolBtn--fit" onClick={() => runBulk("fit")} disabled={bulkBusy}>
              <FaCheck /> Fit selected
            </button>
            {tab === "pending" && (
              <button type="button" className="sparkleInq__toolBtn sparkleInq__toolBtn--unfit" onClick={() => runBulk("unfit")} disabled={bulkBusy}>
                <FaTimes /> Unfit selected
              </button>
            )}
            <button type="button" className="sparkleInq__toolBtn" onClick={() => setSelected([])} disabled={bulkBusy}>
              Clear
            </button>
          </div>
        )}

        <div className="sparkleInq__tableWrapper">
          <CommonTable
            columns={columns}
            data={rows}
            rowKey="_id"
            loading={loading && rows.length === 0}
            loadingMessage="Loading..."
            error={listError}
            errorMessage="Failed to load data."
            emptyMessage={search ? "No results found." : mode === "inquiry" && tab === "unfit" ? "No Unfit entries." : cfg.empty}
            tableClassName="companyCategoryPage__table"
            thContentClassName="companyCategoryPage__thContent"
            sortIconClassName="companyCategoryPage__sortIcon"
          />
        </div>

        <CommonPagination
          currentPage={currentPage}
          totalPages={totalPages}
          rangeStart={total === 0 ? 0 : startIndex + 1}
          rangeEnd={endIndex}
          totalItems={total}
          showControls={total > rowsPerPage}
          onPageSelect={(page) => setCurrentPage(page)}
          onPrevious={() => currentPage > 1 && setCurrentPage(currentPage - 1)}
          onNext={() => currentPage < totalPages && setCurrentPage(currentPage + 1)}
          prevDisabled={currentPage === 1}
          nextDisabled={currentPage === totalPages}
        />
      </div>
    </CommonListLayout>
  );
}
