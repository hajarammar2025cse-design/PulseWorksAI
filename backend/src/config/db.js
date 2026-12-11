import mongoose from 'mongoose';

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI?.trim();
  if (!mongoUri || !/^mongodb(?:\+srv)?:\/\//i.test(mongoUri)) {
    throw new Error('MONGO_URI must be a valid mongodb:// or mongodb+srv:// connection string.');
  }
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 });
  console.log('MongoDB connected');
};

export default connectDB;
