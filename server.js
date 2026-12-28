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
const DIST_DIR = path.resolve(__dirname, 'dist');
const APPS_FILE = path.resolve(__dirname, 'apps.json');
const DATA_DIR = path.resolve(__dirname, '.data');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ALLOWED_IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const ALLOWED_ACCENTS = new Set(['teal', 'emerald', 'indigo', 'amber', 'blue', 'rose']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const PROTECTED_CORE_IMAGES = new Set(['Images/hero_bg.jpg', 'Images/Salim_Hossain.png']);
const PROTECTED_REPO_FILES = new Set([
  'index.html',
  'admin.html',
  'apps.json',
  'package.json',
  'server.js',
  'vite.config.ts',
  'tsconfig.json',
  'metadata.json',
  '.gitignore',
  '.env.example',
  'bun.lock'
]);

app.use(express.json({ limit: '25mb' }));

// Block direct HTTP access to server/source/config/runtime files
const BLOCKED_PREFIXES = [
  '/.env',
  '/.data',
  '/.git',
  '/server.js',
  '/package.json',
  '/bun.lock',
  '/.gitignore',
  '/src',
  '/vite.config.ts',
  '/tsconfig.json'
];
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
  if (typeof value !== 'string' || !value.trim()) return false;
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

function collectReferencedImages(apps) {
  const used = new Set(PROTECTED_CORE_IMAGES);
  for (const item of apps) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.iconImage === 'string' && item.iconImage.trim()) {
      used.add(item.iconImage.trim());
    }
    for (const key of ['screenshots', 'desktopScreenshots', 'mobileScreenshots']) {
      if (Array.isArray(item[key])) {
        for (const ref of item[key]) {
          if (typeof ref === 'string' && ref.trim()) {
            used.add(ref.trim());
          }
        }
      }
    }
  }
  return used;
}

function isProtectedRepoPath(repoPath, usedImages) {
  const normalized = String(repoPath || '').replace(/^\/+/, '');
  if (!normalized || normalized.includes('..')) return true;
  if (PROTECTED_REPO_FILES.has(normalized)) return true;
  if (normalized.startsWith('src/') || normalized.startsWith('.github/')) return true;
  if (usedImages.has(normalized)) return true;
  return false;
}

function classifyRepoFile(filePath, usedImages) {
  const lower = filePath.toLowerCase();
  const base = path.posix.basename(filePath);
  const ext = path.posix.extname(lower);
  const isImage = ALLOWED_IMAGE_EXT.has(ext) || ext === '.gif' || ext === '.svg';

  if (
    base === '. gitkeep' ||
    base === '.DS_Store' ||
    base === 'Thumbs.db' ||
    lower.endsWith('.bak') ||
    lower.endsWith('.tmp') ||
    lower.endsWith('.orig') ||
    filePath.startsWith('public/assets/aistudio/')
  ) {
    return {
      category: 'junk',
      reason: filePath.startsWith('public/assets/aistudio/')
        ? 'Duplicate uploaded attachment folder'
        : 'Temporary or stray system file',
      isImage
    };
  }

  if (filePath.startsWith('Images/') && isImage && !usedImages.has(filePath)) {
    return {
      category: 'unused-image',
      reason: 'Not referenced in apps.json or core UI',
      isImage: true
    };
  }

  return {
    category: 'other',
    reason: 'Other repository file',
    isImage
  };
}

function saveUploadedImagesList(fileList, existingRefs, filesToPush) {
  const result = [];
  if (Array.isArray(existingRefs)) {
    for (const ref of existingRefs) {
      if (isValidImageRef(ref) && !result.includes(ref.trim())) {
        result.push(ref.trim());
      }
    }
  }
  if (Array.isArray(fileList)) {
    for (const fileItem of fileList.slice(0, 15)) {
      if (!fileItem || !fileItem.filename || !fileItem.contentBase64) continue;
      const target = sanitizeImageFilename(fileItem.filename);
      const buffer = decodeBase64Image(fileItem.contentBase64);
      if (!target || !buffer) {
        throw new Error(`Invalid image file: ${fileItem.filename || 'unknown'} (allowed: png, jpg, jpeg, webp up to 5MB).`);
      }
      fs.writeFileSync(target.resolvedPath, buffer);
      const relPath = `Images/${target.filename}`;
      if (!result.includes(relPath)) {
        result.push(relPath);
      }
      filesToPush.push({ repoPath: relPath, buffer });
    }
  }
  return result;
}

