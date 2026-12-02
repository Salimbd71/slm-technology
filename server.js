import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const IMAGES_DIR = path.resolve(__dirname, 'Images');
const APPS_FILE = path.resolve(__dirname, 'apps.json');
const DATA_DIR = path.resolve(__dirname, '.data');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ALLOWED_IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const ALLOWED_ACCENTS = new Set(['teal', 'emerald', 'indigo', 'amber', 'blue', 'rose']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

app.use(express.json({ limit: '25mb' }));

// Block direct HTTP access to server/config/runtime files
const BLOCKED_PREFIXES = ['/.env', '/.data', '/.git', '/server.js', '/package.json', '/bun.lock', '/.gitignore'];
app.use((req, res, next) => {
  const reqPath = req.path.toLowerCase();
  if (BLOCKED_PREFIXES.some((prefix) => reqPath === prefix || reqPath.startsWith(prefix + '/'))) {
    return res.status(404).send('Not Found');
  }
  return next();
});

function getGithubConfig() {
  const owner = (process.env.GITHUB_OWNER || 'Salimbd71').trim();
  const repo = (process.env.GITHUB_REPO || 'SLM-TECHNOLOGY').trim();
  const branch = (process.env.GITHUB_BRANCH || 'main').trim();
  const token = (process.env.GITHUB_TOKEN || '').trim();
  return { owner, repo, branch, token };
}

function readClaimedAuth() {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function hasClaimedPassword() {
  return Boolean(readClaimedAuth());
}

function verifyPassword(password) {
  if (typeof password !== 'string' || !password) return false;
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (envPass) {
    const a = crypto.createHmac('sha256', SESSION_SECRET).update(password).digest();
    const b = crypto.createHmac('sha256', SESSION_SECRET).update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const claimed = readClaimedAuth();
  if (!claimed) return false;
  try {
    const derived = crypto.scryptSync(password, claimed.salt, 64);
    const expected = Buffer.from(claimed.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function createSessionToken() {
  const payload = {
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + 8 * 60 * 60 * 1000
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    return payload && payload.role === 'admin' && typeof payload.exp === 'number' && payload.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const token = header.slice(7).trim();
  if (!verifySessionToken(token)) {
    return res.status(401).json({ error: 'Session expired or invalid.' });
  }
  return next();
}

function sanitizeImageFilename(rawName) {
  const base = path.basename(String(rawName || '').trim()).replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!base || base.startsWith('.')) return null;
  const ext = path.extname(base).toLowerCase();
  if (!ALLOWED_IMAGE_EXT.has(ext)) return null;
  const resolved = path.resolve(IMAGES_DIR, base);
  if (!resolved.startsWith(IMAGES_DIR + path.sep)) return null;
  return { filename: base, resolvedPath: resolved };
}

function decodeBase64Image(contentBase64) {
  if (typeof contentBase64 !== 'string' || !contentBase64) return null;
  const cleaned = contentBase64.includes(',') ? contentBase64.split(',').pop() : contentBase64;
  if (!cleaned) return null;
  const buffer = Buffer.from(cleaned, 'base64');
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
  return buffer;
}

function isValidHttpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidImageRef(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const trimmed = value.trim();
  if (trimmed.startsWith('Images/') && !trimmed.includes('..')) {
    return Boolean(sanitizeImageFilename(trimmed.slice('Images/'.length)));
  }
  return isValidHttpUrl(trimmed);
}

function readAppsList() {
  if (!fs.existsSync(APPS_FILE)) return [];
  const raw = fs.readFileSync(APPS_FILE, 'utf8');
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

function writeAppsList(apps) {
  fs.writeFileSync(APPS_FILE, JSON.stringify(apps, null, 2) + '\n', 'utf8');
}

async function upsertGithubFile({ token, owner, repo, branch, repoPath, contentBuffer, message }) {
  if (!/^[a-zA-Z0-9._-]+$/.test(owner) || !/^[a-zA-Z0-9._-]+$/.test(repo)) {
    throw new Error('Invalid GitHub repository configuration.');
  }

  const encodedPath = repoPath.split('/').map(encodeURIComponent).join('/');
  const repoApiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const apiUrl = `${repoApiUrl}/contents/${encodedPath}`;
  const headers = {
    'Accept': 'application/vnd.github+json',
    'Authorization': `Bearer ${token}`,
    'User-Agent': 'SLM-TECHNOLOGY-Admin',
    'Content-Type': 'application/json'
  };

  let targetBranch = branch;
  if (!process.env.GITHUB_BRANCH) {
    const repoRes = await fetch(repoApiUrl, { headers });
    if (repoRes.ok) {
      const repoInfo = await repoRes.json();
      if (repoInfo?.default_branch) {
        targetBranch = repoInfo.default_branch;
      }
    }
  }

  let existingSha;
  const checkRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(targetBranch)}`, { headers });
  if (checkRes.ok) {
    const existingData = await checkRes.json();
    if (existingData && typeof existingData.sha === 'string') {
      existingSha = existingData.sha;
    }
  } else if (checkRes.status !== 404) {
    const errText = await checkRes.text();
    if (checkRes.status === 403 || errText.includes('Resource not accessible')) {
      throw new Error('GitHub 403 (Resource not accessible by personal access token): Ensure the token has "Contents: Read and write" access to this repository (or classic "repo" scope).');
    }
    throw new Error(`GitHub lookup failed (${checkRes.status}): ${errText}`);
  }

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message,
      content: contentBuffer.toString('base64'),
      branch: targetBranch,
      ...(existingSha ? { sha: existingSha } : {})
    })
  });

  if (!putRes.ok) {
    const errText = await putRes.text();
    if (putRes.status === 403 || errText.includes('Resource not accessible')) {
      throw new Error('GitHub 403 (Resource not accessible by personal access token): Ensure the token has "Contents: Read and write" access to this repository (or classic "repo" scope).');
    }
    throw new Error(`GitHub upload failed for ${repoPath} (${putRes.status}): ${errText}`);
  }

  const result = await putRes.json();
  return result?.commit?.html_url || '';
}

// Admin API Routes
app.get('/api/admin/status', (req, res) => {
  const { owner, repo, branch, token } = getGithubConfig();
  const envConfigured = Boolean((process.env.ADMIN_PASSWORD || '').trim());
  const needsSetup = !envConfigured && !hasClaimedPassword();

  res.json({
    mode: 'server',
    configured: envConfigured || hasClaimedPassword(),
    needsSetup,
    githubConfigured: Boolean(token),
    owner,
    repo,
    branch
  });
});

app.post('/api/admin/bootstrap', (req, res) => {
  const envConfigured = Boolean((process.env.ADMIN_PASSWORD || '').trim());
  if (envConfigured || hasClaimedPassword()) {
    return res.status(409).json({ error: 'Admin password is already configured.' });
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify({ salt, hash, createdAt: new Date().toISOString() }, null, 2), {
    encoding: 'utf8',
    mode: 0o600
  });

  const { owner, repo, branch, token } = getGithubConfig();
  return res.json({
    token: createSessionToken(),
    githubConfigured: Boolean(token),
    owner,
    repo,
    branch
  });
});

app.post('/api/admin/login', (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!verifyPassword(password)) {
    return res.status(401).json({ error: 'Invalid admin password.' });
  }

  const { owner, repo, branch, token } = getGithubConfig();
  return res.json({
    token: createSessionToken(),
    githubConfigured: Boolean(token),
    owner,
    repo,
    branch
  });
});

app.get('/api/admin/apps', requireAuth, (req, res) => {
  try {
    return res.json({ apps: readAppsList() });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to read apps catalog.' });
  }
});

app.post('/api/admin/apps', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const appInput = body.app || {};
    const insertPosition = body.insertPosition === 'bottom' ? 'bottom' : 'top';
    const syncGithub = Boolean(body.syncGithub);

    const name = String(appInput.name || '').trim();
    const subtitle = String(appInput.subtitle || '').trim();
    const accent = ALLOWED_ACCENTS.has(appInput.accent) ? appInput.accent : 'indigo';
    const apkUrl = String(appInput.apkUrl || '').trim();
    const descBn = String(appInput.description?.bn || '').trim();
    const descEn = String(appInput.description?.en || '').trim();
    const featuresBn = Array.isArray(appInput.features?.bn)
      ? appInput.features.bn.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const featuresEn = Array.isArray(appInput.features?.en)
      ? appInput.features.en.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const releaseOwner = String(appInput.releaseOwner || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
    const releaseRepo = String(appInput.releaseRepo || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');

    if (!name || !descBn || !descEn || !isValidHttpUrl(apkUrl)) {
      return res.status(400).json({ error: 'Name, Bangla/English descriptions, and a valid http/https APK URL are required.' });
    }
    if (!featuresBn.length || !featuresEn.length) {
      return res.status(400).json({ error: 'At least one feature in both Bangla and English is required.' });
    }

    fs.mkdirSync(IMAGES_DIR, { recursive: true });
    const filesToPush = [];

    let iconType = 'fa';
    let iconImage = '';
    let iconClass = String(appInput.iconClass || 'fa-solid fa-mobile-screen-button').trim().replace(/[^a-zA-Z0-9 -]/g, '');

    if (body.iconFile && body.iconFile.filename && body.iconFile.contentBase64) {
      const target = sanitizeImageFilename(body.iconFile.filename);
      const buffer = decodeBase64Image(body.iconFile.contentBase64);
      if (!target || !buffer) {
        return res.status(400).json({ error: 'Invalid icon image file (allowed: png, jpg, jpeg, webp up to 5MB).' });
      }
      fs.writeFileSync(target.resolvedPath, buffer);
      iconType = 'image';
      iconImage = `Images/${target.filename}`;
      filesToPush.push({ repoPath: iconImage, buffer });
    } else if (appInput.iconType === 'image' && isValidImageRef(appInput.iconImage)) {
      iconType = 'image';
      iconImage = appInput.iconImage.trim();
    }

    const screenshots = [];
    if (Array.isArray(body.screenshotFiles)) {
      for (const fileItem of body.screenshotFiles.slice(0, 15)) {
        if (!fileItem || !fileItem.filename || !fileItem.contentBase64) continue;
        const target = sanitizeImageFilename(fileItem.filename);
        const buffer = decodeBase64Image(fileItem.contentBase64);
        if (!target || !buffer) {
          return res.status(400).json({ error: `Invalid screenshot file: ${fileItem.filename || 'unknown'}` });
        }
        fs.writeFileSync(target.resolvedPath, buffer);
        const relPath = `Images/${target.filename}`;
        screenshots.push(relPath);
        filesToPush.push({ repoPath: relPath, buffer });
      }
    }

    if (Array.isArray(appInput.screenshots)) {
      for (const ref of appInput.screenshots) {
        if (isValidImageRef(ref) && !screenshots.includes(ref.trim())) {
          screenshots.push(ref.trim());
        }
      }
    }

    const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app';
    const existingApps = readAppsList();
    let newId = slugBase;
    let suffix = 2;
    while (existingApps.some((item) => item.id === newId)) {
      newId = `${slugBase}-${suffix++}`;
    }

    const newApp = {
      id: newId,
      name,
      accent,
      subtitle,
      iconType,
      iconImage,
      iconClass,
      releaseOwner,
      releaseRepo,
      description: { bn: descBn, en: descEn },
      features: { bn: featuresBn, en: featuresEn },
      apkUrl,
      screenshots
    };

    const updatedApps = insertPosition === 'top' ? [newApp, ...existingApps] : [...existingApps, newApp];
    writeAppsList(updatedApps);

    const { owner, repo, branch, token } = getGithubConfig();
    let githubSynced = false;
    let commitUrl = '';

    if (syncGithub) {
      if (!token) {
        return res.status(400).json({
          error: 'GITHUB_TOKEN is not configured in server Secrets/environment.',
          localSaved: true,
          apps: updatedApps
        });
      }

      for (const f of filesToPush) {
        await upsertGithubFile({
          token,
          owner,
          repo,
          branch,
          repoPath: f.repoPath,
          contentBuffer: f.buffer,
          message: `Add ${name} asset (${f.repoPath})`
        });
      }

      const appsBuffer = Buffer.from(JSON.stringify(updatedApps, null, 2) + '\n', 'utf8');
      commitUrl = await upsertGithubFile({
        token,
        owner,
        repo,
        branch,
        repoPath: 'apps.json',
        contentBuffer: appsBuffer,
        message: `Add ${name} to apps.json via Admin`
      });
      githubSynced = true;
    }

    return res.json({
      ok: true,
      app: newApp,
      apps: updatedApps,
      githubSynced,
      commitUrl
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to publish app.' });
  }
});

app.put('/api/admin/apps/:id', requireAuth, async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const existingApps = readAppsList();
    const currentIndex = existingApps.findIndex((item) => item.id === id);
    if (currentIndex === -1) {
      return res.status(404).json({ error: 'App not found.' });
    }

    const currentApp = existingApps[currentIndex];
    const body = req.body || {};
    const appInput = body.app || {};
    const insertPosition = body.insertPosition === 'top' || body.insertPosition === 'bottom' ? body.insertPosition : 'keep';
    const syncGithub = Boolean(body.syncGithub);

    const name = String(appInput.name || '').trim();
    const subtitle = String(appInput.subtitle || '').trim();
    const accent = ALLOWED_ACCENTS.has(appInput.accent) ? appInput.accent : (currentApp.accent || 'indigo');
    const apkUrl = String(appInput.apkUrl || '').trim();
    const descBn = String(appInput.description?.bn || '').trim();
    const descEn = String(appInput.description?.en || '').trim();
    const featuresBn = Array.isArray(appInput.features?.bn)
      ? appInput.features.bn.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const featuresEn = Array.isArray(appInput.features?.en)
      ? appInput.features.en.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const releaseOwner = String(appInput.releaseOwner || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
    const releaseRepo = String(appInput.releaseRepo || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');

    if (!name || !descBn || !descEn || !isValidHttpUrl(apkUrl)) {
      return res.status(400).json({ error: 'Name, Bangla/English descriptions, and a valid http/https APK URL are required.' });
    }
    if (!featuresBn.length || !featuresEn.length) {
      return res.status(400).json({ error: 'At least one feature in both Bangla and English is required.' });
    }

    fs.mkdirSync(IMAGES_DIR, { recursive: true });
    const filesToPush = [];

    let iconType = 'fa';
    let iconImage = '';
    const iconClass = String(appInput.iconClass || currentApp.iconClass || 'fa-solid fa-mobile-screen-button').trim().replace(/[^a-zA-Z0-9 -]/g, '');

    if (body.iconFile && body.iconFile.filename && body.iconFile.contentBase64) {
      const target = sanitizeImageFilename(body.iconFile.filename);
      const buffer = decodeBase64Image(body.iconFile.contentBase64);
      if (!target || !buffer) {
        return res.status(400).json({ error: 'Invalid icon image file (allowed: png, jpg, jpeg, webp up to 5MB).' });
      }
      fs.writeFileSync(target.resolvedPath, buffer);
      iconType = 'image';
      iconImage = `Images/${target.filename}`;
      filesToPush.push({ repoPath: iconImage, buffer });
    } else if (appInput.iconType === 'image' && isValidImageRef(appInput.iconImage)) {
      iconType = 'image';
      iconImage = appInput.iconImage.trim();
    }

    const screenshots = [];
    if (Array.isArray(appInput.screenshots)) {
      for (const ref of appInput.screenshots) {
        if (isValidImageRef(ref) && !screenshots.includes(ref.trim())) {
          screenshots.push(ref.trim());
        }
      }
    }

    if (Array.isArray(body.screenshotFiles)) {
      for (const fileItem of body.screenshotFiles.slice(0, 15)) {
        if (!fileItem || !fileItem.filename || !fileItem.contentBase64) continue;
        const target = sanitizeImageFilename(fileItem.filename);
        const buffer = decodeBase64Image(fileItem.contentBase64);
        if (!target || !buffer) {
          return res.status(400).json({ error: `Invalid screenshot file: ${fileItem.filename || 'unknown'}` });
        }
        fs.writeFileSync(target.resolvedPath, buffer);
        const relPath = `Images/${target.filename}`;
        if (!screenshots.includes(relPath)) {
          screenshots.push(relPath);
        }
        filesToPush.push({ repoPath: relPath, buffer });
      }
    }

    const updatedApp = {
      id,
      name,
      accent,
      subtitle,
      iconType,
      iconImage,
      iconClass,
      releaseOwner,
      releaseRepo,
      description: { bn: descBn, en: descEn },
      features: { bn: featuresBn, en: featuresEn },
      apkUrl,
      screenshots
    };

    let updatedApps;
    if (insertPosition === 'top') {
      updatedApps = [updatedApp, ...existingApps.filter((item) => item.id !== id)];
    } else if (insertPosition === 'bottom') {
      updatedApps = [...existingApps.filter((item) => item.id !== id), updatedApp];
    } else {
      updatedApps = existingApps.map((item) => (item.id === id ? updatedApp : item));
    }

    writeAppsList(updatedApps);

    const { owner, repo, branch, token } = getGithubConfig();
    let githubSynced = false;
    let commitUrl = '';

    if (syncGithub) {
      if (!token) {
        return res.status(400).json({
          error: 'GITHUB_TOKEN is not configured in server Secrets/environment.',
          localSaved: true,
          apps: updatedApps
        });
      }

      for (const f of filesToPush) {
        await upsertGithubFile({
          token,
          owner,
          repo,
          branch,
          repoPath: f.repoPath,
          contentBuffer: f.buffer,
          message: `Update ${name} asset (${f.repoPath})`
        });
      }

      const appsBuffer = Buffer.from(JSON.stringify(updatedApps, null, 2) + '\n', 'utf8');
      commitUrl = await upsertGithubFile({
        token,
        owner,
        repo,
        branch,
        repoPath: 'apps.json',
        contentBuffer: appsBuffer,
        message: `Update ${name} in apps.json via Admin`
      });
      githubSynced = true;
    }

    return res.json({
      ok: true,
      app: updatedApp,
      apps: updatedApps,
      githubSynced,
      commitUrl
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to update app.' });
  }
});

app.delete('/api/admin/apps/:id', requireAuth, async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const existingApps = readAppsList();
    const targetApp = existingApps.find((item) => item.id === id);
    if (!targetApp) {
      return res.status(404).json({ error: 'App not found.' });
    }

    const updatedApps = existingApps.filter((item) => item.id !== id);
    writeAppsList(updatedApps);

    const { owner, repo, branch, token } = getGithubConfig();
    let githubSynced = false;
    let commitUrl = '';

    if (req.query.syncGithub === 'true' && token) {
      const appsBuffer = Buffer.from(JSON.stringify(updatedApps, null, 2) + '\n', 'utf8');
      commitUrl = await upsertGithubFile({
        token,
        owner,
        repo,
        branch,
        repoPath: 'apps.json',
        contentBuffer: appsBuffer,
        message: `Remove ${targetApp.name} from apps.json via Admin`
      });
      githubSynced = true;
    }

    return res.json({ ok: true, apps: updatedApps, githubSynced, commitUrl });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to remove app.' });
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use(express.static(__dirname));

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
