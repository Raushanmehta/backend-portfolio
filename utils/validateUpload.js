import ErrorHandler from "../middlewares/error.js";

const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ICON_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  "image/svg+xml",
]);

const RESUME_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  "application/pdf",
]);

export const assertValidUpload = (file, allowedTypes, label = "File") => {
  if (!file || !file.mimetype || !allowedTypes.has(file.mimetype)) {
    throw new ErrorHandler(
      `Invalid ${label} type. Allowed: ${Array.from(allowedTypes).join(", ")}`,
      400
    );
  }
};

export const UPLOAD_TYPES = {
  IMAGE: IMAGE_MIME_TYPES,
  ICON: ICON_MIME_TYPES,
  RESUME: RESUME_MIME_TYPES,
};