async function resolveGithubBranch({ token, owner, repo, branch }) {
  const repoApiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const headers = {
    'Accept': 'application/vnd.github+json',
    'Authorization': `Bearer ${token}`,
    'User-Agent': 'SLM-TECHNOLOGY-Admin'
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
  return targetBranch;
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

  const targetBranch = await resolveGithubBranch({ token, owner, repo, branch });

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

async function deleteGithubFile({ token, owner, repo, branch, repoPath, sha, message }) {
  const encodedPath = repoPath.split('/').map(encodeURIComponent).join('/');
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;
  const headers = {
    'Accept': 'application/vnd.github+json',
    'Authorization': `Bearer ${token}`,
    'User-Agent': 'SLM-TECHNOLOGY-Admin',
    'Content-Type': 'application/json'
  };

  let fileSha = sha;
  if (!fileSha) {
    const checkRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers });
    if (!checkRes.ok) {
      throw new Error(`File not found on GitHub: ${repoPath}`);
    }
    const existing = await checkRes.json();
    fileSha = existing.sha;
  }

  const delRes = await fetch(apiUrl, {
    method: 'DELETE',
    headers,
    body: JSON.stringify({
      message,
      sha: fileSha,
      branch
    })
  });

  if (!delRes.ok) {
    const errText = await delRes.text();
    if (delRes.status === 403 || errText.includes('Resource not accessible')) {
      throw new Error('GitHub 403: Ensure your token has "Contents: Read and write" permission.');
    }
    throw new Error(`Failed to delete ${repoPath} (${delRes.status})`);
  }

  const result = await delRes.json();
  return result?.commit?.html_url || '';
}

function buildPortfolioItem({ id, body, currentItem = null }) {
  const appInput = body.app || {};
  const itemType = appInput.type === 'website' ? 'website' : 'app';
  const name = String(appInput.name || '').trim();
  const subtitle = String(appInput.subtitle || '').trim();
  const category = String(appInput.category || '').trim();
  const accent = ALLOWED_ACCENTS.has(appInput.accent) ? appInput.accent : (currentItem?.accent || 'indigo');
  const apkUrl = String(appInput.apkUrl || '').trim();
  const liveUrl = String(appInput.liveUrl || '').trim();
  const descBn = String(appInput.description?.bn || '').trim();
  const descEn = String(appInput.description?.en || '').trim();
  const featuresBn = Array.isArray(appInput.features?.bn)
    ? appInput.features.bn.map((s) => String(s).trim()).filter(Boolean)
    : [];
  const featuresEn = Array.isArray(appInput.features?.en)
    ? appInput.features.en.map((s) => String(s).trim()).filter(Boolean)
    : [];
  const techStack = Array.isArray(appInput.techStack)
    ? appInput.techStack.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
    : [];
  const releaseOwner = String(appInput.releaseOwner || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
  const releaseRepo = String(appInput.releaseRepo || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');

  if (!name || !descBn || !descEn) {
    throw Object.assign(new Error('Name and Bangla/English descriptions are required.'), { statusCode: 400 });
  }
  if (itemType === 'app' && !isValidHttpUrl(apkUrl)) {
    throw Object.assign(new Error('A valid http/https APK URL is required for Android apps.'), { statusCode: 400 });
  }
  if (itemType === 'website' && !isValidHttpUrl(liveUrl)) {
    throw Object.assign(new Error('A valid http/https Live Website URL is required for websites.'), { statusCode: 400 });
  }
  if (!featuresBn.length || !featuresEn.length) {
    throw Object.assign(new Error('At least one feature in both Bangla and English is required.'), { statusCode: 400 });
  }

  fs.mkdirSync(IMAGES_DIR, { recursive: true });
  const filesToPush = [];

  let iconType = 'fa';
  let iconImage = '';
  const iconClass = String(appInput.iconClass || currentItem?.iconClass || (itemType === 'website' ? 'fa-solid fa-globe' : 'fa-solid fa-mobile-screen-button'))
    .trim()
    .replace(/[^a-zA-Z0-9 -]/g, '');

  if (body.iconFile && body.iconFile.filename && body.iconFile.contentBase64) {
    const target = sanitizeImageFilename(body.iconFile.filename);
    const buffer = decodeBase64Image(body.iconFile.contentBase64);
    if (!target || !buffer) {
      throw Object.assign(new Error('Invalid icon image file (allowed: png, jpg, jpeg, webp up to 5MB).'), { statusCode: 400 });
    }
    fs.writeFileSync(target.resolvedPath, buffer);
    iconType = 'image';
    iconImage = `Images/${target.filename}`;
    filesToPush.push({ repoPath: iconImage, buffer });
  } else if (appInput.iconType === 'image' && isValidImageRef(appInput.iconImage)) {
    iconType = 'image';
    iconImage = appInput.iconImage.trim();
  }

  const screenshots = saveUploadedImagesList(body.screenshotFiles, appInput.screenshots, filesToPush);
  const desktopScreenshots = saveUploadedImagesList(body.desktopScreenshotFiles, appInput.desktopScreenshots, filesToPush);
  const mobileScreenshots = saveUploadedImagesList(body.mobileScreenshotFiles, appInput.mobileScreenshots, filesToPush);

  const item = {
    id,
    type: itemType,
    name,
    accent,
    subtitle,
    category,
    iconType,
    iconImage,
    iconClass,
    releaseOwner,
    releaseRepo,
    description: { bn: descBn, en: descEn },
    features: { bn: featuresBn, en: featuresEn },
    apkUrl: itemType === 'app' ? apkUrl : (apkUrl && isValidHttpUrl(apkUrl) ? apkUrl : ''),
    liveUrl: itemType === 'website' ? liveUrl : (liveUrl && isValidHttpUrl(liveUrl) ? liveUrl : ''),
    techStack,
    screenshots: itemType === 'website' && !screenshots.length ? desktopScreenshots : screenshots,
    desktopScreenshots,
    mobileScreenshots
  };

  return { item, filesToPush };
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
  } catch {
    return res.status(500).json({ error: 'Failed to read apps catalog.' });
  }
});

