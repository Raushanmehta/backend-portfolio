import express from "express";
import { getVisitStats, recordVisit } from "../controller/visitController.js";
import { isAuthenticated } from "../middlewares/auth.js";

const router = express.Router();

router.post("/accept", recordVisit);
router.get("/stats", isAuthenticated, getVisitStats);

export default router;
