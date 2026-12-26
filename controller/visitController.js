import { catchAsyncError } from "../middlewares/catchAsyncError.js";
import { Visit } from "../models/visitSchema.js";

const getTodayKey = () => new Date().toISOString().slice(0, 10);

export const recordVisit = catchAsyncError(async (req, res) => {
  const todayKey = getTodayKey();

  const existing = await Visit.findOne({ key: "site_visits" });

  let visit;
  if (!existing) {
    visit = await Visit.findOneAndUpdate(
      { key: "site_visits" },
      {
        $inc: { total: 1, today: 1 },
        $set: { todayDate: todayKey, lastAcceptedAt: new Date() },
      },
      { new: true, upsert: true }
    );
  } else if (existing.todayDate !== todayKey) {
    visit = await Visit.findOneAndUpdate(
      { key: "site_visits" },
      {
        $inc: { total: 1 },
        $set: { todayDate: todayKey, today: 1, lastAcceptedAt: new Date() },
      },
      { new: true }
    );
  } else {
    visit = await Visit.findOneAndUpdate(
      { key: "site_visits" },
      {
        $inc: { total: 1, today: 1 },
        $set: { lastAcceptedAt: new Date() },
      },
      { new: true }
    );
  }

  res.status(200).json({
    success: true,
    total: visit.total,
    today: visit.today,
  });
});

export const getVisitStats = catchAsyncError(async (req, res) => {
  const todayKey = getTodayKey();
  const visit = await Visit.findOne({ key: "site_visits" }).lean();

  res.status(200).json({
    success: true,
    total: visit?.total || 0,
    today: visit?.todayDate === todayKey ? visit.today : 0,
    lastAcceptedAt: visit?.lastAcceptedAt || null,
  });
});
