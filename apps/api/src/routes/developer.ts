import { Router } from "express";
import { getAuthContext } from "../lib/auth";
import { db, apiKeysTable } from "@business-shield/db";
import { eq, and, desc } from "drizzle-orm";
import type { RequestWithApiKeyUser } from "../lib/auth";
import { CreateApiKeyBody } from "@business-shield/api-zod";
import crypto from "crypto";

const router = Router();

router.use((req: RequestWithApiKeyUser, res, next) => {
  if (req.apiKeyUserId) return res.status(403).json({ error: "A browser session is required to manage keys" });
  return next();
});

function generateApiKey(): { key: string; prefix: string; hash: string } {
  const key = `bsa_${crypto.randomBytes(32).toString("hex")}`;
  const prefix = key.slice(0, 12);
  const hash = crypto.createHash("sha256").update(key).digest("hex");
  return { key, prefix, hash };
}

router.get("/keys", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const keys = await db
    .select({
      id: apiKeysTable.id,
      name: apiKeysTable.name,
      keyPrefix: apiKeysTable.keyPrefix,
      isActive: apiKeysTable.isActive,
      lastUsedAt: apiKeysTable.lastUsedAt,
      expiresAt: apiKeysTable.expiresAt,
      createdAt: apiKeysTable.createdAt,
    })
    .from(apiKeysTable)
    .where(and(eq(apiKeysTable.userId, userId), eq(apiKeysTable.isActive, true)))
    .orderBy(desc(apiKeysTable.createdAt));

  return res.json(keys);
});

router.post("/keys", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const parsed = CreateApiKeyBody.safeParse(req.body);
  if (!parsed.success || !parsed.data.name.trim() || parsed.data.name.length > 120) {
    return res.status(400).json({ error: "A key name of up to 120 characters is required" });
  }
  const { name, expiresAt } = parsed.data;
  if (expiresAt !== undefined && !(Date.parse(expiresAt) > Date.now())) {
    return res.status(400).json({ error: "Expiration must be in the future" });
  }

  const { key, prefix, hash } = generateApiKey();

  const [created] = await db
    .insert(apiKeysTable)
    .values({
      userId,
      name: name.trim(),
      keyHash: hash,
      keyPrefix: prefix,
      isActive: true,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    })
    .returning({
      id: apiKeysTable.id,
      name: apiKeysTable.name,
      keyPrefix: apiKeysTable.keyPrefix,
      isActive: apiKeysTable.isActive,
      createdAt: apiKeysTable.createdAt,
    });

  return res.status(201).json({ ...created, key });
});

router.delete("/keys/:id", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = parseInt(req.params.id);
  const [revoked] = await db
    .update(apiKeysTable)
    .set({ isActive: false })
    .where(and(eq(apiKeysTable.id, id), eq(apiKeysTable.userId, userId), eq(apiKeysTable.isActive, true)))
    .returning({ id: apiKeysTable.id });
  if (!revoked) return res.status(404).json({ error: "Key not found" });

  return res.status(204).send();
});

export default router;
