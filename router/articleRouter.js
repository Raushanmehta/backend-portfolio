import express from "express";
import { createArticle, deleteArticle, getAllArticles, getSingleArticle, updateArticle } from "../controller/articleController.js";
import { isAuthenticated } from "../middlewares/auth.js";

const router = express.Router();

router.post("/create", isAuthenticated, createArticle);
router.get("/getall", getAllArticles);
router.get("/:slug", getSingleArticle);
router.put("/:id", isAuthenticated, updateArticle);
router.delete("/:id", isAuthenticated, deleteArticle);

export default router;