const express = require('express');
const fs = require('fs');
const { loadAll, saveAll, nextId } = require('../lib/store');
const { encrypt, decrypt } = require('../lib/crypto');
const { encryptGuacToken } = require('../lib/guacToken');
const { ensureUserDriveDir, userDrivePathForGuacd } = require('../lib/driveStore');
const { thumbnailPath } = require('../lib/thumbnailStore');
const { getDefaultCredentials, listAllUsers, findById: findUserById } = require('../lib/users');
const { logConnectionEvent } = require('../lib/auditLog');
const { checkReachable } = require('../lib/reachabilityCheck');
const { fetchWinrmSpecs } = require('../lib/winrmSpecs');
const { runWinrmPowerShell } = require('../lib/winrmRun');
const { TOOLS } = require('../lib/winrmTools');
const { getHistoryForConnection } = require('../lib/reachabilityHistory');

const router = express.Router();

function stripPassword({ password, private_key, key_passphrase, ...rest }) {
  return { ...rest, hasPassword: Boolean(password), hasPrivateKey: Boolean(private_key), hasKeyPassphrase: Boolean(key_passphrase) };
}

// Every route below is mounted behind requireLogin in server.js, so
// req.session.userId is always present here.

router.get('/', (req, res) => {
  const list = loadAll()
    .filter((c) => c.user_id === req.session.userId)
    .map(stripPassword)
    .sort((a, b) => a.name.localeCompare(b.name));
  res.json(list);
});

// Must come before GET /:id - otherwise Express would treat "reachability"
// as an :id value and never reach this handler.
router.get('/reachability', async (req, res) => {
  const list = loadAll().filter((c) => c.user_id === req.session.userId);
  const results = {};
  const checkedAt = new Date().toISOString();
  await Promise.all(
    list.map(async (c) => {
      const { reachable, latencyMs } = await checkReachable(c.hostname, c.port);
      results[c.id] = { reachable, latencyMs, checkedAt };
    })
  );
  res.json(results);
});

// Exports the user's connections as a downloadable JSON file. Deliberately
// excludes passwords - this is meant for sharing a server list between team
// members, who should each use their own credentials (their own default
// credentials, or their own per-connection override) rather than inherit
// someone else's password through a shared export file.
router.get('/export', (req, res) => {
  const list = loadAll().filter((c) => c.user_id === req.session.userId);
  const exported = list.map((c) => ({
    name: c.name,
    hostname: c.hostname,
    port: c.port,
    username: c.username || '',
    domain: c.domain || '',
    security: c.security || 'any',
    ignore_cert: Boolean(c.ignore_cert),
    color_depth: c.color_depth || '16',
    icon: c.icon || '🖥️',
    notes: c.notes || '',
    tags: Array.isArray(c.tags) ? c.tags : [],
  }));

  const payload = { exported_at: new Date().toISOString(), connections: exported };
  res.setHeader('Content-Disposition', 'attachment; filename="rdp-connections-export.json"');
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(payload, null, 2));
});

// Accepts either our own export format ({ connections: [...] }) or a bare
// array of connection-like objects. Only name/hostname are required per
// entry - anything else missing gets a sensible default, matching what the
// add-connection form itself defaults to. Any password field present in
// the uploaded file is deliberately ignored - imported connections always
// start with a blank password, which falls back to the importing user's
// own default credentials (see lib/users.js). Invalid entries are skipped
// and reported rather than failing the whole batch.
router.post('/import', (req, res) => {
  const body = req.body || {};
  const entries = Array.isArray(body) ? body : Array.isArray(body.connections) ? body.connections : null;

  if (!entries) {
    return res.status(400).json({ error: 'Expected a JSON array of connections, or { connections: [...] }' });
  }

  const list = loadAll();
  let imported = 0;
  const errors = [];

  entries.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object' || !entry.name || !entry.hostname) {
      errors.push(`Entry ${index + 1}: missing required "name" or "hostname"`);
      return;
    }

    const conn = {
      id: nextId(list),
      user_id: req.session.userId,
      name: String(entry.name),
      hostname: String(entry.hostname),
      port: parseInt(entry.port, 10) || 3389,
      username: entry.username ? String(entry.username) : '',
      password: '', // intentionally never imported - see comment above
      domain: entry.domain ? String(entry.domain) : '',
      security: entry.security || 'any',
      ignore_cert: entry.ignore_cert === false ? 0 : 1,
      color_depth: entry.color_depth || '16',
      icon: entry.icon || '🖥️',
      notes: entry.notes ? String(entry.notes) : '',
      tags: Array.isArray(entry.tags) ? entry.tags.map(String) : [],
      created_at: new Date().toISOString(),
    };
    list.push(conn);
    imported += 1;
  });

  saveAll(list);
  res.json({ ok: true, imported, skipped: errors.length, errors });
});

