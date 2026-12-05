import { useState } from 'react';

const letterOf = (it) => String(it.answer || '').trim().toUpperCase().charAt(0);

// Renders generated questions. MCQs are clickable and scored; written ones have a reveal button.
export default function QuestionsView({ items }) {
  const [picked, setPicked] = useState({});
  const [shown, setShown] = useState({});

  const mcqCount = items.filter((it) => Array.isArray(it.options)).length;
  const answered = Object.keys(picked).length;
  const correct = items.reduce((n, it, i) => n + (picked[i] && picked[i] === letterOf(it) ? 1 : 0), 0);

  return (
    <div className="stack">
      {mcqCount > 0 && (
        <div className="score" role="status">
          <span>
            <b>{correct}</b> correct of <b>{answered}</b> answered · {mcqCount} questions
          </span>
          <div className="bar" aria-hidden="true"><span style={{ width: `${(answered / mcqCount) * 100}%` }} /></div>
          {answered > 0 && (
            <button className="btn ghost sm" onClick={() => setPicked({})}>Start over</button>
          )}
        </div>
      )}

      <ol className="qlist">
        {items.map((it, i) => {
          const isMcq = Array.isArray(it.options);
          const right = letterOf(it);
          return (
            <li key={i}>
              <p className="q">{it.q}</p>
              {isMcq ? (
                <div className="opts">
                  {it.options.map((o, j) => {
                    const letter = 'ABCD'[j];
                    const chosen = picked[i];
                    const state = chosen ? (letter === right ? 'right' : letter === chosen ? 'wrong' : '') : '';
                    return (
                      <button key={j} className={`opt ${state}`} disabled={!!chosen} onClick={() => setPicked((p) => ({ ...p, [i]: letter }))}>
                        <b>{letter}</b> {o}
                      </button>
                    );
                  })}
                  {picked[i] && (
                    <p className="muted" role="status">
                      {picked[i] === right ? 'Correct.' : `Not quite. The answer is ${right}.`}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <button className="btn ghost sm" onClick={() => setShown((s) => ({ ...s, [i]: !s[i] }))}>
                    {shown[i] ? 'Hide answer' : 'Show answer'}
                  </button>
                  {shown[i] && <p className="answer">{it.answer}</p>}
                </>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}



// import { useState } from 'react';

// // Renders a list of generated questions. MCQs are clickable; others have a reveal button.
// export default function QuestionsView({ items }) {
//   const [picked, setPicked] = useState({});
//   const [shown, setShown] = useState({});

//   return (
//     <ol className="qlist">
//       {items.map((it, i) => {
//         const isMcq = Array.isArray(it.options);
//         const correct = String(it.answer || '').trim().toUpperCase().charAt(0);
//         return (
//           <li key={i}>
//             <p className="q">{it.q}</p>
//             {isMcq ? (
//               <div className="opts">
//                 {it.options.map((o, j) => {
//                   const letter = 'ABCD'[j];
//                   const chosen = picked[i];
//                   const state = chosen ? (letter === correct ? 'right' : letter === chosen ? 'wrong' : '') : '';
//                   return (
//                     <button key={j} className={`opt ${state}`} disabled={!!chosen} onClick={() => setPicked((p) => ({ ...p, [i]: letter }))}>
//                       <b>{letter}</b> {o}
//                     </button>
//                   );
//                 })}
//                 {picked[i] && <p className="muted">{picked[i] === correct ? 'Correct.' : `Not quite — the answer is ${correct}.`}</p>}
//               </div>
//             ) : (
//               <>
//                 <button className="btn ghost sm" onClick={() => setShown((s) => ({ ...s, [i]: !s[i] }))}>{shown[i] ? 'Hide answer' : 'Show answer'}</button>
//                 {shown[i] && <p className="answer">{it.answer}</p>}
//               </>
//             )}
//           </li>
//         );
//       })}
//     </ol>
//   );
// }
