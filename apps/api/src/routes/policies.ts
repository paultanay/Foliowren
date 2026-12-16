import { Router } from "express";
import { getAuthContext } from "../lib/auth";
import { normalizePolicyWebsiteUrl } from "../lib/policyWebsite";
import { db, policiesTable, websitesTable, organizationsTable } from "@business-shield/db";
import { eq, and, desc } from "drizzle-orm";
import { buildPolicyContent, policyInput, policyLabels } from "../lib/policyDraft";

const router = Router();

router.get("/", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const policies = await db
    .select()
    .from(policiesTable)
    .where(eq(policiesTable.userId, userId))
    .orderBy(desc(policiesTable.createdAt));

  return res.json(policies);
});

router.post("/generate", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const parsed = policyInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid policy details", fields: parsed.error.flatten().fieldErrors });

  const { type, companyName, websiteUrl, websiteId } = parsed.data;
  const normalizedWebsite = normalizePolicyWebsiteUrl(websiteUrl);
  if (!normalizedWebsite.ok) return res.status(400).json({ error: normalizedWebsite.error });

  if (websiteId != null) {
    const [website] = await db
      .select({ url: websitesTable.url })
      .from(websitesTable)
      .where(and(eq(websitesTable.id, websiteId), eq(websitesTable.userId, userId)));
    if (!website) return res.status(404).json({ error: "Website not found" });
    const saved = normalizePolicyWebsiteUrl(website.url);
    if (!saved.ok || saved.url !== normalizedWebsite.url) {
      return res.status(400).json({ error: "The URL must match the selected website." });
    }
  }

  const [org] = await db
    .select({ industry: organizationsTable.industry, country: organizationsTable.country })
    .from(organizationsTable)
    .where(eq(organizationsTable.userId, userId));

  const content = buildPolicyContent({ ...parsed.data, websiteUrl: normalizedWebsite.url }, org);

  const [policy] = await db
    .insert(policiesTable)
    .values({
      userId,
      websiteId: websiteId ?? null,
      type,
      title: `${policyLabels[type]} - ${companyName}`,
      content,
      websiteUrl: normalizedWebsite.url,
      companyName,
    })
    .returning();

  return res.status(201).json(policy);
});

router.get("/:id", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = Number(req.params.id);
  const [policy] = await db
    .select()
    .from(policiesTable)
    .where(and(eq(policiesTable.id, id), eq(policiesTable.userId, userId)));

  if (!policy) return res.status(404).json({ error: "Not found" });
  return res.json(policy);
});

router.delete("/:id", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = Number(req.params.id);
  await db
    .delete(policiesTable)
    .where(and(eq(policiesTable.id, id), eq(policiesTable.userId, userId)));

  return res.status(204).send();
});

export default router;