// Any logged-in user can see who else is on the system, for the purpose of
// picking a recipient to share a connection with - this is a peer-to-peer
// action between regular teammates, not an admin capability, so it's
// deliberately not behind requireAdmin the way the admin user list is.
router.get('/share-targets', (req, res) => {
  const targets = listAllUsers()
    .filter((u) => u.id !== req.session.userId)
    .map(({ id, username }) => ({ id, username }));
  res.json(targets);
});

// Every bulk endpoint below individually ownership-checks each id against
// the current user, rather than trusting the list wholesale - the ids come
// from the user's own already-filtered UI, but a tampered request
// shouldn't be able to affect another user's connections just by
// including their ids in the array.

router.post('/bulk-delete', (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids)) {
    return res.status(400).json({ error: 'Expected an array of ids' });
  }

  const list = loadAll();
  const idSet = new Set(ids.map(Number));
  let deleted = 0;

  const kept = list.filter((c) => {
    const isTargeted = idSet.has(c.id) && c.user_id === req.session.userId;
    if (isTargeted) deleted += 1;
    return !isTargeted;
  });

  saveAll(kept);
  res.json({ ok: true, deleted });
});

router.post('/bulk-tag', (req, res) => {
  const { ids, tags } = req.body || {};
  if (!Array.isArray(ids) || !Array.isArray(tags) || tags.length === 0) {
    return res.status(400).json({ error: 'Expected an array of ids and a non-empty array of tags' });
  }

  const list = loadAll();
  const idSet = new Set(ids.map(Number));
  let tagged = 0;

  list.forEach((c) => {
    if (idSet.has(c.id) && c.user_id === req.session.userId) {
      const existing = new Set(Array.isArray(c.tags) ? c.tags : []);
      tags.forEach((t) => existing.add(String(t)));
      c.tags = Array.from(existing);
      tagged += 1;
    }
  });

  saveAll(list);
  res.json({ ok: true, tagged });
});

router.post('/bulk-share', (req, res) => {
  const { ids, targetUserId } = req.body || {};
  if (!Array.isArray(ids)) {
    return res.status(400).json({ error: 'Expected an array of ids' });
  }

  const targetUser = findUserById(Number(targetUserId));
  if (!targetUser) return res.status(400).json({ error: 'That user was not found' });
  if (targetUser.id === req.session.userId) {
    return res.status(400).json({ error: 'You cannot share a connection with yourself' });
  }

  const list = loadAll();
  const idSet = new Set(ids.map(Number));
  const ownedConnections = list.filter((c) => idSet.has(c.id) && c.user_id === req.session.userId);

  ownedConnections.forEach((conn) => {
    list.push({
      id: nextId(list),
      user_id: targetUser.id,
      name: conn.name,
      hostname: conn.hostname,
      port: conn.port,
      // Intentionally always blank, regardless of what the original
      // connection had set - the recipient should fall back entirely to
      // their own default credentials (Settings), not partially inherit
      // the sharer's username/domain while only password gets excluded.
      username: '',
      password: '',
      domain: '',
      security: conn.security || 'any',
      ignore_cert: conn.ignore_cert,
      color_depth: conn.color_depth || '16',
      icon: conn.icon || '🖥️',
      notes: conn.notes || '',
      tags: Array.isArray(conn.tags) ? conn.tags : [],
      created_at: new Date().toISOString(),
    });
  });

  saveAll(list);
  res.json({ ok: true, shared: ownedConnections.length, sharedWith: targetUser.username });
});

