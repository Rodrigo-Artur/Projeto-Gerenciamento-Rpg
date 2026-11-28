"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listOwnedCampaigns = listOwnedCampaigns;
exports.createCampaign = createCampaign;
const node_crypto_1 = require("node:crypto");
const authDatabase_1 = require("./authDatabase");
function dbForCampaigns() {
    const db = (0, authDatabase_1.authDb)();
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
function listOwnedCampaigns(userId) {
    return dbForCampaigns().prepare("SELECT id, name, description FROM campaigns_v61 WHERE owner_id = ? ORDER BY name, id").all(userId);
}
function createCampaign(userId, name, description) {
    const campaign = { id: (0, node_crypto_1.randomUUID)(), name, description };
    dbForCampaigns().prepare("INSERT INTO campaigns_v61 (id, owner_id, name, description) VALUES (?, ?, ?, ?)").run(campaign.id, userId, name, description);
    return campaign;
}
