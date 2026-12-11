import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, required: true, maxlength: 40 },
  message: { type: String, required: true, maxlength: 240 }
}, { timestamps: true });
export default mongoose.model('WorkspaceActivity', schema);
