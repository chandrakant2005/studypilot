import { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import api, { errorMessage } from '../api.js';
import { downloadText, questionsToText } from '../download.js';
import QuestionsView from './QuestionsView.jsx';
import { useToast } from './Toast.jsx';

export default function HistoryTab() {
  const toast = useToast();
  const [kind, setKind] = useState('questions');
  const [items, setItems] = useState(null);
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setItems(null);
    setConfirmAll(false);
    api
      .get('/generate', { params: { type: kind } })
      .then((r) => !cancelled && setItems(r.data.items))
      .catch((err) => {
        if (!cancelled) {
          setItems([]);
          toast(errorMessage(err), 'error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [kind, toast]);

  const removeOne = async (id) => {
    try {
      await api.delete(`/generate/${id}`);
      setItems((l) => l.filter((x) => x._id !== id));
      toast('Deleted.');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  };

  const removeAll = async () => {
    try {
      await api.delete('/generate', { params: { type: kind } });
      setItems([]);
      toast('All deleted.');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setConfirmAll(false);
    }
  };

  const label = (g) =>
    g.type === 'questions' ? `${g.params.type} · ${g.params.difficulty} · ${g.params.count}` : g.params.format;

  return (
    <div className="stack">
      <div className="row between">
        <div className="seg" role="tablist" aria-label="Saved items">
          <button role="tab" aria-selected={kind === 'questions'} className={kind === 'questions' ? 'on' : ''} onClick={() => setKind('questions')}>Question sets</button>
          <button role="tab" aria-selected={kind === 'summary'} className={kind === 'summary' ? 'on' : ''} onClick={() => setKind('summary')}>Summaries</button>
        </div>
        {items?.length > 0 &&
          (confirmAll ? (
            <span className="confirm">
              <button className="btn danger sm" onClick={removeAll}>Delete all</button>
              <button className="btn ghost sm" onClick={() => setConfirmAll(false)}>Keep</button>
            </span>
          ) : (
            <button className="btn danger sm" onClick={() => setConfirmAll(true)}>Delete all</button>
          ))}
      </div>

      {items === null && (
        <div className="stack" aria-hidden="true">
          <div className="skeleton block" /><div className="skeleton block" />
        </div>
      )}
      {items?.length === 0 && (
        <p className="muted">Nothing saved yet. Questions and summaries you generate are kept here automatically.</p>
      )}

      {items?.map((g) => (
        <details key={g._id} className="saved">
          <summary>
            <span className="saved-title">{g.docName}</span>
            <span className="muted">{label(g)} · {new Date(g.createdAt).toLocaleString()}</span>
          </summary>
          {g.type === 'questions' ? (
            <QuestionsView items={g.output} />
          ) : (
            <article className="prose"><ReactMarkdown>{g.output}</ReactMarkdown></article>
          )}
          <div className="row">
            <button className="btn" onClick={() => downloadText(`${g.docName}-${g.type}.txt`, g.type === 'questions' ? questionsToText(g.output) : g.output)}>Download</button>
            <button className="btn danger" onClick={() => removeOne(g._id)}>Delete</button>
          </div>
        </details>
      ))}
    </div>
  );
}



// import { useEffect, useState } from 'react';
// import ReactMarkdown from 'react-markdown';
// import api, { errorMessage } from '../api.js';
// import { downloadText, questionsToText } from '../download.js';
// import QuestionsView from './QuestionsView.jsx';

// export default function HistoryTab() {
//   const [kind, setKind] = useState('questions');
//   const [items, setItems] = useState(null);
//   const [error, setError] = useState('');

//   const load = async (k) => {
//     setItems(null);
//     try {
//       const r = await api.get('/generate', { params: { type: k } });
//       setItems(r.data.items);
//     } catch (err) {
//       setError(errorMessage(err));
//     }
//   };
//   useEffect(() => { load(kind); }, [kind]);

//   const removeOne = async (id) => {
//     await api.delete(`/generate/${id}`);
//     setItems((l) => l.filter((x) => x._id !== id));
//   };
//   const removeAll = async () => {
//     if (!window.confirm(`Delete all saved ${kind === 'questions' ? 'question sets' : 'summaries'}?`)) return;
//     await api.delete('/generate', { params: { type: kind } });
//     setItems([]);
//   };

//   const label = (g) =>
//     g.type === 'questions'
//       ? `${g.params.type} · ${g.params.difficulty} · ${g.params.count}`
//       : g.params.format;

//   return (
//     <div className="stack">
//       <div className="row">
//         <div className="seg">
//           <button className={kind === 'questions' ? 'on' : ''} onClick={() => setKind('questions')}>Question sets</button>
//           <button className={kind === 'summary' ? 'on' : ''} onClick={() => setKind('summary')}>Summaries</button>
//         </div>
//         {items?.length > 0 && <button className="btn danger" onClick={removeAll}>Delete all</button>}
//       </div>
//       {error && <p className="error" role="alert">{error}</p>}
//       {items === null && !error && <p className="muted">Loading…</p>}
//       {items?.length === 0 && <p className="muted">Nothing saved yet. Questions and summaries you generate appear here.</p>}
//       {items?.map((g) => (
//         <details key={g._id} className="saved">
//           <summary>{g.docName} — {label(g)} <span className="muted">{new Date(g.createdAt).toLocaleString()}</span></summary>
//           {g.type === 'questions' ? <QuestionsView items={g.output} /> : <article className="prose"><ReactMarkdown>{g.output}</ReactMarkdown></article>}
//           <div className="row">
//             <button className="btn" onClick={() => downloadText(`${g.docName}-${g.type}.txt`, g.type === 'questions' ? questionsToText(g.output) : g.output)}>Download</button>
//             <button className="btn danger" onClick={() => removeOne(g._id)}>Delete</button>
//           </div>
//         </details>
//       ))}
//     </div>
//   );
// }