router.get('/:id', (req, res) => {
  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });
  res.json(stripPassword(conn));
});

router.get('/:id/reachability-history', (req, res) => {
  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });

  const { entries, uptimePercent } = getHistoryForConnection(conn.id);
  res.json({ entries, uptimePercent });
});

router.post('/', (req, res) => {
  const { name, hostname, port, username, password, domain, security, ignore_cert, color_depth, icon, notes, tags, protocol, auth_method, private_key, key_passphrase } = req.body || {};
  if (!name || !hostname) {
    return res.status(400).json({ error: 'name and hostname are required' });
  }
  if (protocol && protocol !== 'rdp' && protocol !== 'ssh') {
    return res.status(400).json({ error: 'Invalid protocol' });
  }
  if (auth_method && auth_method !== 'password' && auth_method !== 'key') {
    return res.status(400).json({ error: 'Invalid auth_method' });
  }

  const list = loadAll();
  const resolvedProtocol = protocol || 'rdp';
  const conn = {
    id: nextId(list),
    user_id: req.session.userId,
    protocol: resolvedProtocol,
    name,
    hostname,
    port: parseInt(port, 10) || (resolvedProtocol === 'ssh' ? 22 : 3389),
    username: username || '',
    password: password ? encrypt(password) : '',
    // Only meaningful for SSH - defaults to 'password' so existing SSH
    // connections (saved before this existed) keep behaving exactly as
    // they did.
    auth_method: resolvedProtocol === 'ssh' ? (auth_method || 'password') : 'password',
    private_key: private_key ? encrypt(private_key) : '',
    key_passphrase: key_passphrase ? encrypt(key_passphrase) : '',
    domain: domain || '',
    security: security || 'any',
    ignore_cert: ignore_cert === false ? 0 : 1,
    color_depth: color_depth || '16',
    icon: icon || (resolvedProtocol === 'ssh' ? '⌨️' : '🖥️'),
    notes: notes || '',
    tags: Array.isArray(tags) ? tags : [],
    created_at: new Date().toISOString(),
  };
  list.push(conn);
  saveAll(list);
  res.status(201).json({ id: conn.id });
});

router.put('/:id', (req, res) => {
  const list = loadAll();
  const idx = list.findIndex(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  const existing = list[idx];
  const { name, hostname, port, username, password, domain, security, ignore_cert, color_depth, icon, notes, tags, clearPassword, protocol, auth_method, private_key, key_passphrase, clearPrivateKey } = req.body || {};
  if (protocol && protocol !== 'rdp' && protocol !== 'ssh') {
    return res.status(400).json({ error: 'Invalid protocol' });
  }
  if (auth_method && auth_method !== 'password' && auth_method !== 'key') {
    return res.status(400).json({ error: 'Invalid auth_method' });
  }

  list[idx] = {
    ...existing,
    protocol: protocol || existing.protocol || 'rdp',
    name: name ?? existing.name,
    hostname: hostname ?? existing.hostname,
    port: port ? parseInt(port, 10) : existing.port,
    username: username ?? existing.username,
    // A blank password field alone still preserves whatever's already
    // saved (unchanged from before) - clearPassword is a separate,
    // explicit signal specifically for wiping it, so the connection
    // falls back to the user's default credentials instead.
    password: clearPassword ? '' : password ? encrypt(password) : existing.password,
    auth_method: auth_method ?? existing.auth_method ?? 'password',
    // Same clear-vs-keep-existing pattern as password above - a blank
    // field alone never wipes a saved key, only the explicit checkbox does.
    private_key: clearPrivateKey ? '' : private_key ? encrypt(private_key) : existing.private_key,
    key_passphrase: clearPrivateKey ? '' : key_passphrase ? encrypt(key_passphrase) : existing.key_passphrase,
    domain: domain ?? existing.domain,
    security: security ?? existing.security,
    ignore_cert: ignore_cert === undefined ? existing.ignore_cert : ignore_cert ? 1 : 0,
    color_depth: color_depth ?? existing.color_depth ?? '16',
    icon: icon ?? existing.icon ?? '🖥️',
    notes: notes ?? existing.notes ?? '',
    tags: Array.isArray(tags) ? tags : existing.tags ?? [],
  };

  saveAll(list);
  res.json({ ok: true });
});

router.delete('/:id', (req, res) => {
  const list = loadAll();
  const target = list.find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!target) return res.status(404).json({ error: 'Not found' });
  saveAll(list.filter((c) => c.id !== target.id));
  res.json({ ok: true });
});

