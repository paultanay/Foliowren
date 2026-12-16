import { Router } from "express";
import { getAuthContext } from "../lib/auth";
import { db, auditLogsTable } from "@business-shield/db";
import { eq, desc } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const { limit: size = "50", offset: start = "0" } = req.query;
  if (typeof size !== "string" || !/^[1-9]\d{0,2}$/.test(size) || Number(size) > 200 ||
      typeof start !== "string" || !/^\d{1,10}$/.test(start) || Number(start) > 2147483647) {
    return res.status(400).json({ error: "Use a limit of 1 to 200 and a nonnegative integer offset" });
  }
  const limit = Number(size);
  const offset = Number(start);

  const logs = await db
    .select()
    .from(auditLogsTable)
    .where(eq(auditLogsTable.userId, userId))
    .orderBy(desc(auditLogsTable.createdAt), desc(auditLogsTable.id))
    .limit(limit)
    .offset(offset);

  return res.json(logs);
});

export default router;
