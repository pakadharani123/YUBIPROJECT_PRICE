import mongoose from 'mongoose';
export let dbReady = false;
const Result = mongoose.model('PricingResult', new mongoose.Schema({
  inputHash: String, input: Object, output: Object, engineVersion: { type: String, default: '1.0.0' } }, { timestamps: true }));
const Bond = mongoose.model('Bond', new mongoose.Schema({}, { strict: false, timestamps: true }));
export async function connect() {
  if (!process.env.MONGO_URI) return console.log('No MONGO_URI: running with in-memory history');
  try { await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 }); dbReady = true; console.log('MongoDB connected'); }
  catch (e) { console.error('MongoDB failed, using memory:', e.message); }
}
export const saveResult = (doc) => dbReady && Result.create(doc).catch(() => {});
export const listResults = () => Result.find().sort({ createdAt: -1 }).limit(100).lean();
export const saveBond = (b) => Bond.create(b);
export const listBonds = () => Bond.find().sort({ createdAt: -1 }).lean();
export const deleteBond = (id) => Bond.findByIdAndDelete(id);
