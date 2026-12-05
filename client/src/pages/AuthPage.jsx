import { useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import { errorMessage } from '../api.js';

const FEATURES = [
  ['Ask your notes', 'Answers come only from your document, with the passages that back them up.'],
  ['Practise', 'Multiple-choice and written questions at the difficulty you choose.'],
  ['Summarise', 'Short, detailed or bullet-point notes in one click.'],
];

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';
  const tooShort = isRegister && password.length > 0 && password.length < 6;
  const mismatch = isRegister && confirm.length > 0 && password !== confirm;
  const canSubmit =
    username.trim().length >= 3 && password.length >= (isRegister ? 6 : 1) && (!isRegister || confirm === password);

  const switchMode = (m) => {
    setMode(m);
    setError('');
    setConfirm('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit || busy) return;
    setError('');
    setBusy(true);
    try {
      if (isRegister) await register(username, password);
      else await login(username, password);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <main className="auth">
      <section className="auth-hero">
        <h1 className="brand-mark">StudyPilot</h1>
        <p className="hero-line">Study from your own notes, not from guesses.</p>
        <p className="muted">Upload a PDF or add a web page, then ask questions, practise and summarise.</p>
        <dl className="features">
          {FEATURES.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="auth-card">
        <div className="seg" role="tablist" aria-label="Account">
          <button type="button" role="tab" aria-selected={!isRegister} className={!isRegister ? 'on' : ''} onClick={() => switchMode('login')}>Sign in</button>
          <button type="button" role="tab" aria-selected={isRegister} className={isRegister ? 'on' : ''} onClick={() => switchMode('register')}>Create account</button>
        </div>

        <form onSubmit={submit} className="stack" noValidate>
          <label>Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="At least 3 characters" autoComplete="username" autoFocus />
          </label>

          <label>Password
            <span className="pw-wrap">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'At least 6 characters' : 'Your password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />
              <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-pressed={show}>
                {show ? 'Hide' : 'Show'}
              </button>
            </span>
            {tooShort && <span className="hint warn">Use at least 6 characters.</span>}
          </label>

          {isRegister && (
            <label>Confirm password
              <input type={show ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
              {mismatch && <span className="hint warn">Passwords do not match.</span>}
            </label>
          )}

          {error && <p className="error" role="alert">{error}</p>}

          <button className="btn primary block" disabled={!canSubmit || busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}



// import { useState } from 'react';
// import { useAuth } from '../AuthContext.jsx';
// import { errorMessage } from '../api.js';

// export default function AuthPage() {
//   const { login, register } = useAuth();
//   const [mode, setMode] = useState('login');
//   const [username, setUsername] = useState('');
//   const [password, setPassword] = useState('');
//   const [confirm, setConfirm] = useState('');
//   const [error, setError] = useState('');
//   const [busy, setBusy] = useState(false);

//   const submit = async (e) => {
//     e.preventDefault();
//     setError('');
//     if (mode === 'register' && password !== confirm) return setError('Passwords do not match.');
//     setBusy(true);
//     try {
//       if (mode === 'login') await login(username, password);
//       else await register(username, password);
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setBusy(false);
//     }
//   };

//   return (
//     <main className="auth">
//       <section className="auth-card">
//         <h1 className="brand-mark">StudyPilot</h1>
//         <p className="tagline">Upload your notes. Ask questions, get summaries, and practise with quizzes made from your own material.</p>

//         <div className="seg" role="tablist">
//           <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setError(''); }}>Sign in</button>
//           <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setError(''); }}>Create account</button>
//         </div>

//         <form onSubmit={submit} className="stack">
//           <label>Username
//             <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="At least 3 characters" autoComplete="username" required />
//           </label>
//           <label>Password
//             <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
//           </label>
//           {mode === 'register' && (
//             <label>Confirm password
//               <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
//             </label>
//           )}
//           {error && <p className="error" role="alert">{error}</p>}
//           <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
//         </form>
//       </section>
//     </main>
//   );
// }