// Shares a copy of this connection into another user's list. Deliberately
// excludes the password, same principle as export/import - the recipient
// should use their own credentials (their own default credentials, or
// their own per-connection override), not inherit whoever shared it with
// them. The ownership check matters here too: without it, any logged-in
// user could share (i.e. read the structural details of) a connection
// they don't actually own, just by guessing/incrementing ids.
router.post('/:id/share', (req, res) => {
  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });

  const { targetUserId } = req.body || {};
  const targetUser = findUserById(Number(targetUserId));
  if (!targetUser) return res.status(400).json({ error: 'That user was not found' });
  if (targetUser.id === req.session.userId) {
    return res.status(400).json({ error: 'You cannot share a connection with yourself' });
  }

  const list = loadAll();
  const copy = {
    id: nextId(list),
    user_id: targetUser.id,
    name: conn.name,
    hostname: conn.hostname,
    port: conn.port,
    // Intentionally always blank, regardless of what the original
    // connection had set - the recipient should fall back entirely to
    // their own default credentials (Settings), not partially inherit
    // the sharer's username/domain while only password gets excluded.
    username: '',
    password: '',
    domain: '',
    security: conn.security || 'any',
    ignore_cert: conn.ignore_cert,
    color_depth: conn.color_depth || '16',
    icon: conn.icon || '🖥️',
    notes: conn.notes || '',
    tags: Array.isArray(conn.tags) ? conn.tags : [],
    created_at: new Date().toISOString(),
  };
  list.push(copy);
  saveAll(list);
  res.json({ ok: true, sharedWith: targetUser.username });
});

