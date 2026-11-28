"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authDb = authDb;
exports.userById = userById;
exports.userByEmail = userByEmail;
exports.emailValid = emailValid;
exports.hashPassword = hashPassword;
exports.registerPasswordAccount = registerPasswordAccount;
exports.authenticatePassword = authenticatePassword;
exports.googleAccount = googleAccount;
exports.releaseReads = releaseReads;
exports.markReleaseRead = markReleaseRead;
exports.rateAllowed = rateAllowed;
exports.activateOwner = activateOwner;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const node_crypto_1 = require("node:crypto");
const node_fs_1 = require("node:fs");
const node_path_1 = __importDefault(require("node:path"));
const dbPath = node_path_1.default.join(process.cwd(), ".local", "mesa-do-mestre.sqlite");
function authDb() {
    if (!globalThis.mesaAuthDb) {
        (0, node_fs_1.mkdirSync)(node_path_1.default.dirname(dbPath), { recursive: true });
        const db = new better_sqlite3_1.default(dbPath);
        db.pragma("journal_mode = WAL");
        db.pragma("foreign_keys = ON");
        db.exec([
            "CREATE TABLE IF NOT EXISTS auth_users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL, password_hash TEXT, preference TEXT NOT NULL DEFAULT 'both' CHECK(preference IN ('gm','player','both')), legacy_owner INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
            "CREATE TABLE IF NOT EXISTS auth_accounts (provider TEXT NOT NULL, provider_subject TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(provider,provider_subject))",
            "CREATE TABLE IF NOT EXISTS campaign_members (user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE, table_id TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('owner','gm','player','spectator')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,table_id))",
            "CREATE INDEX IF NOT EXISTS idx_campaign_members_table ON campaign_members(table_id)",
            "CREATE TABLE IF NOT EXISTS user_release_reads (user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE, version TEXT NOT NULL, read_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,version))",
            "CREATE TABLE IF NOT EXISTS auth_login_attempts (key TEXT PRIMARY KEY, failures INTEGER NOT NULL DEFAULT 0, blocked_until INTEGER NOT NULL DEFAULT 0, last_attempt INTEGER NOT NULL DEFAULT 0)",
            "CREATE TABLE IF NOT EXISTS auth_owner_activations (user_id TEXT PRIMARY KEY REFERENCES auth_users(id) ON DELETE CASCADE, token_hash TEXT UNIQUE NOT NULL, expires_at INTEGER NOT NULL)"
        ].join(";\n") + ";");
        globalThis.mesaAuthDb = db;
    }
    return globalThis.mesaAuthDb;
}
function asUser(row) {
    if (!row)
        return null;
    return {
        id: row.id, email: row.email, name: row.display_name,
        preference: row.preference, isLegacyOwner: row.legacy_owner === 1,
    };
}
function rowByEmail(email) {
    return authDb().prepare("SELECT * FROM auth_users WHERE email = ?").get(email.toLowerCase().trim());
}
function userById(id) {
    return asUser(authDb().prepare("SELECT * FROM auth_users WHERE id = ?").get(id));
}
function userByEmail(email) {
    return asUser(rowByEmail(email));
}
function emailValid(value) {
    return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
function hashPassword(password) {
    const salt = (0, node_crypto_1.randomBytes)(24).toString("base64url");
    const digest = (0, node_crypto_1.scryptSync)(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString("base64url");
    return "scrypt$" + salt + "$" + digest;
}
function validPassword(password, hash) {
    if (!hash)
        return false;
    const [algorithm, salt, stored] = hash.split("$");
    if (algorithm !== "scrypt" || !salt || !stored)
        return false;
    try {
        const original = Buffer.from(stored, "base64url");
        const candidate = (0, node_crypto_1.scryptSync)(password, salt, original.length, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
        return original.length === candidate.length && (0, node_crypto_1.timingSafeEqual)(original, candidate);
    }
    catch {
        return false;
    }
}
function registerPasswordAccount(input) {
    const email = input.email.toLowerCase().trim();
    const name = input.name.trim();
    if (!emailValid(email) || name.length < 2 || name.length > 80 ||
        input.password.length < 12 || input.password.length > 128 ||
        !["gm", "player", "both"].includes(input.preference)) {
        throw new Error("Dados inválidos. Use um nome e uma senha com pelo menos 12 caracteres.");
    }
    const id = (0, node_crypto_1.randomUUID)();
    const passwordHash = hashPassword(input.password);
    try {
        authDb().prepare("INSERT INTO auth_users (id, email, display_name, password_hash, preference) VALUES (?, ?, ?, ?, ?)")
            .run(id, email, name, passwordHash, input.preference);
    }
    catch (error) {
        if (error instanceof Error && error.message.includes("UNIQUE")) {
            throw new Error("Este e-mail já possui uma conta.");
        }
        throw error;
    }
    const created = userById(id);
    if (!created)
        throw new Error("Não foi possível criar a conta.");
    return created;
}
function authenticatePassword(email, password) {
    if (!emailValid(email) || typeof password !== "string" || password.length > 128)
        return null;
    const row = rowByEmail(email);
    if (!validPassword(password, row?.password_hash ?? null))
        return null;
    return asUser(row);
}
/** Google subject is canonical. Never automatically merge with a password account via email. */
function googleAccount(subject, email, name) {
    if (!subject || subject.length > 255 || !emailValid(email))
        return null;
    const db = authDb();
    const existing = db.prepare("SELECT u.* FROM auth_users u JOIN auth_accounts a ON a.user_id = u.id WHERE a.provider = 'google' AND a.provider_subject = ?").get(subject);
    if (existing)
        return asUser(existing);
    // Explicit account linking is a separate, authenticated future workflow.
    if (rowByEmail(email))
        return null;
    const id = (0, node_crypto_1.randomUUID)();
    const created = db.transaction(() => {
        db.prepare("INSERT INTO auth_users (id,email,display_name,preference) VALUES (?,?,?,'both')")
            .run(id, email.toLowerCase().trim(), name.trim().slice(0, 80) || "Jogador");
        db.prepare("INSERT INTO auth_accounts (provider,provider_subject,user_id) VALUES ('google',?,?)")
            .run(subject, id);
    });
    try {
        created();
    }
    catch {
        return null;
    }
    return userById(id);
}
function releaseReads(userId) {
    return authDb().prepare("SELECT version FROM user_release_reads WHERE user_id = ?").all(userId)
        .map((item) => item.version);
}
function markReleaseRead(userId, version) {
    authDb().prepare("INSERT OR IGNORE INTO user_release_reads (user_id,version) VALUES (?,?)").run(userId, version);
}
/** Persistent coarse throttle for single-node deployment; hashes IP identifiers. */
function rateAllowed(category, clientHint, limit, windowSeconds) {
    const key = category + ":" + (0, node_crypto_1.createHash)("sha256").update(clientHint.slice(0, 255)).digest("hex");
    const db = authDb();
    const now = Math.floor(Date.now() / 1000);
    const row = db.prepare("SELECT failures, blocked_until, last_attempt FROM auth_login_attempts WHERE key=?")
        .get(key);
    if (row && row.blocked_until > now)
        return false;
    const count = !row || now - row.last_attempt > windowSeconds ? 1 : row.failures + 1;
    const blocked = count > limit ? now + windowSeconds : 0;
    db.prepare("INSERT INTO auth_login_attempts (key,failures,blocked_until,last_attempt) VALUES (?,?,?,?) ON CONFLICT(key) DO UPDATE SET failures=excluded.failures,blocked_until=excluded.blocked_until,last_attempt=excluded.last_attempt")
        .run(key, count, blocked, now);
    return count <= limit;
}
/**
 * Single-use owner activation. The hash is stored, not the secret token.
 * This path is only reachable with a previously provisioned, unactivated account.
 */
function activateOwner(token, newPassword) {
    if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token) ||
        typeof newPassword !== "string" || newPassword.length < 12 || newPassword.length > 128) {
        throw new Error("Link inválido ou senha muito curta.");
    }
    const tokenHash = (0, node_crypto_1.createHash)("sha256").update(token).digest("hex");
    const db = authDb();
    const now = Math.floor(Date.now() / 1000);
    const passwordHash = hashPassword(newPassword);
    const userId = db.transaction(() => {
        const claim = db.prepare("SELECT a.user_id, a.expires_at, u.password_hash, u.legacy_owner FROM auth_owner_activations a JOIN auth_users u ON u.id = a.user_id WHERE a.token_hash = ?").get(tokenHash);
        if (!claim || claim.expires_at < now || claim.password_hash || claim.legacy_owner) {
            throw new Error("O link de ativação é inválido, já foi utilizado ou expirou.");
        }
        const anotherOwner = db.prepare("SELECT id FROM auth_users WHERE legacy_owner = 1 AND id != ?").get(claim.user_id);
        if (anotherOwner)
            throw new Error("Já existe um proprietário configurado neste servidor.");
        const written = db.prepare("UPDATE auth_users SET password_hash = ?, legacy_owner = 1 WHERE id = ? AND password_hash IS NULL AND legacy_owner = 0").run(passwordHash, claim.user_id);
        if (written.changes !== 1)
            throw new Error("Não foi possível ativar a conta.");
        db.prepare("DELETE FROM auth_owner_activations WHERE user_id = ?").run(claim.user_id);
        const hasTables = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'rpg_tables'").get();
        if (hasTables) {
            const tables = db.prepare("SELECT id FROM rpg_tables").all();
            const insert = db.prepare("INSERT OR IGNORE INTO campaign_members (user_id,table_id,role) VALUES (?,?,'owner')");
            for (const table of tables)
                insert.run(claim.user_id, table.id);
        }
        return claim.user_id;
    })();
    const user = userById(userId);
    if (!user)
        throw new Error("Falha ao ativar o perfil.");
    return user;
}
