import MongoStore from 'connect-mongo';
import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import mongoose from 'mongoose';
import passport from './config/passport.js';
import { requireAuth } from './middleware/requireAuth.js';
import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chat.js';
import docRoutes from './routes/docs.js';
import generateRoutes from './routes/generate.js';

for (const key of ['MONGO_URI', 'SESSION_SECRET', 'GEMINI_API_KEY', 'CLIENT_URL']) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}`);
    process.exit(1);
  }
}

const app = express();
const isProd = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1); // Render sits behind a proxy; needed for secure cookies
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL.replace(/\/$/, ''), credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.use(
  session({
    name: 'connect.sid',
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: process.env.MONGO_URI, collectionName: 'sessions' }),
    cookie: {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax', // 'none' is needed when frontend and backend are on different domains
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);
app.use(passport.initialize());
app.use(passport.session());

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/docs', requireAuth, docRoutes);
app.use('/api/chat', requireAuth, chatRoutes);
app.use('/api/generate', requireAuth, generateRoutes);

app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  let status = err.status || 500;
  let message = 'Something went wrong. Please try again.';
  const text = String(err.message || '');

  if (err.code === 'LIMIT_FILE_SIZE') {
    status = 413;
    message = 'File is too large (max 10 MB).';
  } else if (status === 429 || /RESOURCE_EXHAUSTED/.test(text)) {
    status = 429;
    message = 'The AI is busy (free-tier limit). Wait a minute and try again.';
  } else if (status === 503 || /UNAVAILABLE/.test(text)) {
    status = 503;
    message = 'The AI model is overloaded right now. Please try again in a minute.';
  } else if (err.name === 'ApiError') {
    // Any other error coming from the Gemini API (bad key, retired model, etc.)
    status = 502;
    message = /NOT_FOUND|no longer available/i.test(text)
      ? 'The AI model is not available. Update GEMINI_MODEL in the server settings.'
      : 'The AI service returned an error. Check the server settings and try again.';
  } else if (err.expose || (status < 500 && err.message)) {
    message = err.message;
  } else if (/URL|address|link|page responded|readable text|PDF/i.test(text)) {
    status = 400;
    message = err.message;
  }

  res.status(status).json({ error: message });
});

const PORT = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => app.listen(PORT, () => console.log(`StudyPilot API listening on ${PORT}`)))
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });

// import 'dotenv/config';
// import express from 'express';
// import cors from 'cors';
// import helmet from 'helmet';
// import session from 'express-session';
// import MongoStore from 'connect-mongo';
// import mongoose from 'mongoose';
// import passport from './config/passport.js';
// import { requireAuth } from './middleware/requireAuth.js';
// import authRoutes from './routes/auth.js';
// import docRoutes from './routes/docs.js';
// import chatRoutes from './routes/chat.js';
// import generateRoutes from './routes/generate.js';

// for (const key of ['MONGO_URI', 'SESSION_SECRET', 'GEMINI_API_KEY', 'CLIENT_URL']) {
//   if (!process.env[key]) {
//     console.error(`Missing environment variable: ${key}`);
//     process.exit(1);
//   }
// }

// const app = express();
// const isProd = process.env.NODE_ENV === 'production';

// app.set('trust proxy', 1); // Render sits behind a proxy; needed for secure cookies
// app.use(helmet());
// app.use(cors({ origin: process.env.CLIENT_URL.replace(/\/$/, ''), credentials: true }));
// app.use(express.json({ limit: '1mb' }));

// app.use(
//   session({
//     name: 'connect.sid',
//     secret: process.env.SESSION_SECRET,
//     resave: false,
//     saveUninitialized: false,
//     store: MongoStore.create({ mongoUrl: process.env.MONGO_URI, collectionName: 'sessions' }),
//     cookie: {
//       httpOnly: true,
//       secure: isProd,
//       sameSite: isProd ? 'none' : 'lax', // 'none' is needed when frontend and backend are on different domains
//       maxAge: 1000 * 60 * 60 * 24 * 7,
//     },
//   })
// );
// app.use(passport.initialize());
// app.use(passport.session());

// app.get('/health', (_req, res) => res.json({ ok: true }));
// app.use('/api/auth', authRoutes);
// app.use('/api/docs', requireAuth, docRoutes);
// app.use('/api/chat', requireAuth, chatRoutes);
// app.use('/api/generate', requireAuth, generateRoutes);

// app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

// // eslint-disable-next-line no-unused-vars
// app.use((err, _req, res, _next) => {
//   console.error(err);
//   let status = err.status || 500;
//   let message = 'Something went wrong. Please try again.';
//   if (err.code === 'LIMIT_FILE_SIZE') { status = 413; message = 'File is too large (max 10 MB).'; }
//   else if (status === 429 || /RESOURCE_EXHAUSTED/.test(String(err.message))) { status = 429; message = 'The AI is busy (free-tier limit). Wait a minute and try again.'; }
//   else if (err.expose || (status < 500 && err.message)) message = err.message;
//   else if (/URL|address|link|page responded|readable text|PDF/i.test(String(err.message))) { status = 400; message = err.message; }
//   res.status(status).json({ error: message });
// });

// const PORT = process.env.PORT || 5000;
// mongoose
//   .connect(process.env.MONGO_URI)
//   .then(() => app.listen(PORT, () => console.log(`StudyPilot API listening on ${PORT}`)))
//   .catch((err) => {
//     console.error('MongoDB connection failed:', err.message);
//     process.exit(1);
//   });
