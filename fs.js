// Cliente mínimo de Firestore y Firebase Auth por REST (sin librerías).
(function () {
  const C = window.ML_CONFIG;
  const listo = () => !!(C.firebase.apiKey && C.firebase.projectId);
  const raiz = () => `projects/${C.firebase.projectId}/databases/(default)/documents`;
  const base = () => `https://firestore.googleapis.com/v1/${raiz()}`;

  function enc(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
    if (typeof v === "object") return { mapValue: { fields: campos(v) } };
    return { stringValue: String(v) };
  }
  function campos(o) { const f = {}; for (const k in o) f[k] = enc(o[k]); return f; }
  function dec(v) {
    if ("stringValue" in v) return v.stringValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("doubleValue" in v) return v.doubleValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("timestampValue" in v) return v.timestampValue;
    if ("nullValue" in v) return null;
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(dec);
    if ("mapValue" in v) return decCampos(v.mapValue.fields || {});
    return null;
  }
  function decCampos(f) { const o = {}; for (const k in f) o[k] = dec(f[k]); return o; }
  const docDe = d => ({ id: d.name.split("/").pop(), ...decCampos(d.fields || {}) });
  const nombreDoc = (col, id) => `${raiz()}/${col}/${id}`;

  async function pedir(ruta, cuerpo, token) {
    const h = { "Content-Type": "application/json" };
    if (token) h.Authorization = "Bearer " + token;
    const r = await fetch(`${base()}${ruta}?key=${C.firebase.apiKey}`, {
      method: "POST", headers: h, body: JSON.stringify(cuerpo)
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error((j.error && j.error.message) || "HTTP " + r.status);
      e.status = (j.error && j.error.status) || r.status;
      throw e;
    }
    return j;
  }

  // ---- Fechas (YYYY-MM-DD, sin zonas horarias) ----
  const aFecha = s => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const aTexto = d => d.toISOString().slice(0, 10);
  function noches(entrada, salida) {
    const out = []; let d = aFecha(entrada); const fin = aFecha(salida);
    while (d < fin) { out.push(aTexto(d)); d = new Date(d.getTime() + 864e5); }
    return out;
  }
  const hoy = () => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
  };
  const fechaBonita = s => aFecha(s).toLocaleDateString("es-CR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const colones = n => "₡" + Math.round(n).toLocaleString("es-CR").replace(/\s/g, ".");
  const idOcupacion = (cabina, fecha) => `${cabina}_${fecha}`;
  const telWa = t => { const d = String(t || "").replace(/\D/g, ""); return d.length === 8 ? "506" + d : d; };

  // ---- Auth (solo panel) ----
  const AUTH = "https://identitytoolkit.googleapis.com/v1/accounts";
  async function login(email, password) {
    const r = await fetch(`${AUTH}:signInWithPassword?key=${C.firebase.apiKey}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true })
    });
    const j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message) || "No se pudo entrar");
    return { token: j.idToken, refresh: j.refreshToken, email: j.email, vence: Date.now() + (Number(j.expiresIn) - 60) * 1000 };
  }
  async function renovar(refresh) {
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${C.firebase.apiKey}`, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(refresh)
    });
    const j = await r.json();
    if (!r.ok) throw new Error("Sesión vencida");
    return { token: j.id_token, refresh: j.refresh_token, vence: Date.now() + (Number(j.expires_in) - 60) * 1000 };
  }

  window.ML = {
    C, listo, enc, campos, docDe, nombreDoc, pedir, noches, hoy, fechaBonita, colones,
    idOcupacion, telWa, aFecha, aTexto, login, renovar,
    cabina: id => C.cabinas.find(c => c.id === id) || { id, nombre: id, precioNoche: 0 }
  };
})();
