import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    trim: true, 
    minlength: 2,
    maxlength: 120 },
  email: {
     type: String, 
     required: true, 
     unique: true,
     lowercase: true, 
     trim: true,
     maxlength: 254,
     match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  passwordHash: { 
    type: String,
    required: true,
     minlength: 8,
     select: false },
  role: {
     type: String,
      enum: ['admin', 'member'],
       default: 'member' }
});

const User = mongoose.model('User', userSchema, 'users');
export default User;
