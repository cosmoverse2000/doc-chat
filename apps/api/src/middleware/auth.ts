import { fromNodeHeaders } from "better-auth/node";
import type { RequestHandler } from "express";

import { auth } from "../auth.js";
import { AppError } from "./errors.js";

declare module "express-serve-static-core" {
  interface Request {
    userId: string;
  }
}

export const requireUser: RequestHandler = async (req, _res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session) throw new AppError(401, "Unauthorized");
  req.userId = session.user.id;
  next();
};
