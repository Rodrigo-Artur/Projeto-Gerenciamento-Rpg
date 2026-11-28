#!/usr/bin/env bash
set -euo pipefail
container="mooniserver-mesa"
docker inspect --format '{{.State.Running}}' "$container" | grep -qx true
docker exec -i "$container" node - <<'JS'
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const source = '/app/.local/mesa-do-mestre.sqlite';
const backupDir = '/app/.local/backups';
if (!fs.existsSync(source)) {
  console.log('Sem banco para backup');
  process.exit(0);
}
fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
const dest = path.join(backupDir, 'mesa-' + new Date().toISOString().replace(/[:.]/g, '-') + '.sqlite');
const db = new Database(source, { readonly: true, fileMustExist: true });
db.backup(dest)
  .then(() => {
    const files = fs.readdirSync(backupDir).filter(x => /^mesa-.*\.sqlite$/.test(x)).sort().reverse();
    for (const file of files.slice(14)) fs.unlinkSync(path.join(backupDir, file));
    console.log('Backup SQLite consistente criado:', dest);
  })
  .catch(error => { console.error(error); process.exitCode = 1; })
  .finally(() => db.close());
JS
