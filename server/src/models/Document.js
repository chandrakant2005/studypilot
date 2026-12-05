import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    type: { type: String, enum: ['pdf', 'url'], required: true },
    source: { type: String, default: '' },
    chunkCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Document', documentSchema);
