# StudyPilot

Chat with your own study material. Upload a PDF or paste a web link, then ask questions (with sources),
generate practice questions, and write summaries.

**Stack:** MongoDB Atlas (data + vector search) · Express · React (Vite) · Node.js · Google Gemini · Passport.js sessions

```
studypilot/
├── server/                    Express API  → Render Web Service
│   └── src/ config · models · routes · services · middleware
├── client/                    React app    → Render Static Site
├── atlas-vector-index.json    Index definition for Atlas Vector Search
└── render.yaml                Optional Render Blueprint
```

## 1. MongoDB Atlas
1. Create a free **M0** cluster.
2. Database Access → add a user (username + password).
3. Network Access → add `0.0.0.0/0` (Render free has no fixed IP).
4. Connect → Drivers → copy the connection string and put the database name before `?`, e.g.
   `mongodb+srv://USER:PASS@cluster0.xxxx.mongodb.net/studypilot?retryWrites=true&w=majority`
5. **Create the vector index** (required for search):
   Atlas → your cluster → **Search & Vector Search** → Create Search Index → **Vector Search** → JSON editor.
   Database `studypilot`, collection `chunks`, index name **`vector_index`**, paste `atlas-vector-index.json`.
   (If the `chunks` collection does not exist yet, upload one PDF locally first, or create the collection in Atlas.)

## 2. Gemini API key
Get a free key at https://aistudio.google.com/apikey

## 3. Run locally
```bash
# terminal 1
cd server && cp .env.example .env     # fill in MONGO_URI, SESSION_SECRET, GEMINI_API_KEY
npm install && npm run dev

# terminal 2
cd client && cp .env.example .env     # VITE_API_URL=http://localhost:5000
npm install && npm run dev            # http://localhost:5173
```

## 4. Deploy on Render
Push the project to GitHub (one repo, both folders).

**Backend → New → Web Service**
- Root Directory `server` · Build `npm install` · Start `npm start` · Health check path `/health`
- Env: `NODE_ENV=production`, `MONGO_URI`, `SESSION_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `CLIENT_URL` (set after step 2)

**Frontend → New → Static Site**
- Root Directory `client` · Build `npm install && npm run build` · Publish directory `dist`
- Env: `VITE_API_URL=https://<your-api>.onrender.com`
- Redirects/Rewrites: `/*` → `/index.html` (Rewrite)

Order: deploy API → deploy site with `VITE_API_URL` → go back to the API and set `CLIENT_URL` to the site URL (no trailing slash) → redeploy API.

(Or use `render.yaml` via New → Blueprint.)

## Notes
- Free Render services sleep when idle; the first request can take ~1 minute.
- Cookies are cross-site on `*.onrender.com`. Chrome/Edge/Firefox work; Safari may block them. For full support use a custom domain
  with subdomains (`app.example.com` + `api.example.com`).
- If answers say "could not be found" too often, lower `MIN_SCORE` (e.g. 0.5); if answers are off-topic, raise it.
- Gemini embeddings and chat run on the free tier's rate limits; large PDFs may need a minute.
