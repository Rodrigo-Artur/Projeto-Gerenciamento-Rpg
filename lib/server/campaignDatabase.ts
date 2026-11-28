import { createHash, randomBytes, randomUUID } from "node:crypto";
import { authDb } from "./authDatabase";

function dbForCampaigns() {
  const db = authDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS campaigns_v61 (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE RESTRICT,
      name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 80),
      description TEXT NOT NULL CHECK(length(description) <= 500)
    );
    CREATE INDEX IF NOT EXISTS campaigns_v61_owner ON campaigns_v61(owner_id);
  `);
  return db;
}

export function listOwnedCampaigns(userId: string) {
  return dbForCampaigns().prepare(
    "SELECT id, name, description FROM campaigns_v61 WHERE owner_id = ? ORDER BY name, id",
  ).all(userId);
}

export function createCampaign(userId: string, name: string, description: string) {
  const campaign = { id: randomUUID(), name, description };
  dbForCampaigns().prepare(
    "INSERT INTO campaigns_v61 (id, owner_id, name, description) VALUES (?, ?, ?, ?)",
  ).run(campaign.id, userId, name, description);
  return campaign;
}

export type Resource = { id: string; name: string; value: number; max: number };

function workspaceDb() {
  const db = dbForCampaigns();
  db.exec(`
    CREATE TABLE IF NOT EXISTS campaign_players_v61 (
      campaign_id TEXT NOT NULL REFERENCES campaigns_v61(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      PRIMARY KEY(campaign_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS campaign_invites_v61 (
      digest TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns_v61(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS campaign_resources_v62 (
      campaign_id TEXT NOT NULL REFERENCES campaigns_v61(id) ON DELETE CASCADE,
      id TEXT NOT NULL,
      name TEXT NOT NULL,
      value INTEGER NOT NULL,
      max INTEGER NOT NULL CHECK(max > 0 AND value BETWEEN 0 AND max),
      PRIMARY KEY(campaign_id, id)
    );
  `);
  return db;
}

export function campaignList(userId: string) {
  return workspaceDb().prepare(`
    SELECT c.id, c.name, c.description, CASE WHEN c.owner_id = ? THEN 'owner' ELSE 'player' END AS role
    FROM campaigns_v61 c WHERE c.owner_id = ? OR EXISTS (
      SELECT 1 FROM campaign_players_v61 p WHERE p.campaign_id = c.id AND p.user_id = ?
    ) ORDER BY c.name, c.id
  `).all(userId, userId, userId);
}

function owner(campaignId: string, userId: string) {
  return Boolean(workspaceDb().prepare("SELECT 1 FROM campaigns_v61 WHERE id = ? AND owner_id = ?").get(campaignId, userId));
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function issueCampaignInvite(campaignId: string, userId: string) {
  const db = workspaceDb();
  return db.transaction(() => {
    if (!owner(campaignId, userId)) return null;
    db.prepare("DELETE FROM campaign_invites_v61 WHERE expires <= ? OR campaign_id = ?").run(Date.now(), campaignId);
    const token = randomBytes(32).toString("base64url");
    db.prepare("INSERT INTO campaign_invites_v61 VALUES (?, ?, ?)").run(digest(token), campaignId, Date.now() + 86400000);
    return token;
  }).immediate();
}

export function acceptCampaignInvite(token: string, userId: string) {
  const db = workspaceDb();
  return db.transaction(() => {
    const invite = db.prepare(`
      DELETE FROM campaign_invites_v61 WHERE digest = ? AND expires > ?
      AND campaign_id IN (SELECT id FROM campaigns_v61 WHERE owner_id != ?)
      RETURNING campaign_id
    `).get(digest(token), Date.now(), userId) as { campaign_id: string } | undefined;
    if (!invite) return null;
    db.prepare("INSERT OR IGNORE INTO campaign_players_v61 VALUES (?, ?)").run(invite.campaign_id, userId);
    return invite.campaign_id;
  }).immediate();
}

export function revokeCampaignAccess(campaignId: string, userId: string, playerId?: string) {
  const db = workspaceDb();
  return db.transaction(() => {
    if (!owner(campaignId, userId)) return false;
    if (playerId) db.prepare("DELETE FROM campaign_players_v61 WHERE campaign_id = ? AND user_id = ?").run(campaignId, playerId);
    else db.prepare("DELETE FROM campaign_invites_v61 WHERE campaign_id = ?").run(campaignId);
    return true;
  }).immediate();
}

export function campaignState(campaignId: string, userId: string) {
  const db = workspaceDb();
  return db.transaction(() => {
    const campaign = db.prepare(`
      SELECT id, name, description, owner_id = ? AS editable FROM campaigns_v61 c
      WHERE id = ? AND (owner_id = ? OR EXISTS (
        SELECT 1 FROM campaign_players_v61 WHERE campaign_id = c.id AND user_id = ?
      ))
    `).get(userId, campaignId, userId, userId) as { id: string; name: string; description: string; editable: number } | undefined;
    if (!campaign) return null;
    const resources = db.prepare("SELECT id, name, value, max FROM campaign_resources_v62 WHERE campaign_id = ? ORDER BY id").all(campaignId) as Resource[];
    const players = campaign.editable ? db.prepare(`
      SELECT u.id, u.display_name AS name FROM campaign_players_v61 p JOIN auth_users u ON u.id = p.user_id
      WHERE p.campaign_id = ? ORDER BY u.display_name, u.id
    `).all(campaignId) : [];
    return { ...campaign, resources, players };
  })();
}

export function saveCampaignResource(campaignId: string, userId: string, resource: Resource) {
  const db = workspaceDb();
  return db.transaction(() => {
    if (!owner(campaignId, userId)) return false;
    db.prepare(`
      INSERT INTO campaign_resources_v62 VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(campaign_id, id) DO UPDATE SET name=excluded.name,value=excluded.value,max=excluded.max
    `).run(campaignId, resource.id, resource.name, resource.value, resource.max);
    return true;
  }).immediate();
}
