import { createContext, useContext, useEffect, useState } from 'react';
import api from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    // Free Render servers sleep when idle; tell the user why the first load is slow.
    const t = setTimeout(() => setSlow(true), 4000);
    api
      .get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => setUser(null))
      .finally(() => {
        clearTimeout(t);
        setLoading(false);
      });
    return () => clearTimeout(t);
  }, []);

  // Session expired while using the app.
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  const login = async (username, password) => {
    const r = await api.post('/auth/login', { username, password });
    setUser(r.data.user);
  };
  const register = async (username, password) => {
    const r = await api.post('/auth/register', { username, password });
    setUser(r.data.user);
  };
  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, slow, login, register, logout }}>{children}</AuthContext.Provider>
  );
}


// import { createContext, useContext, useEffect, useState } from 'react';
// import api from './api.js';

// const AuthContext = createContext(null);
// export const useAuth = () => useContext(AuthContext);

// export function AuthProvider({ children }) {
//   const [user, setUser] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [slow, setSlow] = useState(false);

//   useEffect(() => {
//     // Free Render servers sleep when idle; tell the user why the first load is slow.
//     const t = setTimeout(() => setSlow(true), 4000);
//     api
//       .get('/auth/me')
//       .then((r) => setUser(r.data.user))
//       .catch(() => setUser(null))
//       .finally(() => {
//         clearTimeout(t);
//         setLoading(false);
//       });
//     return () => clearTimeout(t);
//   }, []);

//   const login = async (username, password) => {
//     const r = await api.post('/auth/login', { username, password });
//     setUser(r.data.user);
//   };
//   const register = async (username, password) => {
//     const r = await api.post('/auth/register', { username, password });
//     setUser(r.data.user);
//   };
//   const logout = async () => {
//     await api.post('/auth/logout');
//     setUser(null);
//   };

//   return (
//     <AuthContext.Provider value={{ user, loading, slow, login, register, logout }}>{children}</AuthContext.Provider>
//   );
// }
