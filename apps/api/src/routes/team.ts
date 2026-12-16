import { randomUUID } from "node:crypto";
import { Router } from "express";
import { getAuthContext } from "../lib/auth";
import { db, teamMembersTable } from "@business-shield/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { InviteTeamMemberBody } from "@business-shield/api-zod";

const router = Router();

router.get("/members", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const members = await db
    .select()
    .from(teamMembersTable)
    .where(eq(teamMembersTable.ownerId, userId))
    .orderBy(desc(teamMembersTable.createdAt));

  return res.json(members);
});

router.post("/members", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const parsed = InviteTeamMemberBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });

  const { role } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  const member = await db.transaction(async (tx) => {
    // Serialize competing additions even when the contact doesn't exist yet.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}), hashtext(${email}))`);
    const [existing] = await tx.select({ id: teamMembersTable.id }).from(teamMembersTable)
      .where(and(eq(teamMembersTable.ownerId, userId), sql`lower(${teamMembersTable.email}) = ${email}`))
      .limit(1);
    if (existing) return null;

    const [added] = await tx.insert(teamMembersTable).values({
      userId: `contact_${randomUUID()}`,
      ownerId: userId,
      email,
      role,
      status: "listed",
    }).returning();
    return added;
  });
  if (!member) return res.status(409).json({ error: "Contact already listed" });

  return res.status(201).json(member);
});

router.delete("/members/:id", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = Number(req.params.id);
  const [removed] = await db
    .delete(teamMembersTable)
    .where(and(eq(teamMembersTable.id, id), eq(teamMembersTable.ownerId, userId)))
    .returning({ id: teamMembersTable.id });
  if (!removed) return res.status(404).json({ error: "Contact not found" });

  return res.status(204).send();
});

export default router;
