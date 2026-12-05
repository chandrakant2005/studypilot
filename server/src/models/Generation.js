import mongoose from 'mongoose';

const generationSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    docId: { type: String, required: true },
    docName: { type: String, default: '' },
    type: { type: String, enum: ['questions', 'summary'], required: true },
    params: { type: mongoose.Schema.Types.Mixed, default: {} },
    output: { type: mongoose.Schema.Types.Mixed, required: true }, // array for questions, string for summary
  },
  { timestamps: true }
);

export default mongoose.model('Generation', generationSchema);
