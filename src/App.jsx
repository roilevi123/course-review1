import { useState, useEffect, useCallback } from "react";
import { db } from "./firebase.js";
import {
  doc, getDoc, setDoc, deleteDoc,
  collection, addDoc, getDocs,
  query, where, orderBy, serverTimestamp
} from "firebase/firestore";

// ── Constants ──────────────────────────────────────────────────────────────
const ADMIN_USER = "roilevi555";
const ADMIN_PASS = "roilevi05";

const PROFANITY = [
  "זונה","כוס","כוסאמק","מניאק","זין","בן זונה","שרמוטה",
  "מזדיין","מזדיינת","לזיין","ממזר","מפגר","מפגרת","טמבל","אידיוט",
  "fuck","shit","bitch","asshole","cunt","dick","pussy","motherfucker","bastard","retard"
];
const hasProfanity = (text) => PROFANITY.some(w => text.toLowerCase().includes(w.toLowerCase()));
const countWords = (s) => s.trim().split(/\s+/).filter(Boolean).length;

const getDeviceId = () => {
  let id = localStorage.getItem("cr_device_id");
  if (!id) { id = "dev_" + Math.random().toString(36).slice(2) + Date.now(); localStorage.setItem("cr_device_id", id); }
  return id;
};

// ── i18n ───────────────────────────────────────────────────────────────────
const T = {
  he: {
    appTitle:"CourseReview", appSubtitle:"המלצות על קורסים ומרצים",
    home:"בית", mandatory:"קורסי חובה", elective:"קורסי בחירה", general:"קורסים כלליים",
    addUniversity:"+ הוסף אוניברסיטה", addFaculty:"+ הוסף פקולטה", addDept:"+ הוסף מחלקה",
    addCourse:"+ הוסף קורס", addLecturer:"+ הוסף מרצה", addReview:"+ הוסף המלצה",
    selectFaculty:"בחר פקולטה", selectDept:"בחר מחלקה", selectLecturer:"בחר מרצה",
    faculties:"פקולטות", departments:"מחלקות", lecturers:"מרצים", courses:"קורסים",
    noReviews:"עדיין אין המלצות. היה הראשון! 🌟", noItems:"אין פריטים עדיין",
    writeReview:"✍️ כתוב המלצה", overallRating:"דירוג כללי", difficulty:"קושי", workload:"עומס עבודה",
    freeText:"טקסט חופשי", placeholder:"שתף את חוויתך... (עד 500 מילים)",
    cancel:"ביטול", submit:"שלח ✓", add:"הוסף",
    uniName:"שם האוניברסיטה", facultyName:"שם הפקולטה", deptName:"שם המחלקה",
    courseName:"שם הקורס", courseCode:"קוד קורס (372-1-XXXX)", lecturerName:"שם המרצה",
    reviews:"ביקורות", avg:"ממוצע",
    noReviewsYet:"אין ביקורות", adminLogin:"כניסת מנהל", username:"שם משתמש", password:"סיסמה",
    login:"כניסה", logout:"יציאה", wrongCreds:"שם משתמש או סיסמה שגויים",
    adminPanel:"פאנל ניהול", siteActive:"האתר פעיל", siteStopped:"האתר מושבת",
    stopSite:"⏸ עצור קבלת המלצות", resumeSite:"▶ המשך קבלת המלצות",
    siteStoppedMsg:"🚫 קבלת המלצות מושבתת כרגע על ידי המנהל",
    deleteReview:"מחק",
    profanityError:"⚠️ ההמלצה מכילה מילים לא מתאימות ולא ניתן לשלוח אותה",
    limitError:"⚠️ הגעת למגבלת 70 ההמלצות ממכשיר זה",
    wordLimitError:"⚠️ ההמלצה ארוכה מדי (מקסימום 500 מילים)",
    loading:"טוען...", mandatoryDesc:"לפי פקולטה ומחלקה", electiveDesc:"לפי פקולטה ומחלקה",
  },
  en: {
    appTitle:"CourseReview", appSubtitle:"Course & lecturer reviews",
    home:"Home", mandatory:"Mandatory Courses", elective:"Elective Courses", general:"General Courses",
    addUniversity:"+ Add University", addFaculty:"+ Add Faculty", addDept:"+ Add Department",
    addCourse:"+ Add Course", addLecturer:"+ Add Lecturer", addReview:"+ Add Review",
    selectFaculty:"Select Faculty", selectDept:"Select Department", selectLecturer:"Select Lecturer",
    faculties:"faculties", departments:"departments", lecturers:"lecturers", courses:"courses",
    noReviews:"No reviews yet. Be the first! 🌟", noItems:"No items yet",
    writeReview:"✍️ Write a Review", overallRating:"Overall Rating", difficulty:"Difficulty", workload:"Workload",
    freeText:"Free Text", placeholder:"Share your experience... (up to 500 words)",
    cancel:"Cancel", submit:"Submit ✓", add:"Add",
    uniName:"University name", facultyName:"Faculty name", deptName:"Department name",
    courseName:"Course name", courseCode:"Course code (372-1-XXXX)", lecturerName:"Lecturer name",
    reviews:"reviews", avg:"Avg",
    noReviewsYet:"No reviews yet", adminLogin:"Admin Login", username:"Username", password:"Password",
    login:"Login", logout:"Logout", wrongCreds:"Invalid username or password",
    adminPanel:"Admin Panel", siteActive:"Site Active", siteStopped:"Site Suspended",
    stopSite:"⏸ Suspend Reviews", resumeSite:"▶ Resume Reviews",
    siteStoppedMsg:"🚫 Review submission is currently suspended by admin",
    deleteReview:"Delete",
    profanityError:"⚠️ Your review contains inappropriate language",
    limitError:"⚠️ You have reached the 70-review limit from this device",
    wordLimitError:"⚠️ Review is too long (maximum 500 words)",
    loading:"Loading...", mandatoryDesc:"By faculty and department", electiveDesc:"By faculty and department",
  }
};

