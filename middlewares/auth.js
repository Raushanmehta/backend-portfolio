import {User} from "../models/userSchema.js"
import {catchAsyncError} from "./catchAsyncError.js"
import ErrorHandler from "./error.js"
import  jwt from "jsonwebtoken"

export const isAuthenticated = catchAsyncError(async (req, res, next) => {
  const { token } = req.cookies;
  if (!token) {
    return next(new ErrorHandler("User Not Authenticated!", 401));
  }
  const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
  req.user = await User.findById(decoded.id);
  if (!req.user) {
    return next(new ErrorHandler("User not found!", 401));
  }
  if (req.user.role && req.user.role !== "admin") {
    return next(new ErrorHandler("Forbidden: Admin access required!", 403));
  }
  next();
});