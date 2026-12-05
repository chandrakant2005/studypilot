import axios from 'axios';

const api = axios.create({
  baseURL: `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api`,
  withCredentials: true, // sends the session cookie
  timeout: 300000,
});

// If the session expires while the app is open, tell the app so it can return to the sign-in screen.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err?.config?.url || '';
    if (err?.response?.status === 401 && !url.includes('/auth/')) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(err);
  }
);

export const errorMessage = (err) =>
  err?.response?.data?.error ||
  (err?.code === 'ECONNABORTED' ? 'The request took too long. Please try again.' : 'Could not reach the server. Please try again.');

export default api;


// import axios from 'axios';

// const api = axios.create({
//   baseURL: `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api`,
//   withCredentials: true, // sends the session cookie
//   timeout: 300000,
// });

// export const errorMessage = (err) =>
//   err?.response?.data?.error ||
//   (err?.code === 'ECONNABORTED' ? 'The request took too long. Please try again.' : 'Could not reach the server. Please try again.');

// export default api;