import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import fileUpload from "express-fileupload";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import mongoSanitize from "express-mongo-sanitize";
import { rateLimit } from "express-rate-limit";

import dbConnection from "./database/dbConnection.js";
import { errorMiddleware } from "./middlewares/error.js";
import messageRouter from "./router/messageRouter.js";
import userRouter from "./router/userRouter.js";
import timelineRouter from "./router/timelineRouter.js";
import applicationRouter from "./router/softwareApplicationRouter.js";
import skillRouter from "./router/skillRouter.js";
import projectRouter from "./router/projectRouter.js";
import articleRouter from "./router/articleRouter.js";
import { v2 as cloudinary } from "cloudinary";

const app = express();

// Cloudinary config (supports CLOUDINARY_URL or separate keys; trimmed to avoid whitespace bugs)
const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const cloudApiKey = process.env.CLOUDINARY_API_KEY?.trim();
const cloudApiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
const hasCloudinaryUrl = Boolean(process.env.CLOUDINARY_URL?.trim());

if (!hasCloudinaryUrl) {
  const missingCloudinaryVars = [
    !cloudName && "CLOUDINARY_CLOUD_NAME",
    !cloudApiKey && "CLOUDINARY_API_KEY",
    !cloudApiSecret && "CLOUDINARY_API_SECRET",
  ].filter(Boolean);

  if (missingCloudinaryVars.length > 0) {
    console.warn(
      `Missing Cloudinary env var(s): ${missingCloudinaryVars.join(", ")}`
    );
  } else {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: cloudApiKey,
      api_secret: cloudApiSecret,
    });
  }
}

// Trust reverse proxy (Render/Vercel) so rate limiting uses real client IPs
app.set("trust proxy", 1);

// Security & Optimization Middlewares
app.use(helmet()); // Sets various HTTP headers for security
app.use(mongoSanitize()); // Prevent NoSQL injection
app.use(compression()); // Compress responses
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev")); // Log requests

// Rate Limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20, // Strict limit for auth & password endpoints
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many auth requests from this IP, please try again after 15 minutes",
  },
});

const messageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many messages from this IP, please try again after 15 minutes",
  },
});

app.use("/api/v1/user/login", authLimiter);
app.use("/api/v1/user/register", authLimiter);
app.use("/api/v1/user/password/forgot", authLimiter);
app.use("/api/v1/user/password/reset", authLimiter);
app.use("/api/v1/user/update/password", authLimiter);
app.use("/api/v1/message", messageLimiter);

const allowedOrigins = (process.env.PORTFOLIO_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "DELETE", "PUT", "PATCH"],
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(
  fileUpload({
    useTempFiles: true,
    tempFileDir: "/tmp/",
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max per file
    abortOnLimit: true,
  })
);

// Routes
app.use("/api/v1/message", messageRouter);
app.use("/api/v1/user", userRouter);
app.use("/api/v1/timeline", timelineRouter);
app.use("/api/v1/softwareapplication", applicationRouter);
app.use("/api/v1/skill", skillRouter);
app.use("/api/v1/project", projectRouter);
app.use("/api/v1/articles", articleRouter);

dbConnection();
app.use(errorMiddleware);

app.listen(process.env.PORT, () => {
  console.log(`Server listening at port ${process.env.PORT}`);
});

export default app;
