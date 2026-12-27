import { catchAsyncError } from "../middlewares/catchAsyncError.js";
import ErrorHandler from "../middlewares/error.js";
import { v2 as cloudinary } from "cloudinary";
import { Project } from "../models/projectSchema.js";
import { assertValidUpload, UPLOAD_TYPES } from "../utils/validateUpload.js";

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(String(value).trim());
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname.includes(".")
    );
  } catch {
    return false;
  }
};

const isValidGithubUrl = (value) => {
  try {
    const parsed = new URL(String(value).trim());
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (host === "github.com" || host === "www.github.com") &&
      parsed.pathname.length > 1
    );
  } catch {
    return false;
  }
};

export const addNewProject = catchAsyncError(async (req, res, next) => {
  if (!req.files || !req.files.projectBanner) {
    return next(new ErrorHandler("Project Banner Image Required!", 400));
  }
  const { projectBanner } = req.files;
  assertValidUpload(projectBanner, UPLOAD_TYPES.IMAGE, "project banner");
  const {
    title,
    date,
    description,
    challenges,
    gitRepoLink,
    projectLink,
    technologies,
    stack,
    deployed,
  } = req.body;

  if (
    !title ||
    !date ||
    !description ||
    !challenges ||
    !gitRepoLink ||
    !projectLink ||
    !technologies ||
    !stack ||
    !deployed
  ) {
    return next(new ErrorHandler("Please Provide All Details!", 400));
  }
  if (Number.isNaN(Date.parse(date))) {
    return next(new ErrorHandler("Please provide a valid project date!", 400));
  }
  if (!isValidGithubUrl(gitRepoLink)) {
    return next(
      new ErrorHandler(
        "Please provide a valid GitHub repository URL (https://github.com/...)",
        400
      )
    );
  }
  if (!isValidHttpUrl(projectLink)) {
    return next(
      new ErrorHandler(
        "Please provide a valid Live Project URL (https://... or http://...)",
        400
      )
    );
  }
  const cloudinaryResponse = await cloudinary.uploader.upload(
    projectBanner.tempFilePath,
    { folder: "PROJECT IMAGES" }
  );
  if (!cloudinaryResponse || cloudinaryResponse.error) {
    console.error(
      "Cloudinary Error:",
      cloudinaryResponse.error || "Unknown Cloudinary error"
    );
    return next(new ErrorHandler("Failed to upload Banner to Cloudinary", 500));
  }
  const deployedValue =
  deployed === true ||
  deployed === "true" ||
  deployed === "yes";

  const project = await Project.create({
    title,
    date,
    description,
    challenges,
    gitRepoLink,
    projectLink,
    technologies,
    stack,
    deployed : deployedValue,
    projectBanner: {
      public_id: cloudinaryResponse.public_id,
      url: cloudinaryResponse.secure_url,
    },
  });
  res.status(201).json({
    success: true,
    message: "New Project Added!",
    project,
  });
});

export const updateProject = catchAsyncError(async (req, res, next) => {
  if (req.body.date !== undefined && Number.isNaN(Date.parse(req.body.date))) {
    return next(new ErrorHandler("Please provide a valid project date!", 400));
  }
  if (
    req.body.gitRepoLink !== undefined &&
    !isValidGithubUrl(req.body.gitRepoLink)
  ) {
    return next(
      new ErrorHandler(
        "Please provide a valid GitHub repository URL (https://github.com/...)",
        400
      )
    );
  }
  if (
    req.body.projectLink !== undefined &&
    !isValidHttpUrl(req.body.projectLink)
  ) {
    return next(
      new ErrorHandler(
        "Please provide a valid Live Project URL (https://... or http://...)",
        400
      )
    );
  }
  const newProjectData = {
    title: req.body.title,
    date: req.body.date,
    description: req.body.description,
    challenges: req.body.challenges,
    gitRepoLink: req.body.gitRepoLink,
    projectLink: req.body.projectLink,
    technologies: req.body.technologies,
    stack: req.body.stack,
    deployed: req.body.deployed,
  };
  const project = await Project.findById(req.params.id);
  if (!project) {
    return next(new ErrorHandler('Project not found', 404));
  }
  if (req.files && req.files.projectBanner) {
    const projectBanner = req.files.projectBanner;
    assertValidUpload(projectBanner, UPLOAD_TYPES.IMAGE, "project banner");
    const projectBannerId = project.projectBanner.public_id;
    await cloudinary.uploader.destroy(projectBannerId);
    const cloudinaryResponse = await cloudinary.uploader.upload(
      projectBanner.tempFilePath,
      { folder: "PROJECT IMAGES" }
    );
    newProjectData.projectBanner = {
      public_id: cloudinaryResponse.public_id,
      url: cloudinaryResponse.secure_url,
    };
  }
  const updatedProject = await Project.findByIdAndUpdate(
    req.params.id,
    newProjectData,
    {
      new: true,
      runValidators: true,
      useFindAndModify: false,
    }
  );
  res.status(200).json({
    success: true,
    message: "Project Updated!",
    project: updatedProject,
  });
});

export const deleteProject = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  const project = await Project.findById(id);
  if (!project) {
    return next(new ErrorHandler("Already Deleted!", 404));
  }
  const projectImageId = project.projectBanner.public_id;
  await cloudinary.uploader.destroy(projectImageId);
  await project.deleteOne();
  res.status(200).json({
    success: true,
    message: "Project Deleted!",
  });
});

export const getAllProjects = catchAsyncError(async (req, res, next) => {
  const projects = await Project.find();
  res.status(200).json({
    success: true,
    projects,
  });
});

export const getSingleProject = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  const project = await Project.findById(id);
  if (!project) {
    return next(new ErrorHandler("Project not found", 404));
  }
  res.status(200).json({
    success: true,
    project,
  });
});
