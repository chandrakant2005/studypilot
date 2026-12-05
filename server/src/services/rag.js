import Chunk from '../models/Chunk.js';
import { embed, generate } from './gemini.js';

const VECTOR_INDEX = 'vector_index';

// Atlas Vector Search, filtered to one user + one document.
export async function retrieve(query, userId, docId, k = 4) {
  const [qv] = await embed([query], 'RETRIEVAL_QUERY');
  return Chunk.aggregate([
    {
      $vectorSearch: {
        index: VECTOR_INDEX,
        path: 'embedding',
        queryVector: qv,
        numCandidates: Math.max(100, k * 20),
        limit: k,
        filter: { userId: String(userId), docId: String(docId) },
      },
    },
    { $project: { _id: 0, text: 1, page: 1, source: 1, score: { $meta: 'vectorSearchScore' } } },
  ]);
}

export async function answer(query, userId, docId) {
  const min = Number(process.env.MIN_SCORE || 0.6);
  const hits = (await retrieve(query, userId, docId, 4)).filter((h) => h.score >= min);

  if (!hits.length) {
    return {
      answer:
        'The answer could not be found in the selected document.\n\nTry rephrasing your question, or ask about something the document covers.',
      sources: [],
    };
  }

  const context = hits.map((h) => h.text).join('\n\n');
  const prompt = `You are an academic assistant. Answer the question ONLY using the provided context.
If the answer is not in the context, say: "The answer is not available in the document."
Be concise and accurate. Format with markdown where helpful.

Context:
${context}

Question: ${query}

Answer:`;

  const text = await generate(prompt);
  return {
    answer: text,
    sources: hits.map((h) => ({
      snippet: h.text.slice(0, 220) + (h.text.length > 220 ? '…' : ''),
      page: h.page ?? null,
      score: Number(h.score.toFixed(3)),
    })),
  };
}

// Used by question / summary / topic generators — grabs broad context for a document.
export async function contextFor(userId, docId, query, k = 8) {
  const hits = await retrieve(query, userId, docId, k);
  return hits.map((h) => h.text).join('\n\n');
}
