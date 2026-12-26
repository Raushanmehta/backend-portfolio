import mongoose from "mongoose";

const visitSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
    default: "site_visits",
  },
  total: {
    type: Number,
    default: 0,
  },
  todayDate: {
    type: String,
    default: "",
  },
  today: {
    type: Number,
    default: 0,
  },
  lastAcceptedAt: {
    type: Date,
    default: Date.now,
  },
});

export const Visit = mongoose.model("Visit", visitSchema);
