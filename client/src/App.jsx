import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';

export default function App() {
  const { user, loading, slow } = useAuth();

  if (loading) {
    return (
      <div className="splash" role="status">
        <div className="brand-mark">StudyPilot</div>
        <p className="muted">
          {slow ? 'Waking up the server. On the free plan this can take up to a minute.' : 'Loading…'}
        </p>
        <span className="spinner big" aria-hidden="true" />
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route path="/" element={user ? <Dashboard /> : <Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}



// import { Navigate, Route, Routes } from 'react-router-dom';
// import { useAuth } from './AuthContext.jsx';
// import AuthPage from './pages/AuthPage.jsx';
// import Dashboard from './pages/Dashboard.jsx';

// export default function App() {
//   const { user, loading, slow } = useAuth();

//   if (loading) {
//     return (
//       <div className="splash">
//         <div className="brand-mark">StudyPilot</div>
//         <p>{slow ? 'Waking up the server — this can take up to a minute on the free plan.' : 'Loading…'}</p>
//       </div>
//     );
//   }

//   return (
//     <Routes>
//       <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
//       <Route path="/" element={user ? <Dashboard /> : <Navigate to="/login" replace />} />
//       <Route path="*" element={<Navigate to="/" replace />} />
//     </Routes>
//   );
// }
