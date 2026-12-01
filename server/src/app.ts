// server/src/app.ts
import express, { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { connectDB } from "./db";
import warsRouter from "./routes/wars";
import slotsRouter from "./routes/slots";
import enemyScoutsRouter from "./routes/enemyScouts";
import clashRouter from "./routes/clash";
import authRouter from "./routes/auth";
import accountDataRouter from "./routes/accountData";
import accountClanRouter from "./routes/accountClan";
import { HttpError } from "./asyncHandler";

const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(
      `fix environment variables`
    );
  }
  return value;
}

const MONGODB_URI = requireEnv("MONGODB_URI");

// Kick off the DB connection once at module load. On a serverless platform
// this module can stay warm across invocations, so every request reuses
// the same connection promise instead of reconnecting each time.
const dbReady = connectDB(MONGODB_URI);

const app = express();

// Render runs behind a proxy: needed so rate limiting (and cookies with Secure) see the real request
app.set("trust proxy", 1);

app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
// 300kb covers the 200kb account-data items with room for JSON overhead; the routes enforce their own tighter limits.
app.use(express.json({ limit: "300kb" }));
app.use(cookieParser());

app.use(async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await dbReady;
    next();
  } catch (err) {
    next(err);
  }
});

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
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
app.use(errorHandler);

export default app;