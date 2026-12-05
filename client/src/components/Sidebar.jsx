import { useRef, useState } from 'react';
import api, { errorMessage } from '../api.js';
import { useToast } from './Toast.jsx';

export default function Sidebar({ open, loading, docs, activeId, onSelect, onAdded, onDeleted }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(null); // { label, pct? }
  const [over, setOver] = useState(false);
  const [confirmId, setConfirmId] = useState(null);

  const uploadFile = async (file) => {
    if (!file || busy) return;
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) return toast('Only PDF files are supported.', 'error');
    if (file.size > 10 * 1024 * 1024) return toast('That file is over 10 MB.', 'error');

    setBusy({ label: 'Uploading…', pct: 0 });
    try {
      const form = new FormData();
      form.append('file', file);
      const r = await api.post('/docs/pdf', form, {
        onUploadProgress: (e) => {
          const pct = e.total ? Math.round((e.loaded / e.total) * 100) : null;
          setBusy(
            pct === null || pct >= 100
              ? { label: 'Reading and indexing. This can take a minute…' }
              : { label: 'Uploading…', pct }
          );
        },
      });
      onAdded(r.data.doc);
      toast(`“${r.data.doc.name}” is ready.`, 'success');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addUrl = async (e) => {
    e.preventDefault();
    if (!url.trim() || busy) return;
    setBusy({ label: 'Fetching and indexing the page…' });
    try {
      const r = await api.post('/docs/url', { url: url.trim() });
      onAdded(r.data.doc);
      setUrl('');
      toast(`“${r.data.doc.name}” is ready.`, 'success');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/docs/${id}`);
      onDeleted(id);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setConfirmId(null);
    }
  };

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Documents">
      <section className="stack">
        <h3>Add a PDF</h3>
        <div
          className={`drop ${over ? 'over' : ''} ${busy ? 'busy' : ''}`}
          onDragOver={(e) => { e.preventDefault(); if (!busy) setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); uploadFile(e.dataTransfer.files?.[0]); }}
        >
          <input ref={fileRef} type="file" accept="application/pdf" className="sr-only" tabIndex={-1} onChange={(e) => uploadFile(e.target.files?.[0])} />
          <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={!!busy}>Choose a PDF</button>
          <span className="muted">or drop it here · up to 10 MB</span>
        </div>
      </section>

      <section className="stack">
        <h3>Add a web page</h3>
        <form onSubmit={addUrl} className="stack">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" disabled={!!busy} aria-label="Web page address" />
          <button className="btn" disabled={!!busy || !url.trim()}>Add page</button>
        </form>
      </section>

      {busy && (
        <div className="notice" role="status">
          <span className="spinner" aria-hidden="true" />
          {busy.label}
          {busy.pct != null && (
            <div className="bar" aria-hidden="true"><span style={{ width: `${busy.pct}%` }} /></div>
          )}
        </div>
      )}

      <section className="stack">
        <h3>Your documents</h3>
        {loading && (
          <>
            <div className="skeleton line" /> <div className="skeleton line" /> <div className="skeleton line" />
          </>
        )}
        {!loading && docs.length === 0 && <p className="muted">Nothing here yet. Add a PDF or a page above.</p>}
        <ul className="doclist">
          {docs.map((d) => (
            <li key={d._id} className={d._id === activeId ? 'active' : ''}>
              <button className="doc-btn" onClick={() => onSelect(d._id)} aria-current={d._id === activeId}>
                <span className="doc-name">{d.name}</span>
                <span className="muted">{d.type === 'pdf' ? 'PDF' : 'Web page'}</span>
              </button>
              {confirmId === d._id ? (
                <span className="confirm">
                  <button className="btn danger sm" onClick={() => remove(d._id)}>Delete</button>
                  <button className="btn ghost sm" onClick={() => setConfirmId(null)}>Keep</button>
                </span>
              ) : (
                <button className="btn ghost sm" onClick={() => setConfirmId(d._id)} aria-label={`Delete ${d.name}`}>Delete</button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}



// import { useRef, useState } from 'react';
// import api, { errorMessage } from '../api.js';

// export default function Sidebar({ open, docs, activeId, onSelect, onAdded, onDeleted }) {
//   const fileRef = useRef(null);
//   const [url, setUrl] = useState('');
//   const [busy, setBusy] = useState('');
//   const [error, setError] = useState('');
//   const [confirmId, setConfirmId] = useState(null);

//   const uploadPdf = async (e) => {
//     const file = e.target.files?.[0];
//     if (!file) return;
//     setError('');
//     setBusy('Reading and indexing your PDF…');
//     try {
//       const form = new FormData();
//       form.append('file', file);
//       const r = await api.post('/docs/pdf', form);
//       onAdded(r.data.doc);
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setBusy('');
//       if (fileRef.current) fileRef.current.value = '';
//     }
//   };

//   const addUrl = async (e) => {
//     e.preventDefault();
//     if (!url.trim()) return;
//     setError('');
//     setBusy('Fetching and indexing the page…');
//     try {
//       const r = await api.post('/docs/url', { url });
//       onAdded(r.data.doc);
//       setUrl('');
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setBusy('');
//     }
//   };

//   const remove = async (id) => {
//     try {
//       await api.delete(`/docs/${id}`);
//       onDeleted(id);
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setConfirmId(null);
//     }
//   };

//   return (
//     <aside className={`sidebar ${open ? 'open' : ''}`}>
//       <section className="stack">
//         <h3>Add a PDF</h3>
//         <input ref={fileRef} type="file" accept="application/pdf" onChange={uploadPdf} disabled={!!busy} />
//       </section>

//       <section className="stack">
//         <h3>Add a web page</h3>
//         <form onSubmit={addUrl} className="stack">
//           <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" disabled={!!busy} />
//           <button className="btn" disabled={!!busy || !url.trim()}>Add page</button>
//         </form>
//       </section>

//       {busy && <p className="notice" role="status">{busy}</p>}
//       {error && <p className="error" role="alert">{error}</p>}

//       <section className="stack">
//         <h3>Your documents</h3>
//         {docs.length === 0 && <p className="muted">Nothing here yet.</p>}
//         <ul className="doclist">
//           {docs.map((d) => (
//             <li key={d._id} className={d._id === activeId ? 'active' : ''}>
//               <button className="doc-btn" onClick={() => onSelect(d._id)}>
//                 <span className="doc-name">{d.name}</span>
//                 <span className="muted">{d.type === 'pdf' ? 'PDF' : 'Web'}</span>
//               </button>
//               {confirmId === d._id ? (
//                 <span className="confirm">
//                   <button className="btn danger sm" onClick={() => remove(d._id)}>Delete</button>
//                   <button className="btn ghost sm" onClick={() => setConfirmId(null)}>Keep</button>
//                 </span>
//               ) : (
//                 <button className="btn ghost sm" onClick={() => setConfirmId(d._id)} aria-label={`Delete ${d.name}`}>Delete</button>
//               )}
//             </li>
//           ))}
//         </ul>
//       </section>
//     </aside>
//   );
// }
