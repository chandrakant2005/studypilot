import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const EMBED_MODEL = () => process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';
export const EMBED_DIMS = 768; // must match numDimensions in the Atlas vector index

const CALL_TIMEOUT_MS = 40000; // give up on a single call after 40 seconds
const EMBED_PER_MIN = 90; // Gemini free tier allows 100/min; stay safely below
const BATCH = 30;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const statusOf = (err) => err?.status || err?.code;
const isBusy = (err) =>
  [429, 503, 504].includes(statusOf(err)) || /RESOURCE_EXHAUSTED|UNAVAILABLE/i.test(String(err?.message));

// Rejects if the promise takes longer than ms, so a hung call can never block a request forever.
function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${ms / 1000}s`);
      err.status = 504;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Honour the "retry in 10.8s" hint that Google sends with 429 errors.
function retryDelayMs(err) {
  const msg = String(err?.message || '');
  const m = msg.match(/retry in ([\d.]+)s/i) || msg.match(/"retryDelay":"(\d+)s"/);
  return m ? Math.ceil(parseFloat(m[1]) * 1000) + 1000 : null;
}

async function withRetry(fn, label, tries = 5) {
  let delay = 2000;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (!isBusy(err) || i === tries - 1) throw err;
      const wait = retryDelayMs(err) ?? delay;
      console.warn(`[gemini] ${label} failed (${statusOf(err)}); retrying in ${Math.round(wait / 1000)}s`);
      await sleep(wait);
      delay *= 2;
    }
  }
}

// ── Embeddings (Gemini) ──────────────────────────────────────────────────────
// Sliding one-minute window so we never send more than EMBED_PER_MIN items per minute.
const sent = [];
async function waitForQuota(n) {
  for (;;) {
    const now = Date.now();
    while (sent.length && now - sent[0].t > 60000) sent.shift();
    const used = sent.reduce((s, x) => s + x.n, 0);
    if (used + n <= EMBED_PER_MIN) {
      sent.push({ t: now, n });
      return;
    }
    const wait = sent[0].t + 60000 - now + 250;
    console.log(`[gemini] embedding quota window full; waiting ${Math.round(wait / 1000)}s`);
    await sleep(wait);
  }
}

export async function embed(texts, taskType = 'RETRIEVAL_DOCUMENT') {
  const out = [];
  for (let i = 0; i < texts.length; i += BATCH) {
    const slice = texts.slice(i, i + BATCH);
    await waitForQuota(slice.length);
    const started = Date.now();
    const res = await withRetry(
      () =>
        withTimeout(
          ai.models.embedContent({
            model: EMBED_MODEL(),
            contents: slice,
            config: { taskType, outputDimensionality: EMBED_DIMS },
          }),
          CALL_TIMEOUT_MS,
          'Embedding request'
        ),
      'embedding'
    );
    console.log(`[gemini] embedded ${slice.length} text(s) in ${Date.now() - started}ms`);
    for (const e of res.embeddings) out.push(normalize(e.values));
  }
  return out;
}

// Truncated (768-dim) Gemini embeddings should be normalised for cosine similarity.
function normalize(v) {
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => x / n);
}

// ── Text generation ──────────────────────────────────────────────────────────
// Order of attempts: Groq models first (if GROQ_API_KEY is set), then Gemini chat models.

function groqModels() {
  if (!process.env.GROQ_API_KEY) return [];
  const primary = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
  const extra = (process.env.GROQ_FALLBACK_MODELS || 'openai/gpt-oss-120b')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return [primary, ...extra.filter((m) => m !== primary)];
}

function geminiModels() {
  const primary = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const fallbacks = (process.env.GEMINI_FALLBACK_MODELS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return [primary, ...fallbacks.filter((m) => m !== primary)];
}

async function groqChat(model, prompt) {
  let res;
  try {
    res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
  } catch (e) {
    const err = new Error(`Groq request failed: ${e.name === 'TimeoutError' ? 'timed out' : e.message}`);
    err.status = 504;
    throw err;
  }
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`Groq ${res.status}: ${body.slice(0, 200)}`);
    err.status = [429, 503, 504].includes(res.status) ? res.status : 502;
    err.upstreamStatus = res.status;
    throw err;
  }
  const data = await res.json();
  return (data.choices?.[0]?.message?.content || '').trim();
}

async function geminiChat(model, prompt, json) {
  const res = await withTimeout(
    ai.models.generateContent({
      model,
      contents: prompt,
      config: json ? { responseMimeType: 'application/json' } : undefined,
    }),
    CALL_TIMEOUT_MS,
    `Model "${model}"`
  );
  return (res.text || '').trim();
}

export async function generate(prompt, { json = false } = {}) {
  const attempts = [
    ...groqModels().map((m) => ({ provider: 'groq', model: m })),
    ...geminiModels().map((m) => ({ provider: 'gemini', model: m })),
  ];
  const ROUNDS = 2;
  let lastErr;

  for (let round = 0; round < ROUNDS; round++) {
    for (const { provider, model } of attempts) {
      const started = Date.now();
      try {
        const text =
          provider === 'groq' ? await groqChat(model, prompt) : await geminiChat(model, prompt, json);
        console.log(`[${provider}] ${model} answered in ${Date.now() - started}ms`);
        if (text) return text;
      } catch (err) {
        lastErr = err;
        console.warn(`[${provider}] ${model} failed: ${String(err.message).slice(0, 110)}`);
      }
    }
    if (round < ROUNDS - 1 && lastErr && isBusy(lastErr)) await sleep(4000);
    else break;
  }
  throw lastErr || new Error('No AI model is configured.');
}

// Pulls the first JSON array/object out of a model reply, even if it added text or code fences.
export function parseJson(text) {
  const cleaned = text.replace(/```json|```/g, '').trim();
  const starts = [cleaned.indexOf('['), cleaned.indexOf('{')].filter((i) => i >= 0);
  if (!starts.length) throw new Error('No JSON found');
  const start = Math.min(...starts);
  const end = Math.max(cleaned.lastIndexOf(']'), cleaned.lastIndexOf('}'));
  return JSON.parse(cleaned.slice(start, end + 1));
}





// import { GoogleGenAI } from '@google/genai';

// const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// const EMBED_MODEL = () => process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';
// export const EMBED_DIMS = 768; // must match numDimensions in the Atlas vector index

// const CALL_TIMEOUT_MS = 40000; // give up on a single Gemini call after 40 seconds

// // Chat models to try in order: GEMINI_MODEL first, then GEMINI_FALLBACK_MODELS (comma separated).
// function chatModels() {
//   const primary = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
//   const fallbacks = (process.env.GEMINI_FALLBACK_MODELS || '')
//     .split(',')
//     .map((s) => s.trim())
//     .filter(Boolean);
//   return [primary, ...fallbacks.filter((m) => m !== primary)];
// }

// const EMBED_PER_MIN = 90; // free tier allows 100/min; stay safely below
// const BATCH = 30;

// const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// const statusOf = (err) => err?.status || err?.code;
// const isBusy = (err) =>
//   [429, 503, 504].includes(statusOf(err)) || /RESOURCE_EXHAUSTED|UNAVAILABLE/i.test(String(err?.message));

// // Rejects if the promise takes longer than ms, so a hung call can never block a request forever.
// function withTimeout(promise, ms, label) {
//   let timer;
//   const timeout = new Promise((_, reject) => {
//     timer = setTimeout(() => {
//       const err = new Error(`${label} timed out after ${ms / 1000}s`);
//       err.status = 504;
//       reject(err);
//     }, ms);
//   });
//   return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
// }

// // Honour the "retry in 10.8s" hint that Google sends with 429 errors.
// function retryDelayMs(err) {
//   const msg = String(err?.message || '');
//   const m = msg.match(/retry in ([\d.]+)s/i) || msg.match(/"retryDelay":"(\d+)s"/);
//   return m ? Math.ceil(parseFloat(m[1]) * 1000) + 1000 : null;
// }

// async function withRetry(fn, label, tries = 5) {
//   let delay = 2000;
//   for (let i = 0; i < tries; i++) {
//     try {
//       return await fn();
//     } catch (err) {
//       if (!isBusy(err) || i === tries - 1) throw err;
//       const wait = retryDelayMs(err) ?? delay;
//       console.warn(`[gemini] ${label} failed (${statusOf(err)}); retrying in ${Math.round(wait / 1000)}s`);
//       await sleep(wait);
//       delay *= 2;
//     }
//   }
// }

// // ── Embeddings ───────────────────────────────────────────────────────────────
// // Sliding one-minute window so we never send more than EMBED_PER_MIN items per minute.
// const sent = [];
// async function waitForQuota(n) {
//   for (;;) {
//     const now = Date.now();
//     while (sent.length && now - sent[0].t > 60000) sent.shift();
//     const used = sent.reduce((s, x) => s + x.n, 0);
//     if (used + n <= EMBED_PER_MIN) {
//       sent.push({ t: now, n });
//       return;
//     }
//     const wait = sent[0].t + 60000 - now + 250;
//     console.log(`[gemini] embedding quota window full; waiting ${Math.round(wait / 1000)}s`);
//     await sleep(wait);
//   }
// }

// export async function embed(texts, taskType = 'RETRIEVAL_DOCUMENT') {
//   const out = [];
//   for (let i = 0; i < texts.length; i += BATCH) {
//     const slice = texts.slice(i, i + BATCH);
//     await waitForQuota(slice.length);
//     const started = Date.now();
//     const res = await withRetry(
//       () =>
//         withTimeout(
//           ai.models.embedContent({
//             model: EMBED_MODEL(),
//             contents: slice,
//             config: { taskType, outputDimensionality: EMBED_DIMS },
//           }),
//           CALL_TIMEOUT_MS,
//           'Embedding request'
//         ),
//       'embedding'
//     );
//     console.log(`[gemini] embedded ${slice.length} text(s) in ${Date.now() - started}ms`);
//     for (const e of res.embeddings) out.push(normalize(e.values));
//   }
//   return out;
// }

// // Truncated (768-dim) Gemini embeddings should be normalised for cosine similarity.
// function normalize(v) {
//   const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
//   return v.map((x) => x / n);
// }

// // ── Text generation ──────────────────────────────────────────────────────────
// // Tries each model in turn. If every model is busy, waits and goes round again.
// export async function generate(prompt, { json = false } = {}) {
//   const models = chatModels();
//   const ROUNDS = 2;
//   let lastErr;

//   for (let round = 0; round < ROUNDS; round++) {
//     let wait = 0;
//     for (const model of models) {
//       const started = Date.now();
//       try {
//         const res = await withTimeout(
//           ai.models.generateContent({
//             model,
//             contents: prompt,
//             config: json ? { responseMimeType: 'application/json' } : undefined,
//           }),
//           CALL_TIMEOUT_MS,
//           `Model "${model}"`
//         );
//         console.log(`[gemini] ${model} answered in ${Date.now() - started}ms`);
//         return (res.text || '').trim();
//       } catch (err) {
//         lastErr = err;
//         if (statusOf(err) === 404) {
//           console.warn(`[gemini] model "${model}" is not available; trying the next one.`);
//           continue;
//         }
//         if (!isBusy(err)) throw err;
//         console.warn(`[gemini] model "${model}" failed (${statusOf(err)}: ${String(err.message).slice(0, 80)}); trying the next one.`);
//         wait = Math.max(wait, retryDelayMs(err) ?? 0);
//       }
//     }
//     if (round < ROUNDS - 1) await sleep(Math.max(wait, 4000));
//   }
//   throw lastErr;
// }

// export function parseJson(text) {
//   const cleaned = text.replace(/```json|```/g, '').trim();
//   return JSON.parse(cleaned);
// }



// // import { GoogleGenAI } from '@google/genai';

// // const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// // const EMBED_MODEL = () => process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';
// // export const EMBED_DIMS = 768; // must match numDimensions in the Atlas vector index

// // // Chat models to try in order: GEMINI_MODEL first, then GEMINI_FALLBACK_MODELS (comma separated).
// // function chatModels() {
// //   const primary = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
// //   const fallbacks = (process.env.GEMINI_FALLBACK_MODELS || '')
// //     .split(',')
// //     .map((s) => s.trim())
// //     .filter(Boolean);
// //   return [primary, ...fallbacks.filter((m) => m !== primary)];
// // }

// // const EMBED_PER_MIN = 90; // free tier allows 100/min; stay safely below
// // const BATCH = 30;

// // const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// // const statusOf = (err) => err?.status || err?.code;
// // const isBusy = (err) =>
// //   statusOf(err) === 429 || statusOf(err) === 503 || /RESOURCE_EXHAUSTED|UNAVAILABLE/i.test(String(err?.message));

// // // Honour the "retry in 10.8s" hint that Google sends with 429 errors.
// // function retryDelayMs(err) {
// //   const msg = String(err?.message || '');
// //   const m = msg.match(/retry in ([\d.]+)s/i) || msg.match(/"retryDelay":"(\d+)s"/);
// //   return m ? Math.ceil(parseFloat(m[1]) * 1000) + 1000 : null;
// // }

// // async function withRetry(fn, tries = 6) {
// //   let delay = 2000;
// //   for (let i = 0; i < tries; i++) {
// //     try {
// //       return await fn();
// //     } catch (err) {
// //       if (!isBusy(err) || i === tries - 1) throw err;
// //       await sleep(retryDelayMs(err) ?? delay);
// //       delay *= 2;
// //     }
// //   }
// // }

// // // ── Embeddings ───────────────────────────────────────────────────────────────
// // // Sliding one-minute window so we never send more than EMBED_PER_MIN items per minute.
// // const sent = [];
// // async function waitForQuota(n) {
// //   for (;;) {
// //     const now = Date.now();
// //     while (sent.length && now - sent[0].t > 60000) sent.shift();
// //     const used = sent.reduce((s, x) => s + x.n, 0);
// //     if (used + n <= EMBED_PER_MIN) {
// //       sent.push({ t: now, n });
// //       return;
// //     }
// //     await sleep(sent[0].t + 60000 - now + 250);
// //   }
// // }

// // export async function embed(texts, taskType = 'RETRIEVAL_DOCUMENT') {
// //   const out = [];
// //   for (let i = 0; i < texts.length; i += BATCH) {
// //     const slice = texts.slice(i, i + BATCH);
// //     await waitForQuota(slice.length);
// //     const res = await withRetry(() =>
// //       ai.models.embedContent({
// //         model: EMBED_MODEL(),
// //         contents: slice,
// //         config: { taskType, outputDimensionality: EMBED_DIMS },
// //       })
// //     );
// //     for (const e of res.embeddings) out.push(normalize(e.values));
// //   }
// //   return out;
// // }

// // // Truncated (768-dim) Gemini embeddings should be normalised for cosine similarity.
// // function normalize(v) {
// //   const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
// //   return v.map((x) => x / n);
// // }

// // // ── Text generation ──────────────────────────────────────────────────────────
// // // Tries each model in turn. If every model is busy, waits and goes round again.
// // export async function generate(prompt, { json = false } = {}) {
// //   const models = chatModels();
// //   const ROUNDS = 3;
// //   let lastErr;

// //   for (let round = 0; round < ROUNDS; round++) {
// //     let wait = 0;
// //     for (const model of models) {
// //       try {
// //         const res = await ai.models.generateContent({
// //           model,
// //           contents: prompt,
// //           config: json ? { responseMimeType: 'application/json' } : undefined,
// //         });
// //         return (res.text || '').trim();
// //       } catch (err) {
// //         lastErr = err;
// //         if (statusOf(err) === 404) {
// //           console.warn(`Model "${model}" is not available; trying the next one.`);
// //           continue;
// //         }
// //         if (!isBusy(err)) throw err;
// //         console.warn(`Model "${model}" is busy (${statusOf(err)}); trying the next one.`);
// //         wait = Math.max(wait, retryDelayMs(err) ?? 0);
// //       }
// //     }
// //     if (round < ROUNDS - 1) await sleep(Math.max(wait, 4000 * (round + 1)));
// //   }
// //   throw lastErr;
// // }

// // export function parseJson(text) {
// //   const cleaned = text.replace(/```json|```/g, '').trim();
// //   return JSON.parse(cleaned);
// // }