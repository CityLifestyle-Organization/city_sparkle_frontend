import { useEffect, useMemo, useRef, useState } from "react";
import { publicApi, errorText } from "../api/sparkleApi";
import "../assets/CSS/SparkleForm.css";
import logo from "../assets/logo.png";

const EMPTY = {
  fullName: "",
  whatsappNumber: "",
  companyName: "",
  designation: "",
  companyCategory: "",
  address: "",
  area: "",
  instagramId: "",
  email: "",
  website: "", // honeypot - real people never see/fill this
};

const isMobile = (v) => {
  const t = String(v).trim();
  if (!/^\+?[\d\s\-().]+$/.test(t)) return false;
  const d = t.replace(/\D/g, "");
  const local = d.length === 12 && d.startsWith("91") ? d.slice(2) : d.length === 10 && !t.startsWith("+") ? d : "";
  return /^[6-9]\d{9}$/.test(local);
};
const isInstagram = (v) => {
  let t = String(v).trim();
  if (!t) return true;
  const m = t.match(/(?:instagram\.com|instagr\.am)\/([^/?#\s]+)/i);
  if (m) t = m[1];
  return /^[a-z0-9._]{1,30}$/i.test(t.replace(/^@+/, ""));
};

// Defined OUTSIDE the page component so inputs keep focus while typing.
function Field({ label, required, error, full, children }) {
  return (
    <div className={`pf__field${full ? " pf__full" : ""}`}>
      <label>
        {label} {required && <i>*</i>}
      </label>
      {children}
      {error && <span className="fieldErr">{error}</span>}
    </div>
  );
}

// Public form  ->  /sparkle   (no login). Saved only in the Sparkle database.
export default function PublicSparkleForm() {
  const [form, setForm] = useState(EMPTY);
  const [refs, setRefs] = useState([]);
  const [refText, setRefText] = useState("");
  const [photo, setPhoto] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // success message
  const fileRef = useRef(null);
  // Admin can close the form: { open: boolean, message } (null = still checking).
  const [state, setState] = useState(null);
  // Company Category dropdown = categories added by the admin in the panel.
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    document.title = "City Sparkle";
  }, []);

  useEffect(() => {
    let cancelled = false;
    publicApi
      .get("/public/sparkle/status")
      .then((res) => !cancelled && setState(res.data?.data || { open: true }))
      .catch(() => !cancelled && setState({ open: true })); // never block people if the check fails
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    publicApi
      .get("/public/sparkle/categories")
      .then((res) => !cancelled && setCategories(Array.isArray(res.data?.data) ? res.data.data : []))
      .catch(() => !cancelled && setCategories([]));
    return () => {
      cancelled = true;
    };
  }, []);

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ""), [photo]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: "" }));
  };

  const addRef = () => {
    const v = refText.replace(/\s+/g, " ").trim();
    if (!v) return;
    if (!refs.some((r) => r.toLowerCase() === v.toLowerCase())) setRefs((r) => [...r, v]);
    setRefText("");
    setErrors((er) => ({ ...er, references: "" }));
  };

  const pickPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return setErrors((er) => ({ ...er, photo: "Please choose an image file." }));
    if (file.size > 5 * 1024 * 1024) return setErrors((er) => ({ ...er, photo: "Photo must be under 5 MB." }));
    setErrors((er) => ({ ...er, photo: "" }));
    setPhoto(file);
  };

  const validate = () => {
    const er = {};
    if (!form.fullName.trim()) er.fullName = "Full Name is required.";
    if (!form.whatsappNumber.trim()) er.whatsappNumber = "WhatsApp Number is required.";
    else if (!isMobile(form.whatsappNumber)) er.whatsappNumber = "Enter a valid 10-digit mobile number (91 optional).";
    if (!form.companyCategory) er.companyCategory = "Company Category is required.";
    if (!form.area.trim()) er.area = "Area is required.";
    // Instagram is COMPULSORY.
    if (!form.instagramId.trim()) er.instagramId = "Instagram Link is required.";
    else if (!isInstagram(form.instagramId)) er.instagramId = "Enter a valid Instagram profile link or username.";
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) er.email = "Enter a valid email address.";
    // A reference typed but not yet added still counts.
    if (!refs.length && !refText.trim()) er.references = "At least one Reference is required.";
    return er;
  };

  const submit = async (e) => {
    e.preventDefault();
    const pending = refText.trim();
    const allRefs = pending && !refs.some((r) => r.toLowerCase() === pending.toLowerCase()) ? [...refs, pending] : refs;
    const er = validate();
    setErrors(er);
    if (Object.keys(er).length) {
      document.querySelector(".fieldErr")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, String(v).trim()));
    allRefs.forEach((r) => fd.append("references", r));
    if (photo) fd.append("profileImage", photo);

    setBusy(true);
    try {
      const res = await publicApi.post("/public/sparkle", fd);
      setDone(res.data.message);
    } catch (err) {
      // Closed by the admin while the person was filling the form.
      if (err?.response?.status === 403 && err?.response?.data?.closed) {
        setState({ open: false, message: err.response.data.message });
        return;
      }
      const fieldErrors = err?.response?.data?.errors;
      if (fieldErrors) setErrors(fieldErrors);
      else setErrors({ form: errorText(err, "Could not submit. Please try again.") });
    } finally {
      setBusy(false);
    }
  };

  const again = () => {
    setForm(EMPTY);
    setRefs([]);
    setRefText("");
    setPhoto(null);
    setErrors({});
    setDone(null);
  };

  return (
    <div className="pub">
      <header className="pub__head">
        <img src={logo} alt="City Sparkle" />
        <span className="pub__title">City Sparkle</span>
      </header>

      <main className="pub__body">
        {state === null ? null : state.open === false && !done ? (
          <div className="pf pf--done pf--closed">
            <div className="pf__badge">★</div>
            <h2>Form Closed</h2>
            <p>{state.message || "This form is currently closed. Please check back later."}</p>
          </div>
        ) : done ? (
          <div className="pf pf--done">
            <div className="pf__badge">★</div>
            <h2>Thank You!</h2>
            <p>{done}</p>
            <p className="pf__sub">Our team will review your inquiry and contact you on the WhatsApp number you have provided.</p>
            <button className="pf__submit" onClick={again}>Submit another response</button>
          </div>
        ) : (
          <form className="pf" onSubmit={submit} noValidate>
            <div className="pf__badge">★</div>
            <h2>CITY SPARKLE — INQUIRY</h2>

            <div className="pf__grid">
              <Field error={errors.fullName} label="Full Name" required>
                <input value={form.fullName} onChange={set("fullName")} placeholder="Full Name" />
              </Field>
              <Field error={errors.whatsappNumber} label="WhatsApp Number" required>
                <input value={form.whatsappNumber} onChange={set("whatsappNumber")} placeholder="WhatsApp Number (91 optional)" inputMode="tel" />
              </Field>
              <Field error={errors.companyName} label="Company Name">
                <input value={form.companyName} onChange={set("companyName")} placeholder="Company Name" />
              </Field>
              <Field error={errors.designation} label="Designation">
                <input value={form.designation} onChange={set("designation")} placeholder="Designation" />
              </Field>
              <Field error={errors.companyCategory} label="Company Category" required full>
                <select value={form.companyCategory} onChange={set("companyCategory")}>
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field error={errors.address} label="Address">
                <input value={form.address} onChange={set("address")} placeholder="Address" />
              </Field>
              <Field error={errors.area} label="Area" required>
                <input value={form.area} onChange={set("area")} placeholder="Area" />
              </Field>
              <Field error={errors.instagramId} label="Instagram Profile Link" required>
                <input value={form.instagramId} onChange={set("instagramId")} placeholder="https://instagram.com/username" />
              </Field>
              <Field error={errors.photo} label="Profile Photo">
                <div className="pf__photo">
                  {preview ? (
                    <img src={preview} alt="Preview" />
                  ) : (
                    <div className="pf__ph"><svg viewBox="0 0 24 24"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5z" /></svg></div>
                  )}
                  <div>
                    <button type="button" className="pf__photoBtn" onClick={() => fileRef.current?.click()}>
                      {photo ? "Change" : "Upload"}
                    </button>
                    {photo && (
                      <button type="button" className="pf__photoBtn pf__photoBtn--remove" onClick={() => { setPhoto(null); if (fileRef.current) fileRef.current.value = ""; }}>
                        Remove
                      </button>
                    )}
                  </div>
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />
                </div>
              </Field>
              <Field error={errors.email} label="Email" full>
                <input type="email" value={form.email} onChange={set("email")} placeholder="name@example.com" />
              </Field>
            </div>

            <Field error={errors.references} label="Reference" required full>
              <div className="pf__refRow">
                <input
                  value={refText}
                  onChange={(e) => { setRefText(e.target.value); setErrors((er) => ({ ...er, references: "" })); }}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addRef())}
                  placeholder="Type a reference and press Add"
                />
                <button type="button" className="pf__add" onClick={addRef}>Add</button>
              </div>
              {refs.length > 0 && (
                <div className="pf__chips">
                  {refs.map((r) => (
                    <span key={r} className="chip">
                      {r}
                      <button type="button" onClick={() => setRefs((x) => x.filter((i) => i !== r))} aria-label={`Remove ${r}`}>×</button>
                    </span>
                  ))}
                </div>
              )}
            </Field>

            {/* honeypot */}
            <input className="hp" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} aria-hidden="true" />

            {errors.form && <div className="pf__error">{errors.form}</div>}
            <div className="pf__footer">
              <button className="pf__submit" disabled={busy}>{busy ? "Submitting..." : "Submit"}</button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
