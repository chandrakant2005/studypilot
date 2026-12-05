import { useState } from 'react';
import api, { errorMessage } from '../api.js';
import { downloadText, questionsToText } from '../download.js';
import QuestionsView from './QuestionsView.jsx';
import { useToast } from './Toast.jsx';

export default function QuestionsTab({ doc }) {
  const toast = useToast();
  const [type, setType] = useState('MCQs');
  const [difficulty, setDifficulty] = useState('Medium');
  const [count, setCount] = useState(5);
  const [items, setItems] = useState(null);
  const [runId, setRunId] = useState(0);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const r = await api.post('/generate/questions', { docId: doc._id, type, difficulty, count });
      setItems(r.data.generation.output);
      setRunId((n) => n + 1);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="card controls">
        <label>Type
          <select value={type} onChange={(e) => setType(e.target.value)} disabled={busy}>
            <option>MCQs</option><option>Short Answer</option><option>Long Answer</option>
          </select>
        </label>
        <label>Difficulty
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} disabled={busy}>
            <option>Easy</option><option>Medium</option><option>Hard</option>
          </select>
        </label>
        <label>How many
          <select value={count} onChange={(e) => setCount(Number(e.target.value))} disabled={busy}>
            {[3, 5, 8, 10].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <button className="btn primary" onClick={run} disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          {busy ? 'Writing questions…' : items ? 'Generate new set' : 'Generate questions'}
        </button>
      </div>

      {busy && (
        <div className="stack" aria-hidden="true">
          <div className="skeleton block" /><div className="skeleton block" /><div className="skeleton block" />
        </div>
      )}

      {!busy && items && (
        <>
          <QuestionsView key={runId} items={items} />
          <div>
            <button className="btn" onClick={() => downloadText(`${doc.name}-questions.txt`, questionsToText(items))}>Download as .txt</button>
          </div>
        </>
      )}
    </div>
  );
}


// import { useState } from 'react';
// import api, { errorMessage } from '../api.js';
// import { downloadText, questionsToText } from '../download.js';
// import QuestionsView from './QuestionsView.jsx';

// export default function QuestionsTab({ doc }) {
//   const [type, setType] = useState('MCQs');
//   const [difficulty, setDifficulty] = useState('Medium');
//   const [count, setCount] = useState(5);
//   const [items, setItems] = useState(null);
//   const [runId, setRunId] = useState(0);
//   const [busy, setBusy] = useState(false);
//   const [error, setError] = useState('');

//   const run = async () => {
//     setBusy(true);
//     setError('');
//     setItems(null);
//     try {
//       const r = await api.post('/generate/questions', { docId: doc._id, type, difficulty, count });
//       setItems(r.data.generation.output);
//       setRunId((n) => n + 1);
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setBusy(false);
//     }
//   };

//   return (
//     <div className="stack">
//       <div className="row">
//         <label>Type
//           <select value={type} onChange={(e) => setType(e.target.value)}>
//             <option>MCQs</option><option>Short Answer</option><option>Long Answer</option>
//           </select>
//         </label>
//         <label>Difficulty
//           <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
//             <option>Easy</option><option>Medium</option><option>Hard</option>
//           </select>
//         </label>
//         <label>How many
//           <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
//             {[3, 5, 8, 10].map((n) => <option key={n}>{n}</option>)}
//           </select>
//         </label>
//         <button className="btn primary" onClick={run} disabled={busy}>{busy ? 'Writing questions…' : 'Generate questions'}</button>
//       </div>

//       {error && <p className="error" role="alert">{error}</p>}
//       {items && (
//         <>
//           <QuestionsView key={runId} items={items} />
//           <button className="btn" onClick={() => downloadText(`${doc.name}-questions.txt`, questionsToText(items))}>Download as .txt</button>
//         </>
//       )}
//     </div>
//   );
// }