// Generates the encrypted token guacamole-lite needs to open a session.
// The ownership check here matters: without it, a logged-in user could
// open ANY connection by guessing/incrementing ids, even ones never shown
// in their own list.
router.post('/:id/token', (req, res) => {
  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });

  try {
    ensureUserDriveDir(req.session.userId);

    const { width, height, username: adHocUsername, password: adHocPassword, domain: adHocDomain, private_key: adHocPrivateKey, key_passphrase: adHocKeyPassphrase } = req.body || {};
    const protocol = conn.protocol || 'rdp';

    let settings;
    let effectiveUsername;
    let effectivePassword;

    if (protocol === 'ssh') {
      // Deliberately does not fall back to the account's saved default
      // credentials below (unlike RDP) - those are explicitly labeled
      // "Default RDP credentials" in the UI, and for most real setups an
      // SSH box's login has nothing to do with a Windows admin account.
      // Falling back to it silently here would connect with the wrong
      // identity instead of clearly prompting for the right one.
      effectiveUsername = adHocUsername || conn.username;
      settings = {
        hostname: conn.hostname,
        port: String(conn.port),
        width: String(width || '1280'),
        height: String(height || '800'),
        dpi: '96',
      };
      if ((conn.auth_method || 'password') === 'key') {
        const effectivePrivateKey = adHocPrivateKey || (conn.private_key ? decrypt(conn.private_key) : '');
        const effectiveKeyPassphrase = adHocKeyPassphrase || (conn.key_passphrase ? decrypt(conn.key_passphrase) : '');
        if (effectivePrivateKey) settings['private-key'] = effectivePrivateKey;
        if (effectiveKeyPassphrase) settings.passphrase = effectiveKeyPassphrase;
        effectivePassword = ''; // key auth and password auth are mutually exclusive here - never send both
      } else {
        effectivePassword = adHocPassword || (conn.password ? decrypt(conn.password) : '');
      }
    } else {
      settings = {
        hostname: conn.hostname,
        port: String(conn.port),
        'ignore-cert': conn.ignore_cert ? 'true' : 'false',
        security: conn.security || 'any',
        width: String(width || '1280'),
        height: String(height || '800'),
        dpi: '96',
        'resize-method': 'display-update',
        'color-depth': String(conn.color_depth || '16'),
        'enable-drive': 'true',
        'drive-path': userDrivePathForGuacd(req.session.userId),
        'create-drive-path': 'true',
        'drive-name': 'Shared Drive',
        'disable-download': 'false',
        'disable-upload': 'false',
        'enable-clipboard': 'true',
      };
      // Precedence, highest first: credentials typed into the one-time
      // connect prompt (never saved anywhere, used only for this single
      // connection attempt) -> the connection's own saved values -> the
      // user's centrally-saved defaults.
      const defaults = getDefaultCredentials(req.session.userId);
      effectiveUsername = adHocUsername || conn.username || defaults.username;
      effectivePassword = adHocPassword || (conn.password ? decrypt(conn.password) : defaults.password);
      const effectiveDomain = adHocDomain || conn.domain || defaults.netbios_domain;
      if (effectiveDomain) settings.domain = effectiveDomain;
    }

    if (effectiveUsername) settings.username = effectiveUsername;
    if (effectivePassword) settings.password = effectivePassword;

    // Extra metadata alongside `connection` - guacamole-lite only reads
    // known keys off the decrypted payload and ignores the rest, so this
    // rides along safely and becomes available via clientConnection
    // .connectionSettings in the server's 'open'/'close' event handlers,
    // letting us track active sessions without a separate lookup.
    const token = encryptGuacToken({
      connection: { type: protocol, settings },
      user_id: req.session.userId,
      username: req.session.username,
      connection_id: conn.id,
      connection_name: conn.name,
      hostname: conn.hostname,
    });
    logConnectionEvent({
      userId: req.session.userId,
      username: req.session.username,
      connectionId: conn.id,
      connectionName: conn.name,
      hostname: conn.hostname,
    });
    res.json({ token });
  } catch (err) {
    console.error('Failed to generate connection token:', err);
    res.status(500).json({ error: 'Failed to generate connection token' });
  }
});

// Toggles the favorite star on a connection card. Separate from PUT /:id so
// a single click doesn't have to round-trip the whole connection form.
router.post('/:id/favorite', (req, res) => {
  const list = loadAll();
  const conn = list.find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });

  conn.favorite = Boolean((req.body || {}).favorite);
  saveAll(list);
  res.json({ ok: true, favorite: conn.favorite });
});

// Cached "last seen" desktop screenshot, captured client-side while
// connected and uploaded here. Not a live preview - just whatever the
// screen looked like the last time this connection's tab captured one.
router.post('/:id/thumbnail', (req, res) => {
  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });

  const { image } = req.body || {};
  if (!image || typeof image !== 'string' || !image.startsWith('data:image/png;base64,')) {
    return res.status(400).json({ error: 'Expected a base64 PNG data URL' });
  }

  const base64Data = image.slice('data:image/png;base64,'.length);
  try {
    const buffer = Buffer.from(base64Data, 'base64');
    fs.writeFileSync(thumbnailPath(req.session.userId, conn.id), buffer);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: 'Invalid image data' });
  }
});

