import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import api, { errorMessage } from '../api.js';
import { downloadText } from '../download.js';
import { useToast } from './Toast.jsx';

const FORMATS = ['Short Summary', 'Detailed Summary', 'Bullet-Point Notes'];

export default function SummaryTab({ doc }) {
  const toast = useToast();
  const [format, setFormat] = useState(FORMATS[0]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const r = await api.post('/generate/summary', { docId: doc._id, format });
      setText(r.data.generation.output);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied to clipboard.', 'success');
    } catch {
      toast('Could not copy. Select the text and copy it instead.', 'error');
    }
  };

  return (
    <div className="stack">
      <div className="card controls">
        <div className="seg" role="radiogroup" aria-label="Summary format">
          {FORMATS.map((f) => (
            <button key={f} role="radio" aria-checked={format === f} className={format === f ? 'on' : ''} onClick={() => setFormat(f)} disabled={busy}>
              {f}
            </button>
          ))}
        </div>
        <button className="btn primary" onClick={run} disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          {busy ? 'Writing…' : text ? 'Write again' : 'Write summary'}
        </button>
      </div>

      {busy && (
        <div className="stack" aria-hidden="true">
          <div className="skeleton line" /><div className="skeleton line" /><div className="skeleton line" /><div className="skeleton line short" />
        </div>
      )}

      {!busy && text && (
        <>
          <article className="prose"><ReactMarkdown>{text}</ReactMarkdown></article>
          <div className="row">
            <button className="btn" onClick={copy}>Copy</button>
            <button className="btn" onClick={() => downloadText(`${doc.name}-summary.txt`, text)}>Download as .txt</button>
          </div>
        </>
      )}
    </div>
  );
}



// import { useState } from 'react';
// import ReactMarkdown from 'react-markdown';
// import api, { errorMessage } from '../api.js';
// import { downloadText } from '../download.js';

// export default function SummaryTab({ doc }) {
//   const [format, setFormat] = useState('Short Summary');
//   const [text, setText] = useState('');
//   const [busy, setBusy] = useState(false);
//   const [error, setError] = useState('');

//   const run = async () => {
//     setBusy(true);
//     setError('');
//     setText('');
//     try {
//       const r = await api.post('/generate/summary', { docId: doc._id, format });
//       setText(r.data.generation.output);
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setBusy(false);
//     }
//   };

//   return (
//     <div className="stack">
//       <div className="row">
//         <label>Format
//           <select value={format} onChange={(e) => setFormat(e.target.value)}>
//             <option>Short Summary</option><option>Detailed Summary</option><option>Bullet-Point Notes</option>
//           </select>
//         </label>
//         <button className="btn primary" onClick={run} disabled={busy}>{busy ? 'Writing…' : 'Write summary'}</button>
//       </div>
//       {error && <p className="error" role="alert">{error}</p>}
//       {text && (
//         <>
//           <article className="prose"><ReactMarkdown>{text}</ReactMarkdown></article>
//           <button className="btn" onClick={() => downloadText(`${doc.name}-summary.txt`, text)}>Download as .txt</button>
//         </>
//       )}
//     </div>
//   );
// }
