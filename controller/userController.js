import { catchAsyncError } from "../middlewares/catchAsyncError.js";
import ErrorHandler from "../middlewares/error.js";
import { User } from "../models/userSchema.js";
import { v2 as cloudinary } from "cloudinary";
import { generateToken } from "../utils/jwtToken.js";
import { sendEmail } from "../utils/sendEmail.js";
import { assertValidUpload, UPLOAD_TYPES } from "../utils/validateUpload.js";
import crypto from "crypto";

export const register = catchAsyncError(async (req, res, next) => {
  if (process.env.ALLOW_REGISTRATION !== "true") {
    return next(new ErrorHandler("Registration is disabled.", 403));
  }
  if (!req.files || !req.files.avatar || !req.files.resume) {
    return next(new ErrorHandler("Avatar And Resume Are Required!", 400));
  }
  const { avatar, resume } = req.files;
  assertValidUpload(avatar, UPLOAD_TYPES.IMAGE, "avatar image");
  assertValidUpload(resume, UPLOAD_TYPES.RESUME, "resume file");

  const cloudinaryResponseForAvatar = await cloudinary.uploader.upload(
    avatar.tempFilePath,
    { folder: "AVATARS" }
  );
  if (!cloudinaryResponseForAvatar || cloudinaryResponseForAvatar.error) {
    return next(new ErrorHandler("Failed to upload avatar to Cloudinary", 500));
  }

  const cloudinaryResponseForResume = await cloudinary.uploader.upload(
    resume.tempFilePath,
    { folder: "MY_RESUME" }
  );
  if (!cloudinaryResponseForResume || cloudinaryResponseForResume.error) {
    return next(new ErrorHandler("Failed to upload resume to Cloudinary", 500));
  }

  const {
    fullName,
    email,
    phone,
    aboutMe,
    password,
    portfolioURL,
    githubURL,
    leetcodeURL,
    linkedInURL,
    facebookURL,
    instagramURL,
  } = req.body;
  const user = await User.create({
    fullName,
    email,
    phone,
    aboutMe,
    password,
    portfolioURL,
    githubURL,
    leetcodeURL,
    linkedInURL,
    facebookURL,
    instagramURL,
    avatar: {
      public_id: cloudinaryResponseForAvatar.public_id,
      url: cloudinaryResponseForAvatar.secure_url,
    },
    resume: {
      public_id: cloudinaryResponseForResume.public_id,
      url: cloudinaryResponseForResume.secure_url,
    },
  });

  generateToken(user, "User Registered!", 201, res);
});
// USER LOGGED IN
export const login = catchAsyncError(async (req, res, next) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return next(new ErrorHandler("Email And Password Are Required!", 400));
  }

  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    return next(new ErrorHandler("Invalid Email Or Password!", 401));
  }

  const isPasswordMatched = await user.comparePassword(password);
  if (!isPasswordMatched) {
    return next(new ErrorHandler("Invalid Email Or Password!", 401));
  }

  generateToken(user, "Logged In", 200, res);
});

// USER LOGOUT
export const logout = catchAsyncError(async (req, res, next) => {
  res
    .status(200)
    .cookie("token", "", {
      expires: new Date(Date.now()),
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "None" : "Lax",
    })
    .json({
      success: true,
      message: "Logged Out",
    });
});

// GETUSER
export const getUser = catchAsyncError(async (req, res, next) => {
  const user = req.user;
  res.status(200).json({
    success: true,
    user,
  });
});

//UPDATE PROFILE

