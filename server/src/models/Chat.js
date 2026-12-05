import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    docId: { type: String, required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    sources: { type: [{ snippet: String, page: Number, score: Number }], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('Chat', chatSchema);
