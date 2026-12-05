import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import ChatTab from '../components/ChatTab.jsx';
import HistoryTab from '../components/HistoryTab.jsx';
import QuestionsTab from '../components/QuestionsTab.jsx';
import Sidebar from '../components/Sidebar.jsx';
import SummaryTab from '../components/SummaryTab.jsx';
import { useToast } from '../components/Toast.jsx';

const TABS = [
  ['chat', 'Chat'],
  ['questions', 'Practice'],
  ['summary', 'Summaries'],
  ['history', 'Saved'],
];

// Remember the last document and tab between visits.
const read = (key, fallback) => {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: ignore */
  }
};

export default function Dashboard() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(() => read('sp_doc', null));
  const [tab, setTab] = useState(() => read('sp_tab', 'chat'));
  const [menuOpen, setMenuOpen] = useState(false);

  const loadDocs = useCallback(async () => {
    try {
      const r = await api.get('/docs');
      setDocs(r.data.docs);
      setActiveId((cur) => (r.data.docs.some((d) => d._id === cur) ? cur : r.data.docs[0]?._id || null));
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  useEffect(() => {
    if (activeId) write('sp_doc', activeId);
  }, [activeId]);
  useEffect(() => write('sp_tab', tab), [tab]);

  // Close the document drawer with Escape.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const active = docs.find((d) => d._id === activeId) || null;
  const currentTab = TABS.some(([id]) => id === tab) ? tab : 'chat';

  const onAdded = (doc) => {
    setDocs((d) => [doc, ...d]);
    setActiveId(doc._id);
    setTab('chat');
    setMenuOpen(false);
  };

  const onDeleted = (id) => {
    const next = docs.filter((d) => d._id !== id);
    setDocs(next);
    if (id === activeId) setActiveId(next[0]?._id || null);
    toast('Document deleted.');
  };

  return (
    <div className="shell">
      <header className="topbar">
        <button className="icon-btn menu-btn" onClick={() => setMenuOpen((o) => !o)} aria-label="Show documents" aria-expanded={menuOpen}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <span className="brand-mark small">StudyPilot</span>
        <span className="spacer" />
        <span className="avatar" aria-hidden="true">{user.username.charAt(0).toUpperCase()}</span>
        <span className="who">{user.username}</span>
        <button className="btn ghost sm" onClick={logout}>Sign out</button>
      </header>

      <div className="body">
        {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
        <Sidebar
          open={menuOpen}
          loading={loading}
          docs={docs}
          activeId={activeId}
          onSelect={(id) => {
            setActiveId(id);
            setMenuOpen(false);
          }}
          onAdded={onAdded}
          onDeleted={onDeleted}
        />

        <main className="main">
          {!loading && !active ? (
            <div className="empty">
              <h2>Start with a document</h2>
              <p className="muted">Everything here works from your own material.</p>
              <ol>
                <li>Add a PDF or a web page from the Documents panel.</li>
                <li>Ask questions and see the passages each answer came from.</li>
                <li>Generate practice questions and summaries to revise.</li>
              </ol>
              <button className="btn primary menu-only" onClick={() => setMenuOpen(true)}>Open documents</button>
            </div>
          ) : !active ? (
            <div className="skeleton block tall" aria-hidden="true" />
          ) : (
            <>
              <div className="doc-head">
                <h2>{active.name}</h2>
                <p className="muted">
                  {active.type === 'pdf' ? 'PDF' : 'Web page'} · {active.chunkCount} passages
                  {active.type === 'url' && active.source ? ` · ${new URL(active.source).hostname}` : ''}
                </p>
              </div>

              <nav className="tabs" role="tablist" aria-label="Sections">
                {TABS.map(([id, label]) => (
                  <button key={id} role="tab" aria-selected={currentTab === id} className={currentTab === id ? 'on' : ''} onClick={() => setTab(id)}>
                    {label}
                  </button>
                ))}
              </nav>

              <div className="panel">
                {currentTab === 'chat' && <ChatTab key={active._id} doc={active} />}
                {currentTab === 'questions' && <QuestionsTab doc={active} />}
                {currentTab === 'summary' && <SummaryTab doc={active} />}
                {currentTab === 'history' && <HistoryTab />}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}



// import { useCallback, useEffect, useState } from 'react';
// import api from '../api.js';
// import { useAuth } from '../AuthContext.jsx';
// import Sidebar from '../components/Sidebar.jsx';
// import ChatTab from '../components/ChatTab.jsx';
// import QuestionsTab from '../components/QuestionsTab.jsx';
// import SummaryTab from '../components/SummaryTab.jsx';
// import HistoryTab from '../components/HistoryTab.jsx';

// const TABS = [
//   ['chat', 'Chat'],
//   ['questions', 'Practice questions'],
//   ['summary', 'Summaries'],
//   ['history', 'Saved'],
// ];

// export default function Dashboard() {
//   const { user, logout } = useAuth();
//   const [docs, setDocs] = useState([]);
//   const [activeId, setActiveId] = useState(null);
//   const [tab, setTab] = useState('chat');
//   const [menuOpen, setMenuOpen] = useState(false);

//   const loadDocs = useCallback(async () => {
//     const r = await api.get('/docs');
//     setDocs(r.data.docs);
//     return r.data.docs;
//   }, []);

//   useEffect(() => {
//     loadDocs().then((list) => list.length && setActiveId((cur) => cur || list[0]._id));
//   }, [loadDocs]);

//   const active = docs.find((d) => d._id === activeId) || null;

//   const onAdded = (doc) => {
//     setDocs((d) => [doc, ...d]);
//     setActiveId(doc._id);
//     setTab('chat');
//     setMenuOpen(false);
//   };
//   const onDeleted = (id) => {
//     setDocs((d) => {
//       const next = d.filter((x) => x._id !== id);
//       if (id === activeId) setActiveId(next[0]?._id || null);
//       return next;
//     });
//   };

//   return (
//     <div className="shell">
//       <header className="topbar">
//         <button className="btn ghost menu-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen}>Documents</button>
//         <span className="brand-mark small">StudyPilot</span>
//         <span className="spacer" />
//         <span className="who">{user.username}</span>
//         <button className="btn ghost" onClick={logout}>Sign out</button>
//       </header>

//       <div className="body">
//         <Sidebar
//           open={menuOpen}
//           docs={docs}
//           activeId={activeId}
//           onSelect={(id) => { setActiveId(id); setMenuOpen(false); }}
//           onAdded={onAdded}
//           onDeleted={onDeleted}
//         />

//         <main className="main">
//           {!active ? (
//             <div className="empty">
//               <h2>Start with a document</h2>
//               <p>Upload a PDF or paste a web link in the sidebar. Once it is added you can chat with it, generate practice questions and write summaries.</p>
//             </div>
//           ) : (
//             <>
//               <div className="doc-title">
//                 <h2>{active.name}</h2>
//                 <span className="muted">{active.type === 'pdf' ? 'PDF' : 'Web page'} · {active.chunkCount} passages</span>
//               </div>
//               <nav className="tabs" role="tablist">
//                 {TABS.map(([id, label]) => (
//                   <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
//                 ))}
//               </nav>
//               <div className="panel">
//                 {tab === 'chat' && <ChatTab key={active._id} doc={active} />}
//                 {tab === 'questions' && <QuestionsTab doc={active} />}
//                 {tab === 'summary' && <SummaryTab doc={active} />}
//                 {tab === 'history' && <HistoryTab />}
//               </div>
//             </>
//           )}
//         </main>
//       </div>
//     </div>
//   );
// }
