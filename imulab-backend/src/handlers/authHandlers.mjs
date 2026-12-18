import crypto from "node:crypto";
import { findUserByEmail, findUserById } from "../lab/db.mjs";
import { toUserDto } from "../auth/userDto.mjs";
import { isDemoRuntime } from "../env.mjs";

export async function handleAuthLogin({ req, res, readJsonBody, sendJson, sendError }) {
  if (!isDemoRuntime()) {
    sendJson(res, 503, { error: "Authentication is unavailable." });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    sendError(res, 400, "Invalid JSON body.");
    return;
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const user = findUserByEmail(email);
  if (!email || !password || !user || user.password !== password) {
    sendJson(res, 401, null);
    return;
  }

  sendJson(res, 200, {
    token: `imulab_${user.id}_${crypto.randomBytes(8).toString("hex")}`,
    user: toUserDto(user),
  });
}

export function handleGetUserByEmail({ res, sendJson }) {
  sendJson(res, 403, { error: "User lookup is unavailable." });
}

export function handleGetUsersByRole({ res, sendJson }) {
  sendJson(res, 403, { error: "User lookup is unavailable." });
}

export function handleUpdateProfilePhoto({ res, userId, body, sendJson }) {
  const user = findUserById(userId);
  if (!user) {
    sendJson(res, 200, null);
    return;
  }
  user.avatarUrl = body?.avatarUrl ?? null;
  sendJson(res, 200, toUserDto(user));
}
