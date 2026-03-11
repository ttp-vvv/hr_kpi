import { useState, useEffect, useCallback } from "react";

// ============================
// ĐỔI URL NÀY SAU KHI DEPLOY APPS SCRIPT
// ============================
const API_URL = "YOUR_APPS_SCRIPT_URL_HERE";

// Toàn bộ code App.jsx lấy từ artifact "VVV KPI Điều hành — v5 fixed"
// Copy nguyên nội dung artifact đó vào đây
// Chỉ thêm phần API call bên dưới

// ============================
// LƯU Ý CHO IT:
// File App.jsx chính thức = nội dung artifact "VVV KPI Điều hành — v5 fixed"
// Thay nút 💾 Lưu bằng function save() gọi API_URL ở trên
// ============================

const EMPS = [
  { id: "NV04", name: "Thu", role: "ĐH tour" },
  { id: "NV05", name: "Thuỷ", role: "ĐH tour" },
  { id: "NV06", name: "Ngân", role: "ĐH hỗ trợ + HR" },
  { id: "NV07", name: "ĐH hỗ trợ 2", role: "ĐH hỗ trợ" },
];

const HR_ITEMS = [
  { id: "S1", name: "Chính xác tính lương", w: 0.4, max: 1.0, guide: "0 lỗi=1.0 | 1 lỗi=0.8 | 2+=0.6" },
  { id: "S2", name: "Đúng hạn lương/BH/thuế", w: 0.25, max: 1.0, guide: "Base 1.0 | Trễ 1 lần: −0.2" },
  { id: "S3", name: "Hoàn thiện hồ sơ HĐ & BH", w: 0.2, max: 1.0, guide: "% hồ sơ đầy đủ đúng hạn" },
  { id: "S4", name: "Cải tiến quy trình HR", w: 0.15, max: 1.3, guide: "Baseline 0.7 | +0.15/đề xuất" },
];

const fmt = n => (n == null || isNaN(n)) ? "—" : new Intl.NumberFormat("vi-VN").format(Math.round(n));
const fDec = (n, d = 2) => (n == null || isNaN(n)) ? "—" : n.toFixed(d);
const hColor = v => v >= 1.0 ? "#059669" : v >= 0.8 ? "#d97706" : "#dc2626";
const hBg = v => v >= 1.0 ? "#ecfdf5" : v >= 0.8 ? "#fffbeb" : "#fef2f2";

const initEmp = (ctc = 22) => {
  const o = {};
  EMPS.forEach(e => {
    o[e.id] = { VF1: 0, VF2: 0, VF3: 0, VF4: 0, VF5: 0, fb: 0, H2B: 0, H2C: 0, H2D: 0, ctt: ctc, coo: false };
  });
  return o;
};

// ============================
// API CALLS
// ============================
async function apiGet(action, params = {}) {
  const qs = new URLSearchParams({ action, ...params }).toString();
  try {
    const res = await fetch(`${API_URL}?${qs}`);
    const data = await res.json();
    return data.ok ? data.data : null;
  } catch { return null; }
}

async function apiPost(body) {
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return data.ok;
  } catch { return false; }
}

// ============================
// COMPONENTS
// ============================
function NumInput({ value, onChange, min = 0, max, step = 1, className = "" }) {
  return (
    <input type="number" min={min} max={max} step={step} value={value}
      onChange={e => onChange(e.target.value)}
      className={`px-2 py-1.5 border border-gray-200 rounded-lg text-center text-sm 
        focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 outline-none bg-white ${className}`}
    />
  );
}

function Badge({ val, label }) {
  return (
    <div className="flex flex-col items-center">
      <div className="text-xs text-gray-500 mb-1">{label}</div>
      <div className="px-3 py-1.5 rounded-full text-sm font-bold"
        style={{ color: hColor(val), backgroundColor: hBg(val) }}>
        {fDec(val)}
      </div>
    </div>
  );
}

