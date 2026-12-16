import express, { type Express } from "express";
import type { ErrorRequestHandler } from "express";
import pinoHttp from "pino-http";
import type { RequestWithApiKeyUser } from "./lib/auth";
import { clerkMiddleware } from "@clerk/express";
import router from "./routes";
import { logger } from "./lib/logger";
import { securityHeaders } from "./middlewares/securityHeaders";
import { auditMiddleware } from "./middlewares/auditMiddleware";
import { apiKeyAuth } from "./middlewares/apiKeyAuth";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

app.use(securityHeaders);

// The web client uses the same origin in development and production.
// Integrations authenticate with a bearer key, never a browser cookie.
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use("/api", apiKeyAuth);
const session = clerkMiddleware();
app.use("/api", (req: RequestWithApiKeyUser, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.apiKeyUserId || req.path === "/healthz") return next();
  const { CLERK_SECRET_KEY: secret, CLERK_PUBLISHABLE_KEY: key } = process.env;
  if (!secret || !key || secret === "sk_test_xxx" || key === "pk_test_xxx") {
    return res.status(503).json({ error: "Workspace sign-in needs configuration" });
  }
  return session(req, res, next);
});
app.use(auditMiddleware);
app.use("/api", router);

const handleError: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
  if (status === 500) req.log.error({ errorType: err.name }, "API request failed");
  res.status(status).json({ error: status === 500 ? "Internal server error" : "Invalid request" });
};
app.use(handleError);

export default app;
