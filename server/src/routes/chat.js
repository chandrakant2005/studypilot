import { Router } from 'express';
import Document from '../models/Document.js';
import Chat from '../models/Chat.js';
import { answer } from '../services/rag.js';

const router = Router();

async function ownedDoc(req, res) {
  const doc = await Document.findOne({ _id: req.params.docId, userId: req.user.id });
  if (!doc) res.status(404).json({ error: 'Document not found.' });
  return doc;
}

router.get('/:docId', async (req, res, next) => {
  try {
    if (!(await ownedDoc(req, res))) return;
    const messages = await Chat.find({ userId: req.user.id, docId: req.params.docId }).sort({ createdAt: 1 });
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

router.post('/:docId', async (req, res, next) => {
  try {
    const doc = await ownedDoc(req, res);
    if (!doc) return;
    const message = String(req.body.message || '').trim();
    if (!message) return res.status(400).json({ error: 'Type a question first.' });
    if (message.length > 2000) return res.status(400).json({ error: 'Question is too long (max 2000 characters).' });

    const { answer: text, sources } = await answer(message, req.user.id, doc.id);
    await Chat.create({ userId: req.user.id, docId: doc.id, role: 'user', content: message });
    const reply = await Chat.create({ userId: req.user.id, docId: doc.id, role: 'assistant', content: text, sources });
    res.json({ message: reply });
  } catch (err) {
    next(err);
  }
});

router.delete('/:docId', async (req, res, next) => {
  try {
    if (!(await ownedDoc(req, res))) return;
    await Chat.deleteMany({ userId: req.user.id, docId: req.params.docId });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