export const updateProfile = catchAsyncError(async (req, res, next) => {
  const allowedFields = [
    "fullName",
    "email",
    "phone",
    "aboutMe",
    "portfolioURL",
    "githubURL",
    "leetcodeURL",
    "linkedInURL",
    "facebookURL",
    "instagramURL",
  ];
  const newUserdata = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      newUserdata[field] = req.body[field];
    }
  }

  if (req.files && req.files.avatar) {
    const avatar = req.files.avatar;
    assertValidUpload(avatar, UPLOAD_TYPES.IMAGE, "avatar image");
    const user = await User.findById(req.user.id);
    if (user?.avatar?.public_id) {
      await cloudinary.uploader.destroy(user.avatar.public_id);
    }
    const cloudinaryResponse = await cloudinary.uploader.upload(
      avatar.tempFilePath,
      { folder: "AVATARS" }
    );
    newUserdata.avatar = {
      public_id: cloudinaryResponse.public_id,
      url: cloudinaryResponse.secure_url,
    };
  }

  if (req.files && req.files.resume) {
    const resume = req.files.resume;
    assertValidUpload(resume, UPLOAD_TYPES.RESUME, "resume file");
    const user = await User.findById(req.user.id);
    if (user?.resume?.public_id) {
      await cloudinary.uploader.destroy(user.resume.public_id);
    }
    const cloudinaryResponse = await cloudinary.uploader.upload(
      resume.tempFilePath,
      { folder: "MY_RESUME" }
    );
    newUserdata.resume = {
      public_id: cloudinaryResponse.public_id,
      url: cloudinaryResponse.secure_url,
    };
  }
  const user = await User.findByIdAndUpdate(req.user.id, newUserdata, {
    new: true,
    runValidators: true,
    useFindAndModify: false,
  });
  res.status(200).json({
    success: true,
    message: "Profile Updated!",
    user,
  });
});

//UPDATE PASSWORD
export const updatePassword = catchAsyncError(async (req, res, next) => {
  const { currentPassword, newPassword, confirmNewPassword } = req.body;
  if (!currentPassword || !newPassword || !confirmNewPassword) {
    return next(new ErrorHandler("Please Fill All Fields.", 400));
  }
  const user = await User.findById(req.user.id).select("+password");
  const isPasswordMatched = await user.comparePassword(currentPassword);
  if (!isPasswordMatched) {
    return next(new ErrorHandler("Incorrect Current Password.", 400));
  }
  if (newPassword !== confirmNewPassword) {
    return next(
      new ErrorHandler(
        "New Password And Confirm New Password Do Not Match.",
        400
      )
    );
  }
  user.password = newPassword;
  await user.save();
  res.status(200).json({
    success: true,
    message: "Password Update!",
  });
});

//GET  USER PORTFOLIO (only safe public fields — never leak reset tokens or private fields)
export const getUserForPortfolio = catchAsyncError(async (req, res, next) => {
  const publicFields =
    "fullName aboutMe avatar resume portfolioURL githubURL leetcodeURL linkedInURL facebookURL instagramURL";
  const id = process.env.PORTFOLIO_USER_ID?.trim();

  let user = id ? await User.findById(id).select(publicFields) : null;
  if (!user) {
    user = await User.findById("68c0972d6d46cfa8b3d8ee34").select(publicFields);
  }
  if (!user) {
    // Fallback if DB user document was recreated with a new _id
    user = await User.findOne().select(publicFields);
  }

  if (!user) {
    return next(new ErrorHandler("Portfolio user not found!", 404));
  }

  res.status(200).json({
    success: true,
    user,
  });
});

// FORTGET PASSWORD

export const forgetPassword = catchAsyncError(async (req, res, next) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) {
    return next(new ErrorHandler("User not found!", 404));
  }
  const resetToken = user.getResetPasswordToken();
  await user.save({ validateBeforeSave: false });
  const resetBaseUrl = (process.env.PORTFOLIO_URL || "")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  const resetPasswordUrl = `${resetBaseUrl}/password/reset/${resetToken}`;
  const message = `Your Reset Password Token is:-\n\n ${resetPasswordUrl}\n\n If you've not request for this please ignore it.`;

  try {
    await sendEmail({
      email: user.email,
      subject: "Personal Portfolio Dashboard Recovery Password",
      message,
    });
    res.status(200).json({
      success: true,
      message: `Email sent to ${user.email} successfully`,
    });
  } catch (error) {
    user.resetPasswordExpire = undefined;
    user.resetPasswordToken = undefined;
    await user.save({ validateBeforeSave: false });
    return next(new ErrorHandler(error.message, 500));
  }
});
//RESET PASSWORD
export const resetPassword = catchAsyncError(async (req, res, next) => {
  const { token } = req.params;
  const resetPasswordToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

   
    
    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() },
    });


    if (!user) {
      return next(
        new ErrorHandler(
          "Reset password token is invalid or has been expire",
          400
        )
      );
    }
  if (req.body.password !== req.body.confirmPassword) {
    return next(new ErrorHandler("Password & Confirm Password Do not Match.", 400));
  }
  user.password = req.body.password;
  user.resetPasswordExpire = undefined;
  user.resetPasswordToken = undefined;
  await user.save();
  generateToken(user, "Reset Password Successfully", 200, res);
});