router.get('/:id/thumbnail', (req, res) => {
  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).end();

  const filePath = thumbnailPath(req.session.userId, conn.id);
  if (!fs.existsSync(filePath)) return res.status(404).end();

  res.setHeader('Cache-Control', 'no-store'); // always re-check, since a fresher screenshot may exist
  res.sendFile(filePath);
});

// Keyed by connection id. A WinRM round trip takes a few real seconds, so
// this avoids re-querying the target every single time someone reopens
// the same popup - while still being short enough that specs won't look
// stale for long after, say, a RAM upgrade.
const specsCache = new Map();
const SPECS_CACHE_TTL_MS = 10 * 60 * 1000;

router.get('/:id/specs', async (req, res) => {
  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });
  if ((conn.protocol || 'rdp') !== 'rdp') {
    return res.status(400).json({ error: 'Hardware specs are only available for RDP connections.' });
  }

  const forceRefresh = req.query.refresh === 'true';
  const cached = specsCache.get(conn.id);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < SPECS_CACHE_TTL_MS) {
    return res.json({ ...cached.data, cached: true });
  }

  // Same precedence as an actual RDP connection: the connection's own
  // saved credentials, falling back to the account's central defaults -
  // specs are fetched as whichever identity would actually be used to
  // connect, not a separate one.
  const defaults = getDefaultCredentials(req.session.userId);
  const username = conn.username || defaults.username;
  const password = conn.password ? decrypt(conn.password) : defaults.password;
  if (!username || !password) {
    return res.status(400).json({ error: 'No credentials available - set one on this connection, or your default credentials in Settings.' });
  }

  // Hardcoded to the standard WinRM HTTP port for now - this is a
  // separate service/port from the connection's own RDP port, and this
  // app has no per-connection way to configure a custom WinRM port or
  // HTTPS (5986) yet.
  const result = await fetchWinrmSpecs({ hostname: conn.hostname, port: 5985, username, password, useSsl: false });
  if (result.error) {
    return res.status(502).json({ error: result.error });
  }

  specsCache.set(conn.id, { data: result, fetchedAt: Date.now() });
  res.json({ ...result, cached: false });
});

// Real Windows log names are letters/digits/spaces/hyphens/underscores/
// forward-slashes (e.g. "Microsoft-Windows-PowerShell/Operational") - this
// allowlist matches that shape and nothing else. The log name comes from
// user interaction and gets embedded directly into a PowerShell command
// that runs with real admin credentials on the target machine, so this
// isn't just cosmetic validation - it's what stands between a request
// body and command injection into a privileged remote execution channel.
// escapePsSingleQuoted is defense in depth on top of that allowlist, not
// a substitute for it.
const VALID_EVENT_LOG_NAME = /^[A-Za-z0-9 _\-/]{1,200}$/;
function escapePsSingleQuoted(str) {
  return str.replace(/'/g, "''");
}

router.get('/:id/eventlogs', async (req, res) => {
  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });
  if ((conn.protocol || 'rdp') !== 'rdp') {
    return res.status(400).json({ error: 'Admin tools are only available for RDP connections.' });
  }

  const defaults = getDefaultCredentials(req.session.userId);
  const username = conn.username || defaults.username;
  const password = conn.password ? decrypt(conn.password) : defaults.password;
  if (!username || !password) {
    return res.status(400).json({ error: 'No credentials available - set one on this connection, or your default credentials in Settings.' });
  }

  // The 5 standard "Windows Logs" always show up in the real Event Viewer
  // regardless of whether they have any entries - matched here for the
  // same familiar shape. "Other" is capped at 25, sorted by activity, so
  // a machine with hundreds of installed apps' logs doesn't turn this
  // into an unusable wall of mostly-empty, rarely-relevant entries.
  const powershell = `
    $standard = @('Application','Security','Setup','System','ForwardedEvents')
    $standardLogs = foreach ($name in $standard) {
      $log = Get-WinEvent -ListLog $name -ErrorAction SilentlyContinue
      [PSCustomObject]@{ name = $name; recordCount = if ($log) { $log.RecordCount } else { 0 } }
    }
    $otherLogs = Get-WinEvent -ListLog * -ErrorAction SilentlyContinue |
      Where-Object { $_.RecordCount -gt 0 -and ($standard -notcontains $_.LogName) } |
      Sort-Object -Property RecordCount -Descending |
      Select-Object -First 25 -Property @{N='name';E={$_.LogName}}, RecordCount
    @{ standardLogs = @($standardLogs); otherLogs = @($otherLogs) } | ConvertTo-Json -Compress
  `;

  const result = await runWinrmPowerShell({ hostname: conn.hostname, port: 5985, username, password, useSsl: false, powershell });
  if (result.error) {
    return res.status(502).json({ error: result.error });
  }
  res.json(result);
});

