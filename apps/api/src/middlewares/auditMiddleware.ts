import { type Response, type NextFunction } from "express";
import { getAuthContext, type RequestWithApiKeyUser } from "../lib/auth";
import { db, auditLogsTable } from "@business-shield/db";

const AUDITED_ROUTES: { method: string; pattern: RegExp; action: string; resource: string }[] = [
  { method: "POST",   pattern: /^\/api\/websites$/,                     action: "website.create",   resource: "website" },
  { method: "DELETE", pattern: /^\/api\/websites\/\d+$/,                action: "website.delete",   resource: "website" },
  { method: "POST",   pattern: /^\/api\/websites\/\d+\/scans$/,          action: "scan.trigger",     resource: "scan" },
  { method: "POST",   pattern: /^\/api\/policies\/generate$/,            action: "policy.generate",  resource: "policy" },
  { method: "DELETE", pattern: /^\/api\/policies\/\d+$/,                 action: "policy.delete",    resource: "policy" },
  { method: "POST",   pattern: /^\/api\/(?:reports\/)?scans\/\d+\/report$/,   action: "report.generate",  resource: "report" },
  { method: "POST",   pattern: /^\/api\/team\/members$/,                 action: "team.invite",      resource: "team_member" },
  { method: "DELETE", pattern: /^\/api\/team\/members\/\d+$/,            action: "team.remove",      resource: "team_member" },
  { method: "POST",   pattern: /^\/api\/developer\/keys$/,               action: "api_key.create",   resource: "api_key" },
  { method: "DELETE", pattern: /^\/api\/developer\/keys\/\d+$/,          action: "api_key.revoke",   resource: "api_key" },
  { method: "PATCH", pattern: /^\/api\/websites\/\d+$/, action: "website.update", resource: "website" },
  { method: "PATCH", pattern: /^\/api\/findings\/\d+\/fix$/, action: "finding.fix", resource: "finding" },
  { method: "PUT", pattern: /^\/api\/websites\/\d+\/monitoring$/, action: "monitoring.update", resource: "monitoring" },
];

export function auditMiddleware(req: RequestWithApiKeyUser, res: Response, next: NextFunction) {
  const path = req.path.toLowerCase().replace(/\/$/, "");
  const match = AUDITED_ROUTES.find(r => r.method === req.method && r.pattern.test(path));
  if (!match) return next();

  const { userId } = getAuthContext(req);
  if (!userId) return next();
  const actor = req.apiKeyUserId ? "api_key" : "session";
  let resourceId = path.match(/\/(\d+)$/)?.[1];
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (body?.id != null) resourceId = String(body.id);
    return originalJson(body);
  };

  // 204 deletes do not emit a JSON response.
  res.once("finish", () => {
    if (res.statusCode < 200 || res.statusCode >= 300) return;
    db.insert(auditLogsTable).values({
      userId, action: match.action, resource: match.resource, resourceId,
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers["user-agent"],
      metadata: { method: req.method, path, status: res.statusCode, actor },
    }).catch(() => req.log.error({ action: match.action }, "Audit write failed"));
  });
  next();
}