function TabBtn({ active, icon, label, onClick }) {
  return (
    <button onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap
        ${active ? "bg-emerald-700 text-white shadow-md" : "text-gray-600 hover:bg-gray-100"}`}>
      <span>{icon}</span><span className="hidden sm:inline">{label}</span>
    </button>
  );
}

// ============================
// MAIN APP
// ============================
export default function App() {
  const [cfg, setCfg] = useState({ ctc: 22, paxTarget: 4000, rate: 0, rateHR: 4000000 });
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [paxActual, setPaxActual] = useState(0);
  const [emp, setEmp] = useState(initEmp);
  const [hr, setHr] = useState({ S1: 1.0, S2: 1.0, S3: 1.0, S4: 0.7 });
  const [tab, setTab] = useState("h1");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Load config on mount
  useEffect(() => {
    (async () => {
      const cfgData = await apiGet("getConfig");
      if (cfgData) {
        setCfg({
          ctc: Number(cfgData.ctc) || 22,
          paxTarget: Number(cfgData.paxTarget) || 4000,
          rate: Number(cfgData.rate) || 0,
          rateHR: Number(cfgData.rateHR) || 4000000,
        });
      }
    })();
  }, []);

  // Load data when month/year changes
  useEffect(() => {
    (async () => {
      setLoading(true);
      const rows = await apiGet("getData", { month, year });
      if (rows && rows.length > 0) {
        const newEmp = initEmp(cfg.ctc);
        rows.forEach(r => {
          const id = r.empId;
          if (newEmp[id]) {
            VIOLATIONS.forEach(v => { newEmp[id][v.code] = Number(r[v.code]) || 0; });
            newEmp[id].fb = Number(r.fb) || 0;
            newEmp[id].H2B = Number(r.H2B) || 0;
            newEmp[id].H2C = Number(r.H2C) || 0;
            newEmp[id].H2D = Number(r.H2D) || 0;
            newEmp[id].ctt = Number(r.ctt) || cfg.ctc;
            newEmp[id].coo = r.coo === true || r.coo === "true" || r.coo === "TRUE";
          }
          if (id === "NV06") {
            setHr({
              S1: Number(r.S1) || 1.0,
              S2: Number(r.S2) || 1.0,
              S3: Number(r.S3) || 1.0,
              S4: Number(r.S4) || 0.7,
            });
          }
        });
        setPaxActual(Number(rows[0].paxActual) || 0);
        setEmp(newEmp);
      } else {
        setEmp(initEmp(cfg.ctc));
        setHr({ S1: 1.0, S2: 1.0, S3: 1.0, S4: 0.7 });
        setPaxActual(0);
      }
      setLoading(false);
    })();
  }, [month, year, cfg.ctc]);

  // Show toast
  const showToast = msg => { setToast(msg); setTimeout(() => setToast(""), 2500); };

  // Save all data
  const save = async () => {
    setSaving(true);
    const employees = EMPS.map(e => ({
      empId: e.id, empName: e.name, role: e.role,
      ...emp[e.id],
      ...(e.id === "NV06" ? hr : {}),
    }));
    const ok1 = await apiPost({ action: "saveData", month, year, employees, paxActual });
    const ok2 = await apiPost({ action: "saveConfig", config: cfg });
    setSaving(false);
    showToast(ok1 && ok2 ? "✅ Đã lưu thành công!" : "❌ Lỗi khi lưu, thử lại");
  };

  const uEmp = (id, f, v) => setEmp(p => ({ ...p, [id]: { ...p[id], [f]: f === "coo" ? v : (parseFloat(v) || 0) } }));
  const uCfg = (f, v) => setCfg(p => ({ ...p, [f]: parseFloat(v) || 0 }));

  // Calculations
  const calc = useCallback(() => {
    const r = {};
    EMPS.forEach(e => {
      const d = emp[e.id] || {};
      const ded = VIOLATIONS.reduce((s, v) => s + (d[v.code] || 0) * v.pts, 0);
      const h1s = Math.min(120, Math.max(0, 100 - ded + (d.fb || 0) * 5));
      const h1 = Math.max(0.4, Math.min(1.2, h1s / 100));
      const h2s = Math.min(120, Math.max(0, 80 + (d.H2B || 0) * 10 + (d.H2C || 0) * 5 - (d.H2D || 0) * 10));
      const h2 = Math.max(0.5, Math.min(1.2, h2s / 100));
      const h3 = cfg.ctc > 0 ? Math.min(1.0, (d.ctt || 0) / cfg.ctc) : 0;
      const h4 = cfg.paxTarget > 0 ? Math.min(1.3, paxActual / cfg.paxTarget) : 0;
      const bonus = cfg.rate * h1 * h2 * h3 * h4;
      r[e.id] = { h1s, h1, h2s, h2, h3, h4, bonus };
    });
    const hrT = cfg.rateHR * HR_ITEMS.reduce((s, c) => s + c.w * Math.min(c.max, hr[c.id] || 0), 0);
    return { e: r, hrT };
  }, [emp, cfg, hr, paxActual]);

  const c = calc();

  // ============================
  // RENDER
  // ============================
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium bg-white border">
          {toast}
        </div>
      )}

      {/* Top bar */}
      <div className="bg-emerald-800 text-white px-4 py-3 sticky top-0 z-40 shadow-lg">
        <div className="max-w-5xl mx-auto flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="font-bold text-base">📊 KPI Điều hành</div>
            <div className="text-emerald-200 text-xs">Vietnam Village Vibes</div>
          </div>
          <div className="flex items-center gap-2">
            <select value={month} onChange={e => setMonth(parseInt(e.target.value))}
              className="bg-emerald-700 text-white border border-emerald-600 rounded-lg px-2 py-1.5 text-sm">
              {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>T{i + 1}</option>)}
            </select>
            <input type="number" value={year} onChange={e => setYear(parseInt(e.target.value) || 2026)}
              className="bg-emerald-700 text-white border border-emerald-600 rounded-lg px-2 py-1.5 text-sm w-20" />
            <button onClick={save} disabled={saving}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all
                ${saving ? "bg-emerald-400 text-emerald-900" : "bg-white text-emerald-800 hover:bg-emerald-50"}`}>
              {saving ? "⏳ Đang lưu..." : "💾 Lưu"}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-4">
        {/* Config bar */}
        <div className="bg-white rounded-xl shadow-sm border p-4 mb-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
            {[
              { label: "CTC", field: "ctc", val: cfg.ctc },
              { label: "Pax thực tế", field: "pax", val: paxActual, isPax: true },
              { label: "Định mức Pax", field: "paxTarget", val: cfg.paxTarget },
              { label: "Rate ĐH (VNĐ)", field: "rate", val: cfg.rate },
              { label: "Rate HR Ngân", field: "rateHR", val: cfg.rateHR },
            ].map(c => (
              <div key={c.field}>
                <div className="text-xs text-gray-500 mb-1">{c.label}</div>
                <NumInput value={c.val} className="w-full"
                  onChange={v => c.isPax ? setPaxActual(parseFloat(v) || 0) : uCfg(c.field, v)} />
              </div>
            ))}
          </div>
          {cfg.rate === 0 && (
            <div className="mt-3 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700">
              ⚠️ Rate ĐH = 0 → thưởng sẽ = 0. Nhập Rate trước khi tính.
            </div>
          )}
        </div>

        {/* Loading */}
        {loading && (
          <div className="text-center py-12 text-gray-400">
            <div className="text-2xl mb-2">⏳</div>
            Đang tải dữ liệu T{month}/{year}...
          </div>
        )}

        {!loading && (
          <>
            {/* Tabs */}
            <div className="flex gap-1 mb-4 overflow-x-auto pb-1">
              <TabBtn active={tab === "h1"} icon="🎯" label="H1 Chất lượng" onClick={() => setTab("h1")} />
              <TabBtn active={tab === "h2"} icon="💡" label="H2 Chủ động" onClick={() => setTab("h2")} />
              <TabBtn active={tab === "h3h4"} icon="📅" label="H3+H4" onClick={() => setTab("h3h4")} />
              <TabBtn active={tab === "hr"} icon="👤" label="HR Ngân" onClick={() => setTab("hr")} />
              <TabBtn active={tab === "sum"} icon="📊" label="Tổng hợp" onClick={() => setTab("sum")} />
            </div>

            {/* ===== H1 TAB ===== */}
            {tab === "h1" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-emerald-900">H1 — Chất lượng & Tác phong</h2>
                  <span className="text-xs text-gray-400">Manager chấm</span>
                </div>
                {EMPS.map(e => {
                  const d = emp[e.id]; const cv = c.e[e.id];
                  return (
                    <div key={e.id} className="bg-white rounded-xl shadow-sm border p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <span className="font-mono text-xs text-gray-400">{e.id}</span>
                          <span className="ml-2 font-semibold text-gray-800">{e.name}</span>
                          <span className="ml-2 text-xs text-gray-500">{e.role}</span>
                        </div>
                        <Badge val={cv?.h1} label="H1" />
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {VIOLATIONS.map(v => (
                          <div key={v.code} className="text-center">
                            <div className="text-xs text-gray-500 mb-1">{v.code} <span className="text-red-400">−{v.pts}</span></div>
                            <NumInput value={d[v.code]} onChange={val => uEmp(e.id, v.code, val)} className="w-16" />
                          </div>
                        ))}
                        <div className="text-center">
                          <div className="text-xs text-gray-500 mb-1">FB tốt <span className="text-green-500">+5</span></div>
                          <NumInput value={d.fb} onChange={val => uEmp(e.id, "fb", val)} className="w-16" />
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-gray-400">Điểm: {fDec(cv?.h1s, 0)}/100</div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ===== H2 TAB ===== */}
            {tab === "h2" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-emerald-900">H2 — Chủ động & Cải tiến</h2>
                  <span className="text-xs text-gray-400">Manager chấm + COO duyệt</span>
                </div>
                {EMPS.map(e => {
                  const d = emp[e.id]; const cv = c.e[e.id];
                  return (
                    <div key={e.id} className="bg-white rounded-xl shadow-sm border p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <span className="font-mono text-xs text-gray-400">{e.id}</span>
                          <span className="ml-2 font-semibold">{e.name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                            <input type="checkbox" checked={d.coo || false}
                              onChange={ev => uEmp(e.id, "coo", ev.target.checked)}
                              className="w-4 h-4 rounded accent-emerald-600" />
                            <span className="text-amber-700 font-medium">COO ✓</span>
                          </label>
                          <Badge val={cv?.h2} label="H2" />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="text-center">
                          <div className="text-xs text-gray-500 mb-1">Cải tiến <span className="text-green-500">+10đ</span></div>
                          <NumInput value={d.H2B} onChange={v => uEmp(e.id, "H2B", v)} className="w-16" />
                        </div>
                        <div className="text-center">
                          <div className="text-xs text-gray-500 mb-1">Chủ động <span className="text-green-500">+5đ</span></div>
                          <NumInput value={d.H2C} onChange={v => uEmp(e.id, "H2C", v)} className="w-16" />
                        </div>
                        <div className="text-center">
                          <div className="text-xs text-gray-500 mb-1">Nhắc nhở <span className="text-red-400">−10đ</span></div>
                          <NumInput value={d.H2D} onChange={v => uEmp(e.id, "H2D", v)} className="w-16" />
                        </div>
                      </div>
                      <div className="mt-2 text-xs text-gray-400">Điểm: {fDec(cv?.h2s, 0)}/100 (base 80)</div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ===== H3 + H4 TAB ===== */}
            {tab === "h3h4" && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-bold text-emerald-900 mb-3">H3 — Chuyên cần</h2>
                  <div className="bg-white rounded-xl shadow-sm border p-4 space-y-3">
                    {EMPS.map(e => (
                      <div key={e.id} className="flex items-center gap-4">
                        <div className="w-28 sm:w-32">
                          <span className="font-mono text-xs text-gray-400">{e.id}</span>
                          <span className="ml-1 font-medium text-sm">{e.name}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-xs text-gray-500">Công:</span>
                          <NumInput value={emp[e.id].ctt} onChange={v => uEmp(e.id, "ctt", v)} className="w-16" />
                          <span className="text-gray-400">/ {cfg.ctc}</span>
                        </div>
                        <Badge val={c.e[e.id]?.h3} label="H3" />
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h2 className="font-bold text-emerald-900 mb-3">H4 — Pax Volume</h2>
                  <div className="bg-white rounded-xl shadow-sm border p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div>
                          <div className="text-xs text-gray-500">Pax TT</div>
                          <div className="text-2xl font-bold">{fmt(paxActual)}</div>
                        </div>
                        <div className="text-2xl text-gray-300">/</div>
                        <div>
                          <div className="text-xs text-gray-500">Định mức</div>
                          <div className="text-2xl font-bold text-gray-400">{fmt(cfg.paxTarget)}</div>
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-xs text-gray-500 mb-1">H4</div>
                        <div className="text-3xl font-bold" style={{ color: hColor(c.e.NV04?.h4 || 0) }}>
                          {fDec(c.e.NV04?.h4)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ===== HR TAB ===== */}
            {tab === "hr" && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-bold text-emerald-900">KPI Nhân sự — NV06 Ngân</h2>
                  <span className="text-xs text-gray-400">COO chấm</span>
                </div>
                <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
                  {HR_ITEMS.map((item, i) => {
                    const score = Math.min(item.max, hr[item.id] || 0);
                    const amount = cfg.rateHR * item.w * score;
                    return (
                      <div key={item.id} className={`p-4 ${i < HR_ITEMS.length - 1 ? "border-b" : ""}`}>
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <div className="font-medium text-sm">{item.name}</div>
                            <div className="text-xs text-gray-400">{item.guide}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-gray-500">{(item.w * 100)}%</div>
                            <div className="font-semibold text-emerald-700">{fmt(amount)} đ</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <input type="range" min="0" max={item.max * 10} step="1"
                            value={(hr[item.id] || 0) * 10}
                            onChange={e => setHr(p => ({ ...p, [item.id]: parseInt(e.target.value) / 10 }))}
                            className="flex-1 h-2 rounded-full accent-emerald-600" />
                          <span className="w-12 text-center font-mono font-bold text-sm"
                            style={{ color: hColor(hr[item.id]) }}>
                            {fDec(hr[item.id], 1)}
                          </span>
                          <span className="text-xs text-gray-400">/ {item.max}</span>
                        </div>
                      </div>
                    );
                  })}
                  <div className="p-4 bg-emerald-50 border-t flex items-center justify-between">
                    <span className="font-bold text-emerald-900">Tổng thưởng HR</span>
                    <span className="text-xl font-bold text-emerald-700">{fmt(c.hrT)} đ</span>
                  </div>
                </div>
              </div>
            )}

            {/* ===== SUMMARY TAB ===== */}
            {tab === "sum" && (
              <div>
                <h2 className="font-bold text-emerald-900 mb-3">Tổng hợp — T{month}/{year}</h2>
                <div className="space-y-3">
                  {EMPS.map(e => {
                    const cv = c.e[e.id];
                    const hrB = e.id === "NV06" ? c.hrT : 0;
                    const total = (cv?.bonus || 0) + hrB;
                    return (
                      <div key={e.id} className="bg-white rounded-xl shadow-sm border p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <span className="font-mono text-xs text-gray-400">{e.id}</span>
                            <span className="ml-2 font-semibold">{e.name}</span>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-bold text-emerald-700">{fmt(total)} đ</div>
                            {hrB > 0 && <div className="text-xs text-blue-600">HR: {fmt(hrB)}</div>}
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex gap-2">
                            <Badge val={cv?.h1} label="H1" />
                            <Badge val={cv?.h2} label="H2" />
                            <Badge val={cv?.h3} label="H3" />
                            <Badge val={cv?.h4} label="H4" />
                          </div>
                          <div className="text-xs text-gray-400 text-right">
                            <div>Rate: {fmt(cfg.rate)}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 bg-emerald-800 rounded-xl p-4 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-emerald-200 text-sm">Tổng chi KPI T{month}/{year}</div>
                      <div className="text-2xl font-bold mt-1">
                        {fmt(EMPS.reduce((s, e) => s + (c.e[e.id]?.bonus || 0), 0) + c.hrT)} đ
                      </div>
                    </div>
                    <div className="text-right text-sm text-emerald-200">
                      <div>ĐH: {fmt(EMPS.reduce((s, e) => s + (c.e[e.id]?.bonus || 0), 0))}</div>
                      <div>HR: {fmt(c.hrT)}</div>
                    </div>
                  </div>
                </div>
                <div className="mt-6 text-center text-xs text-gray-400">
                  <div>Hà Nội, ngày ___ tháng {month} năm {year}</div>
                  <div className="flex justify-around mt-4 text-gray-500 font-medium">
                    <span>ĐIỀU HÀNH XÁC NHẬN</span>
                    <span>MANAGER ĐH</span>
                    <span>COO DUYỆT</span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
