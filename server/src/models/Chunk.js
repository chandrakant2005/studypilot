import mongoose from 'mongoose';

// One row per text chunk. The `embedding` field is indexed by Atlas Vector Search.
const chunkSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  docId: { type: String, required: true, index: true },
  source: { type: String, default: '' },
  page: { type: Number, default: null },
  text: { type: String, required: true },
  embedding: { type: [Number], required: true },
});

export default mongoose.model('Chunk', chunkSchema);