app.post('/api/admin/apps', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const insertPosition = body.insertPosition === 'bottom' ? 'bottom' : 'top';
    const syncGithub = Boolean(body.syncGithub);

    const rawName = String(body.app?.name || '').trim();
    const slugBase = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
    const existingApps = readAppsList();
    let newId = slugBase;
    let suffix = 2;
    while (existingApps.some((item) => item.id === newId)) {
      newId = `${slugBase}-${suffix++}`;
    }

    const { item: newItem, filesToPush } = buildPortfolioItem({ id: newId, body });
    const updatedApps = insertPosition === 'top' ? [newItem, ...existingApps] : [...existingApps, newItem];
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
          message: `Add ${newItem.name} asset (${f.repoPath})`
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
        message: `Add ${newItem.name} to apps.json via Admin`
      });
      githubSynced = true;
    }

    return res.json({
      ok: true,
      app: newItem,
      apps: updatedApps,
      githubSynced,
      commitUrl
    });
  } catch (err) {
    const code = err?.statusCode || 500;
    return res.status(code).json({ error: err?.message || 'Failed to publish project.' });
  }
});

app.put('/api/admin/apps/:id', requireAuth, async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const existingApps = readAppsList();
    const currentIndex = existingApps.findIndex((item) => item.id === id);
    if (currentIndex === -1) {
      return res.status(404).json({ error: 'Project not found.' });
    }

    const currentApp = existingApps[currentIndex];
    const body = req.body || {};
    const insertPosition = body.insertPosition === 'top' || body.insertPosition === 'bottom' ? body.insertPosition : 'keep';
    const syncGithub = Boolean(body.syncGithub);

    const { item: updatedItem, filesToPush } = buildPortfolioItem({ id, body, currentItem: currentApp });

    let updatedApps;
    if (insertPosition === 'top') {
      updatedApps = [updatedItem, ...existingApps.filter((item) => item.id !== id)];
    } else if (insertPosition === 'bottom') {
      updatedApps = [...existingApps.filter((item) => item.id !== id), updatedItem];
    } else {
      updatedApps = existingApps.map((item) => (item.id === id ? updatedItem : item));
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
          message: `Update ${updatedItem.name} asset (${f.repoPath})`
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
        message: `Update ${updatedItem.name} in apps.json via Admin`
      });
      githubSynced = true;
    }

    return res.json({
      ok: true,
      app: updatedItem,
      apps: updatedApps,
      githubSynced,
      commitUrl
    });
  } catch (err) {
    const code = err?.statusCode || 500;
    return res.status(code).json({ error: err?.message || 'Failed to update project.' });
  }
});

