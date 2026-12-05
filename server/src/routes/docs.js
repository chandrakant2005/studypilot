import { Router } from 'express';
import multer from 'multer';
import Document from '../models/Document.js';
import Chunk from '../models/Chunk.js';
import Chat from '../models/Chat.js';
import Generation from '../models/Generation.js';
import { ingest, parsePdf } from '../services/ingest.js';
import { fetchUrlText } from '../services/urlFetch.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});

router.get('/', async (req, res, next) => {
  try {
    const docs = await Document.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json({ docs });
  } catch (err) {
    next(err);
  }
});

router.post('/pdf', upload.single('file'), async (req, res, next) => {
  let doc;
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'Choose a PDF file to upload.' });
    if (file.mimetype !== 'application/pdf') return res.status(400).json({ error: 'Only PDF files are supported.' });

    const pages = await parsePdf(file.buffer);
    doc = await Document.create({
      userId: req.user.id,
      name: file.originalname.replace(/\.pdf$/i, ''),
      type: 'pdf',
      source: file.originalname,
    });
    const count = await ingest({ userId: req.user.id, docId: doc.id, pages, source: file.originalname });
    doc.chunkCount = count;
    await doc.save();
    res.status(201).json({ doc });
  } catch (err) {
    if (doc) {
      await Chunk.deleteMany({ docId: doc.id });
      await doc.deleteOne();
    }
    next(err);
  }
});

router.post('/url', async (req, res, next) => {
  let doc;
  try {
    const raw = String(req.body.url || '').trim();
    if (!raw) return res.status(400).json({ error: 'Enter a URL.' });

    const { text, title, domain } = await fetchUrlText(raw);
    doc = await Document.create({
      userId: req.user.id,
      name: title.slice(0, 80),
      type: 'url',
      source: raw,
    });
    const count = await ingest({ userId: req.user.id, docId: doc.id, pages: [{ text, page: null }], source: domain });
    doc.chunkCount = count;
    await doc.save();
    res.status(201).json({ doc });
  } catch (err) {
    if (doc) {
      await Chunk.deleteMany({ docId: doc.id });
      await doc.deleteOne();
    }
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, userId: req.user.id });
    if (!doc) return res.status(404).json({ error: 'Document not found.' });
    const id = doc.id;
    await Promise.all([
      Chunk.deleteMany({ docId: id, userId: req.user.id }),
      Chat.deleteMany({ docId: id, userId: req.user.id }),
      Generation.deleteMany({ docId: id, userId: req.user.id }),
      doc.deleteOne(),
    ]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