// ── Colors ─────────────────────────────────────────────────────────────────
const C = {
  bg:"#07080f", surface:"#0c1018", card:"#101620", cardH:"#141d28",
  border:"#1c2a3a", accent:"#00c8ff", accentD:"#0099cc", accentG:"#00c8ff22",
  gold:"#ffcc44", text:"#ddeeff", muted:"#4d6a85", success:"#00dd99",
  danger:"#ff4466", warn:"#ffaa33",
};

const avg = (arr, k) => arr.length ? (arr.reduce((s,r) => s+(r[k]||0), 0)/arr.length).toFixed(1) : "–";

// ── BASE UI — defined OUTSIDE App to prevent focus loss ────────────────────

function Stars({ val, size=15, interactive, onChange }) {
  const [hov, setHov] = useState(0);
  return (
    <span style={{ fontSize:size, letterSpacing:2, cursor:interactive?"pointer":"default" }}>
      {[1,2,3,4,5].map(i => (
        <span key={i}
          onClick={() => interactive && onChange && onChange(i)}
          onMouseEnter={() => interactive && setHov(i)}
          onMouseLeave={() => interactive && setHov(0)}
          style={{ color:i<=(hov||Math.round(val))?C.gold:"#1c2a3a", transition:"color .1s",
            filter:i<=(hov||Math.round(val))?`drop-shadow(0 0 4px ${C.gold}88)`:"none" }}>★</span>
      ))}
    </span>
  );
}

function Tag({ children, color=C.accent }) {
  return (
    <span style={{ background:color+"18", color, border:`1px solid ${color}44`,
      borderRadius:20, padding:"3px 10px", fontSize:11, fontWeight:700 }}>
      {children}
    </span>
  );
}

function Btn({ children, onClick, v="p", sm, style:sx }) {
  const base = { border:"none", borderRadius:10, cursor:"pointer", fontWeight:700, transition:"all .2s", fontFamily:"inherit" };
  const vs = {
    p: { background:`linear-gradient(135deg,${C.accent},${C.accentD})`, color:"#000", boxShadow:`0 4px 20px ${C.accentG}` },
    g: { background:"transparent", border:`1px solid ${C.border}`, color:C.muted },
    d: { background:`linear-gradient(135deg,${C.danger},#aa2233)`, color:"#fff" },
    s: { background:`linear-gradient(135deg,${C.success},#009966)`, color:"#000" },
    w: { background:`linear-gradient(135deg,${C.warn},#cc7700)`, color:"#000" },
  };
  return (
    <button onClick={onClick} style={{ ...base, ...vs[v], padding:sm?"5px 14px":"10px 22px", fontSize:sm?12:14, ...sx }}
      onMouseEnter={e => e.currentTarget.style.transform="translateY(-1px) scale(1.02)"}
      onMouseLeave={e => e.currentTarget.style.transform=""}>
      {children}
    </button>
  );
}

// ── THE FIX: Inp is outside App so it never remounts on parent re-render ──
function Inp({ placeholder, value, onChange, type="text" }) {
  return (
    <input
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      style={{
        background:C.bg, border:`1px solid ${C.border}`, borderRadius:10, color:C.text,
        padding:"11px 14px", fontSize:14, width:"100%", boxSizing:"border-box",
        fontFamily:"inherit", outline:"none"
      }}
      onFocus={e => e.target.style.borderColor=C.accent}
      onBlur={e => e.target.style.borderColor=C.border}
    />
  );
}

function Modal({ title, children, onClose }) {
  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"#000c", zIndex:200,
      display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
      <div onClick={e => e.stopPropagation()}
        style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:20, padding:28,
          width:420, maxWidth:"100%", maxHeight:"90vh", overflowY:"auto",
          boxShadow:`0 30px 80px #000a,0 0 60px ${C.accentG}` }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:22 }}>
          <h3 style={{ color:C.accent, margin:0, fontSize:18, fontWeight:800 }}>{title}</h3>
          <button onClick={onClose} style={{ background:"none", border:"none", color:C.muted, fontSize:22, cursor:"pointer" }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ── ModalForm — also outside App ──────────────────────────────────────────
function ModalForm({ title, onClose, onSubmit, addLabel, cancelLabel, children }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div style={{ display:"grid", gap:14 }}>
        {children}
        <div style={{ display:"flex", gap:10, justifyContent:"flex-end", marginTop:4 }}>
          <Btn onClick={onClose} v="g">{cancelLabel}</Btn>
          <Btn onClick={onSubmit} v="p">{addLabel}</Btn>
        </div>
      </div>
    </Modal>
  );
}

