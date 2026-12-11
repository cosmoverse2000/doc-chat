import { askSchema } from "@doc-chat/shared";
import { Router } from "express";
import { z } from "zod";

import { requireUser } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { createChat, getChat, listChats } from "../repos/chats.js";
import { askInChat } from "../services/answer.js";

export const chatsRouter = Router();

chatsRouter.use(requireUser);

chatsRouter.get("/", async (req, res) => {
  res.json(await listChats(req.userId));
});

chatsRouter.post("/", async (req, res) => {
  res.status(201).json(await createChat(req.userId));
});

chatsRouter.get("/:id", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const chat = await getChat(req.userId, id);
  if (!chat) throw new AppError(404, "Not found");
  res.json(chat);
});

chatsRouter.post("/:id/messages", async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const { content } = askSchema.parse(req.body);
  res.status(201).json(await askInChat(req.userId, id, content));
});
