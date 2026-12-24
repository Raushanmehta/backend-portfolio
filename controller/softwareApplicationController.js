import { catchAsyncError } from "../middlewares/catchAsyncError.js";
import ErrorHandler from "../middlewares/error.js";
import { SoftwareApplication } from "../models/softwareApplicationSchema.js";
import { v2 as cloudinary } from "cloudinary";
import { assertValidUpload, UPLOAD_TYPES } from "../utils/validateUpload.js";

export const addNewApplication = catchAsyncError(async (req, res, next) => {
  if (!req.files || !req.files.svg) {
    return next(
      new ErrorHandler("Software Application Icons/Svg Required!", 400)
    );
  }
  const { svg } = req.files;
  assertValidUpload(svg, UPLOAD_TYPES.ICON, "application icon");
  const { name } = req.body;

  if (!name) {
    return next(new ErrorHandler("Software's Name is Required!", 400));
  }

  const cloudinaryResponse = await cloudinary.uploader.upload(
    svg.tempFilePath,
    { folder: "PORTFOLIO_SOFTWARE_APPLICATION" }
  );
  if (!cloudinaryResponse || cloudinaryResponse.error) {
    console.error(
      "Cloudinary Error:",
      cloudinaryResponse.error || "Unknown Cloudinary Error"
    );
     return next(new ErrorHandler("Failed to upload SVG to Cloudinary", 500));
  }
  const softwareApplication = await SoftwareApplication.create({
    name,
    svg: {
      public_id: cloudinaryResponse.public_id,
      url: cloudinaryResponse.secure_url,
    },
  });
  res.status(200).json({
    success: true,
    message: "New Software Application Added!",
    softwareApplication,
  });
});
export const deleteApplication = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  const softwareApplication = await SoftwareApplication.findById(id);
  if (!softwareApplication) {
    return next(new ErrorHandler("Software Application Not Found!", 404));
  }
  const softwareApplicationSvgId = softwareApplication.svg.public_id;
  await cloudinary.uploader.destroy(softwareApplicationSvgId);
  await softwareApplication.deleteOne();
  res.status(200).json({
    success: true,
    message: "Software Application is Deleted!",
  });
});


export const getAllApplication = catchAsyncError(async (req, res, next) => {
  const softwareApplications = await SoftwareApplication.find();
  res.status(200).json({
    success: true,
    softwareApplications,
  });
});