app.delete('/api/admin/apps/:id', requireAuth, async (req, res) => {
  try {
    const id = String(req.params.id || '').trim();
    const existingApps = readAppsList();
    const targetApp = existingApps.find((item) => item.id === id);
    if (!targetApp) {
      return res.status(404).json({ error: 'Project not found.' });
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
    return res.status(500).json({ error: err?.message || 'Failed to remove project.' });
  }
});

// GitHub Repository Unused File Scanner & Safe Deleter
app.get('/api/admin/github/scan', requireAuth, async (req, res) => {
  try {
    const { owner, repo, branch, token } = getGithubConfig();
    if (!token) {
      return res.status(400).json({ error: 'GITHUB_TOKEN is not configured in server Secrets.' });
    }

    const targetBranch = await resolveGithubBranch({ token, owner, repo, branch });
    const treeUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(targetBranch)}?recursive=1`;
    const treeRes = await fetch(treeUrl, {
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${token}`,
        'User-Agent': 'SLM-TECHNOLOGY-Admin'
      }
    });

    if (!treeRes.ok) {
      const errText = await treeRes.text();
      if (treeRes.status === 403 || errText.includes('Resource not accessible')) {
        return res.status(403).json({ error: 'GitHub 403: Ensure GITHUB_TOKEN has Contents read/write access.' });
      }
      return res.status(treeRes.status).json({ error: `GitHub tree scan failed (${treeRes.status}).` });
    }

    const treeData = await treeRes.json();
    const blobs = Array.isArray(treeData.tree) ? treeData.tree.filter((n) => n.type === 'blob') : [];
    const usedImages = collectReferencedImages(readAppsList());

    const items = [];
    let protectedCount = 0;
    let unusedImagesCount = 0;
    let junkCount = 0;

    for (const node of blobs) {
      const filePath = String(node.path || '');
      if (isProtectedRepoPath(filePath, usedImages)) {
        protectedCount++;
        continue;
      }
      const meta = classifyRepoFile(filePath, usedImages);
      if (meta.category === 'unused-image') unusedImagesCount++;
      if (meta.category === 'junk') junkCount++;
      items.push({
        path: filePath,
        size: Number(node.size || 0),
        sha: String(node.sha || ''),
        category: meta.category,
        reason: meta.reason,
        isImage: meta.isImage
      });
    }

    items.sort((a, b) => {
      const order = { 'junk': 0, 'unused-image': 1, 'other': 2 };
      return order[a.category] - order[b.category] || a.path.localeCompare(b.path);
    });

    return res.json({
      owner,
      repo,
      branch: targetBranch,
      totalFiles: blobs.length,
      protectedCount,
      usedImagesCount: usedImages.size,
      unusedImagesCount,
      junkCount,
      items
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'GitHub scan failed.' });
  }
});

app.post('/api/admin/github/delete-files', requireAuth, async (req, res) => {
  try {
    const { owner, repo, branch, token } = getGithubConfig();
    if (!token) {
      return res.status(400).json({ error: 'GITHUB_TOKEN is not configured in server Secrets.' });
    }

    const files = Array.isArray(req.body?.files) ? req.body.files.slice(0, 50) : [];
    if (!files.length) {
      return res.status(400).json({ error: 'No files selected for deletion.' });
    }

    const usedImages = collectReferencedImages(readAppsList());
    const targetBranch = await resolveGithubBranch({ token, owner, repo, branch });
    const deleted = [];
    const failed = [];

    for (const f of files) {
      const filePath = String(f?.path || '').trim();
      const sha = typeof f?.sha === 'string' ? f.sha.trim() : '';
      if (!filePath || isProtectedRepoPath(filePath, usedImages)) {
        failed.push({ path: filePath, error: 'Protected file cannot be deleted.' });
        continue;
      }

      try {
        const commitUrl = await deleteGithubFile({
          token,
          owner,
          repo,
          branch: targetBranch,
          repoPath: filePath,
          sha,
          message: `Remove unused file (${filePath}) via Admin Cleanup`
        });

        // Remove matching local copy inside Images/ if present
        if (filePath.startsWith('Images/') && !filePath.includes('..')) {
          const localResolved = path.resolve(__dirname, filePath);
          if (localResolved.startsWith(IMAGES_DIR + path.sep) && fs.existsSync(localResolved)) {
            fs.unlinkSync(localResolved);
          }
        }
        deleted.push({ path: filePath, commitUrl });
      } catch (err) {
        failed.push({ path: filePath, error: err?.message || 'Delete failed' });
      }
    }

    return res.json({ ok: true, deleted, failed });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to delete selected files.' });
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Always serve live Images/ and apps.json from workspace root so Admin edits appear immediately
app.use('/Images', express.static(IMAGES_DIR));
app.get('/apps.json', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(APPS_FILE);
});

// Serve built Vite dist/ if present, otherwise fallback to root static files
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/admin.html', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'admin.html'));
  });
  app.get('/admin', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'admin.html'));
  });
  app.use((req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  app.use(express.static(__dirname));
  app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
