import { Router } from "express";
import { getAuthContext } from "../lib/auth";
import { db, organizationsTable } from "@business-shield/db";
import { eq } from "drizzle-orm";

import { CompleteOnboardingBody, UpdateMyOrganizationBody } from "@business-shield/api-zod";
import { websiteUrl } from "../lib/siteInput";

const router = Router();

function validProfile(profile: { name?: string; country?: string; primaryConcerns?: string[]; websiteUrl?: string }) {
  return Object.keys(profile).length > 0 &&
    (profile.name === undefined || (profile.name.trim() && profile.name.length <= 160)) &&
    (profile.country === undefined || /^(?:[a-z]{2,3}|OTHER)$/i.test(profile.country)) &&
    (!profile.primaryConcerns || (profile.primaryConcerns.length <= 32 && profile.primaryConcerns.every(c => c.length <= 100))) &&
    (!profile.websiteUrl || websiteUrl(profile.websiteUrl));
}

router.get("/onboarding/status", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const [org] = await db
    .select()
    .from(organizationsTable)
    .where(eq(organizationsTable.userId, userId));

  if (!org || !org.onboardingCompletedAt) {
    return res.json({ completed: false });
  }

  return res.json({ completed: true, organization: org });
});

router.post("/onboarding/complete", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const parsed = CompleteOnboardingBody.safeParse(req.body);
  if (!parsed.success || !validProfile(parsed.data)) return res.status(400).json({ error: "Invalid profile" });
  const profile = { ...parsed.data, name: parsed.data.name.trim(), onboardingCompletedAt: new Date() };
  const [org] = await db.insert(organizationsTable)
    .values({ userId, ...profile })
    .onConflictDoUpdate({ target: organizationsTable.userId, set: profile })
    .returning();

  return res.status(201).json(org);
});

router.get("/organizations/me", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const [org] = await db
    .select()
    .from(organizationsTable)
    .where(eq(organizationsTable.userId, userId));

  if (!org) return res.status(404).json({ error: "Organization not found" });

  return res.json(org);
});

router.patch("/organizations/me", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const parsed = UpdateMyOrganizationBody.safeParse(req.body);
  if (!parsed.success || !validProfile(parsed.data)) return res.status(400).json({ error: "Invalid profile" });
  const [updated] = await db.update(organizationsTable)
    .set(parsed.data)
    .where(eq(organizationsTable.userId, userId))
    .returning();

  if (!updated) return res.status(404).json({ error: "Organization not found" });

  return res.json(updated);
});

export default router;
