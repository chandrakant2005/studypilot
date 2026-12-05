import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import Chunk from '../models/Chunk.js';
import { embed } from './gemini.js';

const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 1000, chunkOverlap: 100 });

// Returns [{ text, page }]
export async function parsePdf(buffer) {
  const pages = [];
  await pdfParse(buffer, {
    pagerender: async (pageData) => {
      const content = await pageData.getTextContent();
      const text = content.items.map((i) => i.str).join(' ');
      pages.push(text);
      return text;
    },
  });
  return pages
    .map((t, i) => ({ text: t.replace(/\s+/g, ' ').trim(), page: i + 1 }))
    .filter((p) => p.text.length > 0);
}

// Splits pages into chunks, embeds them and stores them in MongoDB. Returns chunk count.
export async function ingest({ userId, docId, pages, source }) {
  const pieces = [];
  for (const p of pages) {
    const parts = await splitter.splitText(p.text);
    for (const t of parts) if (t.trim()) pieces.push({ text: t, page: p.page ?? null });
  }
  if (!pieces.length) throw new Error('No readable text was found. Scanned PDFs (images) are not supported.');
  if (pieces.length > 400) {
    throw new Error('This PDF is too large for the free plan (about 400 passages max). Try a shorter file.');
  }

  const vectors = await embed(pieces.map((p) => p.text));
  const rows = pieces.map((p, i) => ({
    userId,
    docId,
    source,
    page: p.page,
    text: p.text,
    embedding: vectors[i],
  }));
  await Chunk.insertMany(rows);
  return rows.length;
}