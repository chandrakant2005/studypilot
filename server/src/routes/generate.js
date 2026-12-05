import { Router } from 'express';
import Document from '../models/Document.js';
import Generation from '../models/Generation.js';
import { contextFor } from '../services/rag.js';
import { generate, parseJson } from '../services/gemini.js';

const router = Router();

async function ownedDoc(req, res, docId) {
  const doc = await Document.findOne({ _id: docId, userId: req.user.id }).catch(() => null);
  if (!doc) res.status(404).json({ error: 'Document not found.' });
  return doc;
}

// ── Questions ────────────────────────────────────────────────────────────────
const Q_TYPES = ['MCQs', 'Short Answer', 'Long Answer'];
const LEVELS = ['Easy', 'Medium', 'Hard'];

router.post('/questions', async (req, res, next) => {
  try {
    const { docId, type = 'MCQs', difficulty = 'Medium' } = req.body;
    const count = Math.min(Math.max(Number(req.body.count) || 5, 1), 15);
    if (!Q_TYPES.includes(type) || !LEVELS.includes(difficulty)) return res.status(400).json({ error: 'Invalid options.' });
    const doc = await ownedDoc(req, res, docId);
    if (!doc) return;

    const context = await contextFor(req.user.id, doc.id, 'important concepts definitions examples', 8);
    if (!context) return res.status(422).json({ error: 'This document has no content to work with.' });

    let shape;
    if (type === 'MCQs') {
      shape = `Return a JSON array of exactly ${count} objects: {"q": "question text", "options": ["option 1","option 2","option 3","option 4"], "answer": "A" | "B" | "C" | "D"}. Exactly 4 options per question, without letter prefixes.`;
    } else {
      const len = type === 'Short Answer' ? 'a concise 2-3 sentence answer' : 'a detailed 5-8 sentence answer suitable for a 10-mark exam response';
      shape = `Return a JSON array of exactly ${count} objects: {"q": "question text", "answer": "${len}"}.`;
    }

    const prompt = `You are an academic question generator.
Create ${type} at ${difficulty} difficulty using ONLY the context below.
${shape}
Return ONLY the JSON array, with no markdown fences and no extra text.

Context:
${context}`;

    const raw = await generate(prompt, { json: true });
    let items;
    try {
      items = parseJson(raw);
      if (!Array.isArray(items)) throw new Error('not an array');
    } catch {
      return res.status(502).json({ error: 'The AI returned an unreadable result. Please try again.' });
    }

    const saved = await Generation.create({
      userId: req.user.id, docId: doc.id, docName: doc.name, type: 'questions',
      params: { type, difficulty, count }, output: items,
    });
    res.json({ generation: saved });
  } catch (err) {
    next(err);
  }
});

// ── Summary ──────────────────────────────────────────────────────────────────
const S_FORMATS = {
  'Short Summary': 'Write a concise summary (5-7 sentences). Cover only the most essential ideas in plain, clear language.',
  'Detailed Summary': 'Write a comprehensive, well-structured summary. Use markdown headings (##) for major sections. Cover key concepts, definitions and important points. Aim for 300-500 words.',
  'Bullet-Point Notes': 'Write structured bullet-point study notes. Organise by topic using markdown headings (## Topic). Use "- " bullets for each fact and indented sub-bullets for details. Make it exam-ready and scannable.',
};

router.post('/summary', async (req, res, next) => {
  try {
    const { docId, format = 'Short Summary' } = req.body;
    if (!S_FORMATS[format]) return res.status(400).json({ error: 'Invalid format.' });
    const doc = await ownedDoc(req, res, docId);
    if (!doc) return;

    const context = await contextFor(req.user.id, doc.id, 'main topics overview key concepts', 10);
    if (!context) return res.status(422).json({ error: 'This document has no content to work with.' });

    const text = await generate(`You are an expert academic summarizer.

${S_FORMATS[format]}

Content to summarize:
${context}

Output:`);

    const saved = await Generation.create({
      userId: req.user.id, docId: doc.id, docName: doc.name, type: 'summary',
      params: { format }, output: text,
    });
    res.json({ generation: saved });
  } catch (err) {
    next(err);
  }
});

// ── Key topics ───────────────────────────────────────────────────────────────
router.post('/topics', async (req, res, next) => {
  try {
    const doc = await ownedDoc(req, res, req.body.docId);
    if (!doc) return;
    const context = await contextFor(req.user.id, doc.id, 'main topics overview introduction', 8);
    if (!context) return res.json({ topics: [] });

    const raw = await generate(
      `From the following academic content, extract exactly 6 key topics or concepts.
Return ONLY a JSON array of strings like ["Topic 1", "Topic 2"].

Content:
${context}`,
      { json: true }
    );
    let topics = [];
    try {
      const parsed = parseJson(raw);
      if (Array.isArray(parsed)) topics = parsed.map(String).slice(0, 6);
    } catch { /* fall through with empty list */ }
    res.json({ topics });
  } catch (err) {
    next(err);
  }
});

// ── History (saved generations) ──────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const filter = { userId: req.user.id };
    if (['questions', 'summary'].includes(req.query.type)) filter.type = req.query.type;
    const items = await Generation.find(filter).sort({ createdAt: -1 });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.delete('/', async (req, res, next) => {
  try {
    if (!['questions', 'summary'].includes(req.query.type)) return res.status(400).json({ error: 'Specify a type.' });
    await Generation.deleteMany({ userId: req.user.id, type: req.query.type });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await Generation.deleteOne({ _id: req.params.id, userId: req.user.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
