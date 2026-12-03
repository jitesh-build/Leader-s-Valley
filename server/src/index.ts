// server/src/index.ts
import express, { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import http from "http";
import { connectDB } from "./db";
import { initSocket } from "./socket";
import warsRouter from "./routes/wars";
import slotsRouter from "./routes/slots";
import enemyScoutsRouter from "./routes/enemyScouts";
import clashRouter from "./routes/clash";
import authRouter from "./routes/auth";
import accountDataRouter from "./routes/accountData";
import accountClanRouter from "./routes/accountClan";
import { startHistoryRecorder } from "./services/clanHistory";
import { startCwlMaintenance } from "./services/cwlMaintenance";
import { startAttackTracker } from "./services/attackTimes";
import { HttpError } from "./asyncHandler";

dotenv.config();

const PORT = Number(process.env.PORT ?? 4000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(
      `fix the environment variables`
    );
  }
  return value;
}

const MONGODB_URI = requireEnv("MONGODB_URI");

const app = express();

app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
// 300kb covers the 200kb account-data items with room for JSON overhead; the routes enforce their own tighter limits.
app.use(express.json({ limit: "300kb" }));
app.use(cookieParser());

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

app.use("/api/wars", warsRouter);
app.use("/api", slotsRouter);
app.use("/api", enemyScoutsRouter);
app.use("/api/clash", clashRouter);
app.use("/api/auth", authRouter);
app.use("/api/account/data", accountDataRouter);
app.use("/api/account/clans", accountClanRouter);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});

const errorHandler: ErrorRequestHandler = (err, _req, res, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // eslint-disable-next-line no-console
  // console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
app.use(errorHandler);

// Socket.IO needs to attach to the raw http.Server (not the Express app
// instance) so it can hijack the upgrade handshake for websocket connections.
const httpServer = http.createServer(app);
initSocket(httpServer);

async function main(): Promise<void> {
  await connectDB(MONGODB_URI);
  // saves finished wars / CWL rounds / donations of connected clans every 30 minutes, even when nobody has the site open
  startHistoryRecorder();
  // refreshes CWL rule breakers and deletes CWL wars 12 hours after their battle day ended
  startCwlMaintenance();
  // notes when each war attack first shows up, so "first 12 hours" rules still work after the window has passed
  startAttackTracker();
  httpServer.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`server is running sucessfully`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("[server] failed to start", err);
  process.exit(1);
});