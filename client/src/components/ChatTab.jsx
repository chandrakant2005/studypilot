import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import api, { errorMessage } from '../api.js';
import { useToast } from './Toast.jsx';

const STARTERS = ['Summarise the main ideas', 'List the key terms and what they mean', 'What should I remember for an exam?'];

export default function ChatTab({ doc }) {
  const toast = useToast();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [topics, setTopics] = useState([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    api
      .get(`/chat/${doc._id}`)
      .then((r) => setMessages(r.data.messages))
      .catch((e) => toast(errorMessage(e), 'error'))
      .finally(() => setLoading(false));
  }, [doc._id, toast]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const send = async (q) => {
    const question = (q ?? text).trim();
    if (!question || sending) return;
    const tmpId = `tmp-${Date.now()}`;
    setText('');
    setMessages((m) => [...m, { _id: tmpId, role: 'user', content: question }]);
    setSending(true);
    try {
      const r = await api.post(`/chat/${doc._id}`, { message: question });
      setMessages((m) => [...m, r.data.message]);
    } catch (err) {
      // Put the question back so nothing is lost.
      setMessages((m) => m.filter((x) => x._id !== tmpId));
      setText(question);
      toast(errorMessage(err), 'error');
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const clear = async () => {
    try {
      await api.delete(`/chat/${doc._id}`);
      setMessages([]);
      toast('Chat cleared.');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setConfirmClear(false);
    }
  };

  const suggest = async () => {
    setLoadingTopics(true);
    try {
      const r = await api.post('/generate/topics', { docId: doc._id });
      setTopics(r.data.topics);
      if (!r.data.topics.length) toast('No topics found in this document.');
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setLoadingTopics(false);
    }
  };

  const copy = async (content) => {
    try {
      await navigator.clipboard.writeText(content);
      toast('Copied to clipboard.', 'success');
    } catch {
      toast('Could not copy. Select the text and copy it instead.', 'error');
    }
  };

  const empty = !loading && messages.length === 0;

  return (
    <div className="chat">
      <div className="toolbar">
        <button className="btn" onClick={suggest} disabled={loadingTopics}>
          {loadingTopics && <span className="spinner" aria-hidden="true" />}
          {loadingTopics ? 'Finding topics…' : 'Suggest topics'}
        </button>
        {messages.length > 0 &&
          (confirmClear ? (
            <span className="confirm">
              <button className="btn danger sm" onClick={clear}>Clear chat</button>
              <button className="btn ghost sm" onClick={() => setConfirmClear(false)}>Keep</button>
            </span>
          ) : (
            <button className="btn ghost" onClick={() => setConfirmClear(true)}>Clear chat</button>
          ))}
      </div>

      {topics.length > 0 && (
        <div className="chips" aria-label="Suggested topics">
          {topics.map((t) => (
            <button key={t} className="chip" onClick={() => send(`Explain: ${t}`)} disabled={sending}>{t}</button>
          ))}
        </div>
      )}

      <div className="messages" aria-live="polite">
        {loading && <div className="skeleton block" aria-hidden="true" />}
        {empty && (
          <div className="starters">
            <p className="muted">Ask anything about “{doc.name}”. Answers use only what the document says.</p>
            <div className="chips">
              {STARTERS.map((s) => (
                <button key={s} className="chip" onClick={() => send(s)} disabled={sending}>{s}</button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m._id} className={`msg ${m.role}`}>
            {m.role === 'assistant' ? <ReactMarkdown>{m.content}</ReactMarkdown> : <p>{m.content}</p>}
            {m.role === 'assistant' && (
              <div className="msg-actions">
                <button className="btn ghost sm" onClick={() => copy(m.content)}>Copy</button>
              </div>
            )}
            {m.sources?.length > 0 && (
              <details className="sources">
                <summary>Where this came from ({m.sources.length})</summary>
                {m.sources.map((s, i) => (
                  <blockquote key={i}>
                    <mark>{s.snippet}</mark>
                    <span className="muted">{s.page ? `Page ${s.page} · ` : ''}match {s.score}</span>
                  </blockquote>
                ))}
              </details>
            )}
          </div>
        ))}

        {sending && (
          <div className="msg assistant typing" role="status" aria-label="Thinking">
            <i /><i /><i />
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask a question about this document"
          maxLength={2000}
          aria-label="Your question"
        />
        <button className="btn primary" disabled={sending || !text.trim()}>Ask</button>
      </form>
    </div>
  );
}



// import { useEffect, useRef, useState } from 'react';
// import ReactMarkdown from 'react-markdown';
// import api, { errorMessage } from '../api.js';

// export default function ChatTab({ doc }) {
//   const [messages, setMessages] = useState([]);
//   const [text, setText] = useState('');
//   const [sending, setSending] = useState(false);
//   const [error, setError] = useState('');
//   const [topics, setTopics] = useState([]);
//   const [loadingTopics, setLoadingTopics] = useState(false);
//   const endRef = useRef(null);

//   useEffect(() => {
//     api.get(`/chat/${doc._id}`).then((r) => setMessages(r.data.messages)).catch((e) => setError(errorMessage(e)));
//   }, [doc._id]);

//   useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, sending]);

//   const send = async (q) => {
//     const question = (q ?? text).trim();
//     if (!question || sending) return;
//     setError('');
//     setText('');
//     setMessages((m) => [...m, { _id: `tmp-${Date.now()}`, role: 'user', content: question }]);
//     setSending(true);
//     try {
//       const r = await api.post(`/chat/${doc._id}`, { message: question });
//       setMessages((m) => [...m, r.data.message]);
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setSending(false);
//     }
//   };

//   const clear = async () => {
//     await api.delete(`/chat/${doc._id}`);
//     setMessages([]);
//   };

//   const suggest = async () => {
//     setLoadingTopics(true);
//     setError('');
//     try {
//       const r = await api.post('/generate/topics', { docId: doc._id });
//       setTopics(r.data.topics);
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setLoadingTopics(false);
//     }
//   };

//   return (
//     <div className="chat">
//       <div className="toolbar">
//         <button className="btn" onClick={suggest} disabled={loadingTopics}>{loadingTopics ? 'Finding topics…' : 'Suggest topics'}</button>
//         {messages.length > 0 && <button className="btn ghost" onClick={clear}>Clear chat</button>}
//       </div>

//       {topics.length > 0 && (
//         <div className="chips">
//           {topics.map((t) => (
//             <button key={t} className="chip" onClick={() => send(`Explain: ${t}`)}>{t}</button>
//           ))}
//         </div>
//       )}

//       <div className="messages" aria-live="polite">
//         {messages.length === 0 && <p className="muted">Ask anything about “{doc.name}”. Answers use only what the document says.</p>}
//         {messages.map((m) => (
//           <div key={m._id} className={`msg ${m.role}`}>
//             {m.role === 'assistant' ? <ReactMarkdown>{m.content}</ReactMarkdown> : <p>{m.content}</p>}
//             {m.sources?.length > 0 && (
//               <details className="sources">
//                 <summary>Where this came from ({m.sources.length})</summary>
//                 {m.sources.map((s, i) => (
//                   <blockquote key={i}>
//                     <mark>{s.snippet}</mark>
//                     <span className="muted">{s.page ? `Page ${s.page} · ` : ''}match {s.score}</span>
//                   </blockquote>
//                 ))}
//               </details>
//             )}
//           </div>
//         ))}
//         {sending && <div className="msg assistant muted">Thinking…</div>}
//         <div ref={endRef} />
//       </div>

//       {error && <p className="error" role="alert">{error}</p>}

//       <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
//         <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask a question about this document" maxLength={2000} />
//         <button className="btn primary" disabled={sending || !text.trim()}>Ask</button>
//       </form>
//     </div>
//   );
// }
