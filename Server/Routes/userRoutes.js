import express from "express";
import { auth } from "../Middleware/auth.js";
import {
  getPublishedCreations,
  getUserCreations,
  toggleLikedCreations,
} from "../Controller/userController.js";

const userRouter = express.Router();

userRouter.get("/get-user-creations", auth, getUserCreations);
userRouter.get("/get-published-creations", auth, getPublishedCreations);
userRouter.post("/toggle-liked-creations", auth, toggleLikedCreations);

export default userRouter;
