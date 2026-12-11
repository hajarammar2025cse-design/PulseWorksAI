import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  title: { 
    type: String, 
    required: true, 
    trim: true, 
    minlength: 3, 
    maxlength: 120 
  },
  owner: {
    type: String,
    trim: true,
    maxlength: 120,
    default: ''
  },
  description: {
    type: String,
    trim: true,
    maxlength: 5000,
    default: ''
  },
  status:{
     type: String,
      enum: ['To do', 'Doing', 'Done'], 
      default: 'To do' },
  attachments: [{
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    resourceType: { type: String },
    accessType: { type: String, enum: ['upload', 'authenticated'], default: 'upload' },
    name: { type: String, required: true, maxlength: 255 },
    mimeType: { type: String, default: 'application/octet-stream' },
    size: { type: Number, default: 0 }
  }],
  userId:{
        type:mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User',
        index: true
    }
});

export default mongoose.model('Task', taskSchema, 'tasks');