function NavCard({ label, icon, onClick, meta, onDelete, isAdmin }) {
  const [hov, setHov] = useState(false);
  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ background:hov?C.cardH:C.card, border:`1px solid ${hov?C.accent+"66":C.border}`,
        borderRadius:16, padding:"18px 20px", cursor:"pointer", display:"flex", alignItems:"center",
        justifyContent:"space-between", transition:"all .2s",
        transform:hov?"translateY(-2px)":"", boxShadow:hov?`0 8px 30px ${C.accentG}`:"none" }}>
      <div onClick={onClick} style={{ flex:1 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4 }}>
          <span style={{ fontSize:22, filter:hov?`drop-shadow(0 0 8px ${C.accent})`:"none", transition:"filter .2s" }}>{icon}</span>
          <span style={{ fontWeight:700, fontSize:15, color:C.text }}>{label}</span>
        </div>
        {meta && <div style={{ color:C.muted, fontSize:12, paddingRight:32 }}>{meta}</div>}
      </div>
      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
        {isAdmin && onDelete && (
          <button onClick={e => { e.stopPropagation(); onDelete(); }}
            style={{ background:C.danger+"22", border:`1px solid ${C.danger}44`, color:C.danger,
              borderRadius:8, padding:"4px 10px", fontSize:11, cursor:"pointer", fontWeight:700 }}>✕</button>
        )}
        <span style={{ color:C.accent, fontSize:20, opacity:hov?1:.3, transition:"opacity .2s" }}>›</span>
      </div>
    </div>
  );
}

function Crumbs({ items }) {
  return (
    <div style={{ display:"flex", flexWrap:"wrap", gap:4, alignItems:"center", marginBottom:28, fontSize:13 }}>
      {items.map((c, i) => (
        <span key={i} style={{ display:"flex", alignItems:"center", gap:4 }}>
          {i > 0 && <span style={{ color:C.border, fontSize:16 }}>›</span>}
          <span onClick={c.action||undefined}
            style={{ color:c.action?C.accent:C.text, cursor:c.action?"pointer":"default",
              padding:"2px 8px", borderRadius:6, background:c.action?C.accentG:"transparent", transition:"all .15s" }}
            onMouseEnter={e => c.action && (e.target.style.background=C.accent+"44")}
            onMouseLeave={e => c.action && (e.target.style.background=C.accentG)}>
            {c.label}
          </span>
        </span>
      ))}
    </div>
  );
}

function ReviewCard({ r, t, isAdmin, onDelete }) {
  const [conf, setConf] = useState(false);
  return (
    <div style={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:14,
      padding:"16px 20px", marginBottom:12, transition:"border-color .2s" }}
      onMouseEnter={e => e.currentTarget.style.borderColor=C.accent+"44"}
      onMouseLeave={e => e.currentTarget.style.borderColor=C.border}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:10 }}>
        <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
          <Stars val={r.stars} size={15} />
          <Tag color={C.accent}>{t.difficulty}: {r.difficulty}/5</Tag>
          <Tag color={C.success}>{t.workload}: {r.workload}/5</Tag>
        </div>
        <div style={{ display:"flex", gap:8, alignItems:"center" }}>
          <span style={{ color:C.muted, fontSize:11 }}>{r.date}</span>
          {isAdmin && !conf && (
            <button onClick={() => setConf(true)}
              style={{ background:C.danger+"22", border:`1px solid ${C.danger}44`, color:C.danger,
                borderRadius:6, padding:"3px 8px", fontSize:11, cursor:"pointer", fontWeight:700 }}>
              {t.deleteReview}
            </button>
          )}
          {isAdmin && conf && (
            <div style={{ display:"flex", gap:6 }}>
              <button onClick={onDelete} style={{ background:C.danger, border:"none", color:"#fff", borderRadius:6, padding:"3px 10px", fontSize:11, cursor:"pointer", fontWeight:700 }}>✓</button>
              <button onClick={() => setConf(false)} style={{ background:C.border, border:"none", color:C.text, borderRadius:6, padding:"3px 10px", fontSize:11, cursor:"pointer" }}>✕</button>
            </div>
          )}
        </div>
      </div>
      <p style={{ color:C.text, margin:0, fontSize:14, lineHeight:1.7 }}>{r.text}</p>
    </div>
  );
}

function ReviewForm({ onSubmit, onCancel, t, siteActive }) {
  const [text, setText] = useState("");
  const [stars, setStars] = useState(5);
  const [diff, setDiff] = useState(3);
  const [work, setWork] = useState(3);
  const [err, setErr] = useState("");
  const [sub, setSub] = useState(false);
  const words = countWords(text);
  const lbl = { color:C.muted, fontSize:11, marginBottom:6, display:"block", fontWeight:700, letterSpacing:.8, textTransform:"uppercase" };

  const go = async () => {
    if (!text.trim()) return;
    if (!siteActive) { setErr(t.siteStoppedMsg); return; }
    if (hasProfanity(text)) { setErr(t.profanityError); return; }
    if (words > 500) { setErr(t.wordLimitError); return; }
    setSub(true);
    const res = await onSubmit({ text:text.trim(), stars, difficulty:diff, workload:work, date:new Date().toLocaleDateString("he-IL") });
    if (res === "limit") setErr(t.limitError);
    setSub(false);
  };

  return (
    <div style={{ background:C.surface, border:`1px solid ${C.accent}44`, borderRadius:18, padding:24, marginTop:16, boxShadow:`0 0 40px ${C.accentG}` }}>
      <h4 style={{ color:C.accent, margin:"0 0 20px", fontSize:16 }}>{t.writeReview}</h4>
      <label style={lbl}>{t.overallRating}</label>
      <div style={{ marginBottom:18 }}><Stars val={stars} size={32} interactive onChange={setStars} /></div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, marginBottom:18 }}>
        {[[t.difficulty,diff,setDiff,C.accent],[t.workload,work,setWork,C.success]].map(([lb,val,setter,col],i) => (
          <div key={i}>
            <label style={lbl}>{lb} {val}/5</label>
            <input type="range" min={1} max={5} value={val} onChange={e => setter(+e.target.value)}
              style={{ width:"100%", accentColor:col, height:6 }} />
            <div style={{ display:"flex", justifyContent:"space-between", color:C.muted, fontSize:11, marginTop:2 }}><span>1</span><span>5</span></div>
          </div>
        ))}
      </div>
      <label style={lbl}>{t.freeText}</label>
      <textarea value={text} onChange={e => setText(e.target.value)} rows={4} placeholder={t.placeholder}
        style={{ background:C.bg, border:`1px solid ${C.border}`, borderRadius:10, color:C.text,
          padding:"12px 14px", fontSize:14, width:"100%", boxSizing:"border-box",
          resize:"vertical", marginBottom:6, fontFamily:"inherit", lineHeight:1.6, outline:"none" }}
        onFocus={e => e.target.style.borderColor=C.accent}
        onBlur={e => e.target.style.borderColor=C.border} />
      <div style={{ color:words>500?C.danger:C.muted, fontSize:11, marginBottom:14, textAlign:"left" }}>{words}/500</div>
      {err && <div style={{ color:C.danger, fontSize:13, marginBottom:14, background:C.danger+"11", border:`1px solid ${C.danger}33`, borderRadius:8, padding:"8px 12px" }}>{err}</div>}
      <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
        <Btn onClick={onCancel} v="g">{t.cancel}</Btn>
        <Btn onClick={go} v="p">{sub?"...":t.submit}</Btn>
      </div>
    </div>
  );
}

