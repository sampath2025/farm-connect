import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/session";

export const { GET, POST } = toNextJsHandler(auth);
