import mongoose from 'mongoose';

const userMappingSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', index: true },
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Workspace', index: true },
  role: { type: String, enum: ['admin', 'owner', 'member'], default: 'member' }
}, { timestamps: true });

userMappingSchema.index({ userId: 1, workspaceId: 1 }, { unique: true });

export default mongoose.model('UserMapping', userMappingSchema, 'usermappings');