function ReviewsSection({ rKey, t, isAdmin, siteActive }) {
  const [reviews, setReviews] = useState([]);
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const deviceId = getDeviceId();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = query(collection(db,"reviews"), where("key","==",rKey), orderBy("createdAt","desc"));
      const snap = await getDocs(q);
      setReviews(snap.docs.map(d => ({ id:d.id, ...d.data() })));
    } catch(e) { console.error(e); }
    setLoading(false);
  }, [rKey]);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async (rev) => {
    const devQ = query(collection(db,"reviews"), where("deviceId","==",deviceId));
    const devSnap = await getDocs(devQ);
    if (devSnap.size >= 70) return "limit";
    await addDoc(collection(db,"reviews"), { ...rev, key:rKey, deviceId, createdAt:serverTimestamp() });
    await load();
    setAdding(false);
  };

  const handleDelete = async (id) => {
    await deleteDoc(doc(db,"reviews",id));
    setReviews(p => p.filter(r => r.id !== id));
  };

  if (loading) return <div style={{ color:C.muted, padding:20, textAlign:"center" }}>⏳ {t.loading}</div>;

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16, flexWrap:"wrap", gap:10 }}>
        <div>
          {reviews.length > 0 && (
            <div style={{ display:"flex", gap:10, alignItems:"center", flexWrap:"wrap" }}>
              <Stars val={avg(reviews,"stars")} size={15} />
              <span style={{ color:C.muted, fontSize:13 }}>
                {t.avg} {avg(reviews,"stars")} · {t.difficulty} {avg(reviews,"difficulty")} · {t.workload} {avg(reviews,"workload")} · {reviews.length} {t.reviews}
              </span>
            </div>
          )}
        </div>
        {!adding && siteActive && <Btn onClick={() => setAdding(true)} v="p" sm>{t.addReview}</Btn>}
        {!siteActive && !isAdmin && <Tag color={C.danger}>{t.siteStoppedMsg}</Tag>}
      </div>
      {reviews.length === 0 && !adding && <p style={{ color:C.muted, textAlign:"center", padding:"30px 0", fontSize:15 }}>{t.noReviews}</p>}
      {reviews.map(r => <ReviewCard key={r.id} r={r} t={t} isAdmin={isAdmin} onDelete={() => handleDelete(r.id)} />)}
      {adding && <ReviewForm t={t} siteActive={siteActive} onSubmit={handleSubmit} onCancel={() => setAdding(false)} />}
    </div>
  );
}

function AdminLoginModal({ t, onLogin, onClose }) {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  const go = () => { if (u===ADMIN_USER && p===ADMIN_PASS) { onLogin(); onClose(); } else setErr(t.wrongCreds); };
  return (
    <Modal title={t.adminLogin} onClose={onClose}>
      <div style={{ display:"grid", gap:14 }}>
        <Inp placeholder={t.username} value={u} onChange={e => setU(e.target.value)} />
        <Inp placeholder={t.password} value={p} onChange={e => setP(e.target.value)} type="password" />
        {err && <div style={{ color:C.danger, fontSize:13 }}>{err}</div>}
        <Btn onClick={go} v="p">{t.login}</Btn>
      </div>
    </Modal>
  );
}