router.get('/:id/eventlogs/events', async (req, res) => {
  const logName = req.query.log;
  if (!logName || !VALID_EVENT_LOG_NAME.test(logName)) {
    return res.status(400).json({ error: 'Invalid or missing log name.' });
  }

  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });
  if ((conn.protocol || 'rdp') !== 'rdp') {
    return res.status(400).json({ error: 'Admin tools are only available for RDP connections.' });
  }

  const defaults = getDefaultCredentials(req.session.userId);
  const username = conn.username || defaults.username;
  const password = conn.password ? decrypt(conn.password) : defaults.password;
  if (!username || !password) {
    return res.status(400).json({ error: 'No credentials available - set one on this connection, or your default credentials in Settings.' });
  }

  const safeLogName = escapePsSingleQuoted(logName);
  const powershell = `
    @(Get-WinEvent -LogName '${safeLogName}' -MaxEvents 100 -ErrorAction SilentlyContinue | ForEach-Object {
      [PSCustomObject]@{
        time = $_.TimeCreated.ToString('yyyy-MM-dd HH:mm:ss')
        level = $_.LevelDisplayName
        source = $_.ProviderName
        id = $_.Id
        message = ($_.Message -split "\`n")[0]
      }
    }) | ConvertTo-Json -Compress
  `;

  const result = await runWinrmPowerShell({ hostname: conn.hostname, port: 5985, username, password, useSsl: false, powershell });
  if (result.error) {
    return res.status(502).json({ error: result.error });
  }
  res.json({ events: Array.isArray(result) ? result : [] });
});

router.get('/:id/tools/:toolKey', async (req, res) => {
  const tool = TOOLS[req.params.toolKey];
  if (!tool) return res.status(400).json({ error: 'Unknown tool.' });

  const conn = loadAll().find(
    (c) => c.id === Number(req.params.id) && c.user_id === req.session.userId
  );
  if (!conn) return res.status(404).json({ error: 'Not found' });
  if ((conn.protocol || 'rdp') !== 'rdp') {
    return res.status(400).json({ error: 'Admin tools are only available for RDP connections.' });
  }

  // Same credential precedence as the specs route and an actual RDP
  // connection: the connection's own saved password, falling back to the
  // account's central defaults.
  const defaults = getDefaultCredentials(req.session.userId);
  const username = conn.username || defaults.username;
  const password = conn.password ? decrypt(conn.password) : defaults.password;
  if (!username || !password) {
    return res.status(400).json({ error: 'No credentials available - set one on this connection, or your default credentials in Settings.' });
  }

  // Deliberately not cached, unlike /specs - process and service lists
  // are live, fast-changing state, and a stale cached view here would be
  // actively misleading rather than just slightly out of date.
  const result = await runWinrmPowerShell({ hostname: conn.hostname, port: 5985, username, password, useSsl: false, powershell: tool.powershell, timeoutMs: tool.timeoutMs });
  if (result.error) {
    return res.status(502).json({ error: result.error });
  }
  res.json(result);
});

module.exports = router;
