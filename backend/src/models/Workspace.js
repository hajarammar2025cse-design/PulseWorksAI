import mongoose from 'mongoose';

const workspaceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  ownerId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', index: true },
  userMappings: [{ type: mongoose.Schema.Types.ObjectId, ref: 'UserMapping' }]
}, { timestamps: true });

workspaceSchema.index({ ownerId: 1, name: 1 }, { unique: true });

export default mongoose.model('Workspace', workspaceSchema, 'workspaces');