function AdminPanelModal({ t, siteActive, onToggle, onClose }) {
  return (
    <Modal title={t.adminPanel} onClose={onClose}>
      <div style={{ display:"grid", gap:16 }}>
        <div style={{ background:siteActive?C.success+"11":C.danger+"11", border:`1px solid ${siteActive?C.success:C.danger}33`,
          borderRadius:12, padding:"16px 20px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div>
            <div style={{ color:siteActive?C.success:C.danger, fontWeight:700, fontSize:15, marginBottom:4 }}>
              {siteActive ? "✅ "+t.siteActive : "⏸ "+t.siteStopped}
            </div>
            <div style={{ color:C.muted, fontSize:12 }}>
              {siteActive ? "כל המשתמשים יכולים לכתוב המלצות" : "אי אפשר לכתוב המלצות כרגע"}
            </div>
          </div>
          <Btn onClick={onToggle} v={siteActive?"d":"s"} sm>{siteActive?t.stopSite:t.resumeSite}</Btn>
        </div>
      </div>
    </Modal>
  );
}

function AppHeader({ t, lang, setLang, isAdmin, siteActive, onAdminClick, onPanelClick, onLogout, onHomeClick }) {
  return (
    <div style={{ background:C.surface+"ee", borderBottom:`1px solid ${C.border}`, backdropFilter:"blur(12px)", position:"sticky", top:0, zIndex:100, padding:"0 20px" }}>
      <div style={{ maxWidth:760, margin:"0 auto", display:"flex", justifyContent:"space-between", alignItems:"center", height:58 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, cursor:"pointer" }} onClick={onHomeClick}>
          <span style={{ fontSize:22, filter:`drop-shadow(0 0 8px ${C.accent})` }}>🎓</span>
          <span style={{ fontWeight:900, fontSize:18, color:C.accent, letterSpacing:-.5 }}>{t.appTitle}</span>
          {!siteActive && <Tag color={C.danger}>⏸</Tag>}
        </div>
        <div style={{ display:"flex", gap:8, alignItems:"center" }}>
          <button onClick={() => setLang(l => l==="he"?"en":"he")}
            style={{ background:C.accentG, border:`1px solid ${C.accent}44`, color:C.accent, borderRadius:20, padding:"5px 14px", fontSize:12, fontWeight:700, cursor:"pointer" }}>
            {lang==="he"?"EN":"עב"}
          </button>
          {isAdmin ? (
            <div style={{ display:"flex", gap:8 }}>
              <Btn onClick={onPanelClick} v="w" sm>⚙️ Admin</Btn>
              <Btn onClick={onLogout} v="g" sm>{t.logout}</Btn>
            </div>
          ) : (
            <Btn onClick={onAdminClick} v="g" sm>🔐</Btn>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main App ───────────────────────────────────────────────────────────────
export default function App() {
  const [lang, setLang] = useState("he");
  const t = T[lang];
  const dir = lang === "he" ? "rtl" : "ltr";

  const [isAdmin, setIsAdmin] = useState(false);
  const [siteActive, setSiteActive] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [unis, setUnis] = useState([]);
  const [loading, setLoading] = useState(true);

  // Navigation state
  const [uniId, setUniId] = useState(null);
  const [tab, setTab] = useState(null);
  const [facId, setFacId] = useState(null);
  const [deptId, setDeptId] = useState(null);
  const [courseId, setCourseId] = useState(null);
  const [lecId, setLecId] = useState(null);

  // Modal state — stored as strings, inputs stored separately to avoid remount
  const [modal, setModal] = useState(null);
  const [fName, setFName] = useState("");
  const [fCode, setFCode] = useState("");

  const loadUnis = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db,"universities"));
      const list = [];
      for (const uDoc of snap.docs) {
        const uData = { id:uDoc.id, ...uDoc.data(), faculties:[], generalCourses:[] };
        const fSnap = await getDocs(collection(db,"universities",uDoc.id,"faculties"));
        for (const fDoc of fSnap.docs) {
          const fData = { id:fDoc.id, ...fDoc.data(), departments:[] };
          const dSnap = await getDocs(collection(db,"universities",uDoc.id,"faculties",fDoc.id,"departments"));
          for (const dDoc of dSnap.docs) {
            const dData = { id:dDoc.id, ...dDoc.data(), mandatoryCourses:[], electiveCourses:[] };
            const mcSnap = await getDocs(collection(db,"universities",uDoc.id,"faculties",fDoc.id,"departments",dDoc.id,"mandatoryCourses"));
            for (const cDoc of mcSnap.docs) {
              const cData = { id:cDoc.id, ...cDoc.data(), lecturers:[] };
              const lSnap = await getDocs(collection(db,"universities",uDoc.id,"faculties",fDoc.id,"departments",dDoc.id,"mandatoryCourses",cDoc.id,"lecturers"));
              cData.lecturers = lSnap.docs.map(l => ({ id:l.id, ...l.data() }));
              dData.mandatoryCourses.push(cData);
            }
            const ecSnap = await getDocs(collection(db,"universities",uDoc.id,"faculties",fDoc.id,"departments",dDoc.id,"electiveCourses"));
            dData.electiveCourses = ecSnap.docs.map(e => ({ id:e.id, ...e.data() }));
            fData.departments.push(dData);
          }
          uData.faculties.push(fData);
        }
        const gcSnap = await getDocs(collection(db,"universities",uDoc.id,"generalCourses"));
        uData.generalCourses = gcSnap.docs.map(g => ({ id:g.id, ...g.data() }));
        list.push(uData);
      }
      setUnis(list);
    } catch(e) { console.error(e); }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadUnis();
    getDoc(doc(db,"config","site")).then(d => { if (d.exists()) setSiteActive(d.data().active !== false); });
  }, [loadUnis]);

  const toggleSite = async () => { const n=!siteActive; setSiteActive(n); await setDoc(doc(db,"config","site"),{active:n}); };

  const uni = unis.find(u => u.id===uniId);
  const fac = uni?.faculties.find(f => f.id===facId);
  const dept = fac?.departments.find(d => d.id===deptId);
  const mc = dept?.mandatoryCourses.find(c => c.id===courseId);
  const ec = dept?.electiveCourses.find(c => c.id===courseId);
  const gc = uni?.generalCourses.find(c => c.id===courseId);
  const lec = mc?.lecturers.find(l => l.id===lecId);

  const go = u => {
    if ("uniId" in u) { setUniId(u.uniId); setTab(null); setFacId(null); setDeptId(null); setCourseId(null); setLecId(null); }
    if ("tab" in u) { setTab(u.tab); setFacId(null); setDeptId(null); setCourseId(null); setLecId(null); }
    if ("facId" in u) { setFacId(u.facId); setDeptId(null); setCourseId(null); setLecId(null); }
    if ("deptId" in u) { setDeptId(u.deptId); setCourseId(null); setLecId(null); }
    if ("courseId" in u) { setCourseId(u.courseId); setLecId(null); }
    if ("lecId" in u) setLecId(u.lecId);
  };

  const goHome = () => { setUniId(null); setTab(null); setFacId(null); setDeptId(null); setCourseId(null); setLecId(null); };

  const closeModal = () => { setModal(null); setFName(""); setFCode(""); };

  // ── Mutations ──
  const mutations = {
    addUni:  async () => { if(!fName)return; await addDoc(collection(db,"universities"),{name:fName}); closeModal(); await loadUnis(); },
    addFac:  async () => { if(!fName)return; await addDoc(collection(db,"universities",uniId,"faculties"),{name:fName}); closeModal(); await loadUnis(); },
    addDept: async () => { if(!fName)return; await addDoc(collection(db,"universities",uniId,"faculties",facId,"departments"),{name:fName}); closeModal(); await loadUnis(); },
    addMC:   async () => { if(!fName||!fCode)return; await addDoc(collection(db,"universities",uniId,"faculties",facId,"departments",deptId,"mandatoryCourses"),{name:fName,code:fCode}); closeModal(); await loadUnis(); },
    addEC:   async () => { if(!fName||!fCode)return; await addDoc(collection(db,"universities",uniId,"faculties",facId,"departments",deptId,"electiveCourses"),{name:fName,code:fCode}); closeModal(); await loadUnis(); },
    addGC:   async () => { if(!fName||!fCode)return; await addDoc(collection(db,"universities",uniId,"generalCourses"),{name:fName,code:fCode}); closeModal(); await loadUnis(); },
    addLec:  async () => { if(!fName)return; await addDoc(collection(db,"universities",uniId,"faculties",facId,"departments",deptId,"mandatoryCourses",courseId,"lecturers"),{name:fName}); closeModal(); await loadUnis(); },
    delUni:  async (id) => { await deleteDoc(doc(db,"universities",id)); await loadUnis(); },
    delFac:  async (id) => { await deleteDoc(doc(db,"universities",uniId,"faculties",id)); await loadUnis(); },
    delDept: async (id) => { await deleteDoc(doc(db,"universities",uniId,"faculties",facId,"departments",id)); await loadUnis(); },
  };

  const wrap = {
    minHeight:"100vh", background:C.bg, color:C.text,
    fontFamily:"'Heebo','Segoe UI',Tahoma,sans-serif", direction:dir,
    backgroundImage:`radial-gradient(ellipse at 15% 15%,${C.accent}07 0%,transparent 50%),radial-gradient(ellipse at 85% 85%,#0044ff07 0%,transparent 50%)`
  };
  const inner = { maxWidth:760, margin:"0 auto", padding:"36px 20px" };

  const crumbs = [
    { label:"🏠 "+t.home, action:goHome },
    uni && { label:uni.name, action:()=>go({uniId}) },
    tab && { label:tab==="mandatory"?t.mandatory:tab==="elective"?t.elective:t.general, action:()=>go({tab}) },
    (tab==="mandatory"||tab==="elective") && fac && { label:fac.name, action:()=>go({facId}) },
    dept && { label:dept.name, action:()=>go({deptId}) },
    (mc||ec||gc) && !lecId && { label:(mc||ec||gc).name, action:()=>go({courseId}) },
    lec && { label:lec.name, action:null },
  ].filter(Boolean);

  const headerProps = { t, lang, setLang, isAdmin, siteActive, onAdminClick:()=>setShowLogin(true), onPanelClick:()=>setShowPanel(true), onLogout:()=>setIsAdmin(false), onHomeClick:goHome };

  const Overlays = () => (
    <>
      {showLogin && <AdminLoginModal t={t} onLogin={()=>setIsAdmin(true)} onClose={()=>setShowLogin(false)} />}
      {showPanel && <AdminPanelModal t={t} siteActive={siteActive} onToggle={toggleSite} onClose={()=>setShowPanel(false)} />}

      {modal==="addUni" && (
        <ModalForm title={t.addUniversity} onClose={closeModal} onSubmit={mutations.addUni} addLabel={t.add} cancelLabel={t.cancel}>
          <Inp placeholder={t.uniName} value={fName} onChange={e=>setFName(e.target.value)} />
        </ModalForm>
      )}
      {modal==="addFac" && (
        <ModalForm title={t.addFaculty} onClose={closeModal} onSubmit={mutations.addFac} addLabel={t.add} cancelLabel={t.cancel}>
          <Inp placeholder={t.facultyName} value={fName} onChange={e=>setFName(e.target.value)} />
        </ModalForm>
      )}
      {modal==="addDept" && (
        <ModalForm title={t.addDept} onClose={closeModal} onSubmit={mutations.addDept} addLabel={t.add} cancelLabel={t.cancel}>
          <Inp placeholder={t.deptName} value={fName} onChange={e=>setFName(e.target.value)} />
        </ModalForm>
      )}
      {modal==="addMC" && (
        <ModalForm title={t.addCourse} onClose={closeModal} onSubmit={mutations.addMC} addLabel={t.add} cancelLabel={t.cancel}>
          <Inp placeholder={t.courseName} value={fName} onChange={e=>setFName(e.target.value)} />
          <Inp placeholder={t.courseCode} value={fCode} onChange={e=>setFCode(e.target.value)} />
        </ModalForm>
      )}
      {modal==="addEC" && (
        <ModalForm title={t.addCourse} onClose={closeModal} onSubmit={mutations.addEC} addLabel={t.add} cancelLabel={t.cancel}>
          <Inp placeholder={t.courseName} value={fName} onChange={e=>setFName(e.target.value)} />
          <Inp placeholder={t.courseCode} value={fCode} onChange={e=>setFCode(e.target.value)} />
        </ModalForm>
      )}
      {modal==="addGC" && (
        <ModalForm title={t.addCourse} onClose={closeModal} onSubmit={mutations.addGC} addLabel={t.add} cancelLabel={t.cancel}>
          <Inp placeholder={t.courseName} value={fName} onChange={e=>setFName(e.target.value)} />
          <Inp placeholder={t.courseCode} value={fCode} onChange={e=>setFCode(e.target.value)} />
        </ModalForm>
      )}
      {modal==="addLec" && (
        <ModalForm title={t.addLecturer} onClose={closeModal} onSubmit={mutations.addLec} addLabel={t.add} cancelLabel={t.cancel}>
          <Inp placeholder={t.lecturerName} value={fName} onChange={e=>setFName(e.target.value)} />
        </ModalForm>
      )}
    </>
  );

  if (loading) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={{ textAlign:"center", padding:"80px 20px", color:C.muted }}>
        <div style={{ fontSize:48, marginBottom:16 }}>⏳</div>
        <p>{t.loading}</p>
      </div>
      <Overlays />
    </div>
  );

  // ── HOME ──
  if (!uniId) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <div style={{ textAlign:"center", marginBottom:52, paddingTop:10 }}>
          <div style={{ fontSize:64, marginBottom:16, filter:`drop-shadow(0 0 40px ${C.accent})` }}>🎓</div>
          <h1 style={{ fontSize:36, fontWeight:900, margin:"0 0 10px",
            background:`linear-gradient(135deg,${C.accent},#ffffff)`, WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>{t.appTitle}</h1>
          <p style={{ color:C.muted, fontSize:15, margin:0 }}>{t.appSubtitle}</p>
        </div>
        <div style={{ display:"grid", gap:14, marginBottom:24 }}>
          {unis.map(u => <NavCard key={u.id} label={u.name} icon="🏛️" onClick={()=>go({uniId:u.id})} meta={`${u.faculties.length} ${t.faculties}`} isAdmin={isAdmin} onDelete={()=>mutations.delUni(u.id)} />)}
          {unis.length===0 && <div style={{ color:C.muted, textAlign:"center", padding:30, border:`1px dashed ${C.border}`, borderRadius:16 }}>{t.noItems}</div>}
        </div>
        {isAdmin && <div style={{ textAlign:"center" }}><Btn onClick={()=>setModal("addUni")} v="p">{t.addUniversity}</Btn></div>}
      </div>
      <Overlays />
    </div>
  );

  // ── UNI TABS ──
  if (!tab) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <h2 style={{ color:C.text, marginBottom:28, fontSize:24, fontWeight:800 }}>{uni.name}</h2>
        <div style={{ display:"grid", gap:14, marginBottom:24 }}>
          <NavCard label={t.mandatory} icon="📚" onClick={()=>go({tab:"mandatory"})} meta={t.mandatoryDesc} />
          <NavCard label={t.elective} icon="🔬" onClick={()=>go({tab:"elective"})} meta={t.electiveDesc} />
          <NavCard label={t.general} icon="🌐" onClick={()=>go({tab:"general"})} meta={`${uni.generalCourses?.length||0} ${t.courses}`} />
        </div>
        {isAdmin && <Btn onClick={()=>setModal("addFac")} v="p" sm>{t.addFaculty}</Btn>}
      </div>
      <Overlays />
    </div>
  );

  // ── GENERAL LIST ──
  if (tab==="general" && !courseId) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
          <h2 style={{ color:C.text, margin:0, fontSize:22, fontWeight:800 }}>{t.general}</h2>
          <Btn onClick={()=>setModal("addGC")} v="p" sm>{t.addCourse}</Btn>
        </div>
        <div style={{ display:"grid", gap:12 }}>
          {(uni.generalCourses||[]).map(c => <NavCard key={c.id} label={c.name} icon="📖" onClick={()=>go({courseId:c.id})} meta={c.code} />)}
          {(uni.generalCourses||[]).length===0 && <div style={{ color:C.muted, textAlign:"center", padding:30 }}>{t.noItems}</div>}
        </div>
      </div>
      <Overlays />
    </div>
  );

  // ── GENERAL COURSE REVIEWS ──
  if (tab==="general" && courseId && gc) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <Tag color={C.muted}>{gc.code}</Tag>
        <h2 style={{ color:C.text, margin:"10px 0 24px", fontSize:24, fontWeight:800 }}>{gc.name}</h2>
        <ReviewsSection rKey={`course_${gc.id}`} t={t} isAdmin={isAdmin} siteActive={siteActive} />
      </div>
      <Overlays />
    </div>
  );

  // ── FACULTY SELECT ──
  if (!facId) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <h2 style={{ color:C.text, marginBottom:24, fontSize:22, fontWeight:800 }}>{t.selectFaculty}</h2>
        <div style={{ display:"grid", gap:12 }}>
          {uni.faculties.map(f => <NavCard key={f.id} label={f.name} icon="🏫" onClick={()=>go({facId:f.id})} meta={`${f.departments.length} ${t.departments}`} isAdmin={isAdmin} onDelete={()=>mutations.delFac(f.id)} />)}
          {uni.faculties.length===0 && <div style={{ color:C.muted, textAlign:"center", padding:30 }}>{t.noItems}</div>}
        </div>
      </div>
      <Overlays />
    </div>
  );

  // ── DEPT SELECT ──
  if (!deptId) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
          <h2 style={{ color:C.text, margin:0, fontSize:22, fontWeight:800 }}>{t.selectDept}</h2>
          {isAdmin && <Btn onClick={()=>setModal("addDept")} v="p" sm>{t.addDept}</Btn>}
        </div>
        <div style={{ display:"grid", gap:12 }}>
          {fac.departments.map(d => {
            const cnt = tab==="mandatory" ? d.mandatoryCourses.length : d.electiveCourses.length;
            return <NavCard key={d.id} label={d.name} icon="📁" onClick={()=>go({deptId:d.id})} meta={`${cnt} ${t.courses}`} isAdmin={isAdmin} onDelete={()=>mutations.delDept(d.id)} />;
          })}
        </div>
      </div>
      <Overlays />
    </div>
  );

  // ── ELECTIVE LIST ──
  if (tab==="elective" && !courseId) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
          <h2 style={{ color:C.text, margin:0, fontSize:22, fontWeight:800 }}>{t.elective}</h2>
          <Btn onClick={()=>setModal("addEC")} v="p" sm>{t.addCourse}</Btn>
        </div>
        <div style={{ display:"grid", gap:12 }}>
          {dept.electiveCourses.map(c => <NavCard key={c.id} label={c.name} icon="🔍" onClick={()=>go({courseId:c.id})} meta={c.code} />)}
          {dept.electiveCourses.length===0 && <div style={{ color:C.muted, textAlign:"center", padding:30 }}>{t.noItems}</div>}
        </div>
      </div>
      <Overlays />
    </div>
  );

  // ── ELECTIVE COURSE REVIEWS ──
  if (tab==="elective" && courseId && ec) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <Tag color={C.muted}>{ec.code}</Tag>
        <h2 style={{ color:C.text, margin:"10px 0 24px", fontSize:24, fontWeight:800 }}>{ec.name}</h2>
        <ReviewsSection rKey={`course_${ec.id}`} t={t} isAdmin={isAdmin} siteActive={siteActive} />
      </div>
      <Overlays />
    </div>
  );

  // ── MANDATORY LIST ──
  if (tab==="mandatory" && !courseId) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
          <h2 style={{ color:C.text, margin:0, fontSize:22, fontWeight:800 }}>{t.mandatory}</h2>
          <Btn onClick={()=>setModal("addMC")} v="p" sm>{t.addCourse}</Btn>
        </div>
        <div style={{ display:"grid", gap:12 }}>
          {dept.mandatoryCourses.map(c => <NavCard key={c.id} label={c.name} icon="📗" onClick={()=>go({courseId:c.id})} meta={`${c.code} · ${c.lecturers.length} ${t.lecturers}`} />)}
          {dept.mandatoryCourses.length===0 && <div style={{ color:C.muted, textAlign:"center", padding:30 }}>{t.noItems}</div>}
        </div>
      </div>
      <Overlays />
    </div>
  );

  // ── LECTURER LIST ──
  if (tab==="mandatory" && courseId && mc && !lecId) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <Tag color={C.muted}>{mc.code}</Tag>
        <h2 style={{ color:C.text, margin:"10px 0 24px", fontSize:24, fontWeight:800 }}>{mc.name}</h2>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <h3 style={{ color:C.accent, margin:0, fontSize:15 }}>{t.selectLecturer}</h3>
          <Btn onClick={()=>setModal("addLec")} v="p" sm>{t.addLecturer}</Btn>
        </div>
        <div style={{ display:"grid", gap:12 }}>
          {mc.lecturers.map(l => <NavCard key={l.id} label={l.name} icon="👨‍🏫" onClick={()=>go({lecId:l.id})} />)}
          {mc.lecturers.length===0 && <div style={{ color:C.muted, textAlign:"center", padding:30 }}>{t.noItems}</div>}
        </div>
      </div>
      <Overlays />
    </div>
  );

  // ── LECTURER REVIEWS ──
  if (lecId && lec) return (
    <div style={wrap}>
      <AppHeader {...headerProps} />
      <div style={inner}>
        <Crumbs items={crumbs} />
        <div style={{ background:`linear-gradient(135deg,${C.card},${C.surface})`, border:`1px solid ${C.border}`,
          borderRadius:18, padding:"24px 28px", marginBottom:28, boxShadow:`0 0 40px ${C.accentG}` }}>
          <div style={{ fontSize:40, marginBottom:10 }}>👨‍🏫</div>
          <h2 style={{ color:C.text, margin:"0 0 6px", fontSize:24, fontWeight:800 }}>{lec.name}</h2>
          <p style={{ color:C.muted, margin:0, fontSize:13 }}>{mc.name} · <Tag color={C.muted}>{mc.code}</Tag></p>
        </div>
        <ReviewsSection rKey={`lec_${lec.id}_${courseId.replace(/-/g,"_")}`} t={t} isAdmin={isAdmin} siteActive={siteActive} />
      </div>
      <Overlays />
    </div>
  );

  return <div style={wrap}><AppHeader {...headerProps} /><div style={{ padding:60, textAlign:"center", color:C.muted }}>404</div></div>;
}
