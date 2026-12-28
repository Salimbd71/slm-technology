import { AccentColor, Lang } from '../types';

export const ACCENT_MAP: Record<
  AccentColor,
  {
    primaryBtn: string;
    softBg: string;
    text: string;
    ring: string;
    dot: string;
    border: string;
  }
> = {
  indigo: {
    primaryBtn: 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm',
    softBg: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    text: 'text-indigo-600 dark:text-indigo-400',
    ring: 'ring-indigo-500/40',
    dot: 'bg-indigo-600 dark:bg-indigo-400',
    border: 'border-indigo-500/35'
  },
  teal: {
    primaryBtn: 'bg-teal-600 hover:bg-teal-500 text-white shadow-sm',
    softBg: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
    text: 'text-teal-600 dark:text-teal-400',
    ring: 'ring-teal-500/40',
    dot: 'bg-teal-600 dark:bg-teal-400',
    border: 'border-teal-500/35'
  },
  emerald: {
    primaryBtn: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm',
    softBg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    text: 'text-emerald-600 dark:text-emerald-400',
    ring: 'ring-emerald-500/40',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
    border: 'border-emerald-500/35'
  },
  blue: {
    primaryBtn: 'bg-blue-600 hover:bg-blue-500 text-white shadow-sm',
    softBg: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
    text: 'text-blue-600 dark:text-blue-400',
    ring: 'ring-blue-500/40',
    dot: 'bg-blue-600 dark:bg-blue-400',
    border: 'border-blue-500/35'
  },
  amber: {
    primaryBtn: 'bg-amber-600 hover:bg-amber-500 text-white shadow-sm',
    softBg: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    text: 'text-amber-600 dark:text-amber-400',
    ring: 'ring-amber-500/40',
    dot: 'bg-amber-600 dark:bg-amber-400',
    border: 'border-amber-500/35'
  },
  rose: {
    primaryBtn: 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm',
    softBg: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
    text: 'text-rose-600 dark:text-rose-400',
    ring: 'ring-rose-500/40',
    dot: 'bg-rose-600 dark:bg-rose-400',
    border: 'border-rose-500/35'
  }
};

export function getAccent(accent?: string) {
  if (accent && accent in ACCENT_MAP) {
    return ACCENT_MAP[accent as AccentColor];
  }
  return ACCENT_MAP.indigo;
}

export function isSafeUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('Images/') && !trimmed.includes('..')) return true;
  return false;
}

export function formatDomain(url?: string): string {
  if (!url) return 'slm-project.web.app';
  try {
    const parsed = new URL(url);
    return parsed.hostname + (parsed.pathname !== '/' ? parsed.pathname.replace(/\/$/, '') : '');
  } catch {
    return url.replace(/^https?:\/\//i, '');
  }
}

export function sanitizeFilename(raw: string): string {
  const clean = String(raw || '').trim().replace(/[^a-zA-Z0-9._-]/g, '_');
  return clean || `img_${Date.now()}.png`;
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.includes(',') ? res.split(',').pop() || '' : res);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// AES-GCM Encrypted Browser Token Vault (never writes plaintext token to storage)
function bytesToBase64(arr: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const arr = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

async function deriveAesKey(pin: string, saltBytes: Uint8Array<ArrayBuffer>) {
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return window.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptTokenToVault(token: string, pin: string): Promise<string> {
  const saltBuf = new ArrayBuffer(16);
  const ivBuf = new ArrayBuffer(12);
  const salt = window.crypto.getRandomValues(new Uint8Array(saltBuf));
  const iv = window.crypto.getRandomValues(new Uint8Array(ivBuf));
  const key = await deriveAesKey(pin, salt);
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(token)
  );
  return JSON.stringify({
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(cipherBuf))
  });
}

export async function decryptTokenFromVault(vaultJson: string, pin: string): Promise<string> {
  const parsed = JSON.parse(vaultJson) as { salt: string; iv: string; data: string };
  const salt = base64ToBytes(parsed.salt);
  const iv = base64ToBytes(parsed.iv);
  const data = base64ToBytes(parsed.data);
  const key = await deriveAesKey(pin, salt);
  const plainBuf = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    data
  );
  return new TextDecoder().decode(plainBuf);
}

export function parseOwnerRepo(raw: string): { owner: string; repo: string } | null {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  return { owner: parts[0], repo: parts[1] };
}

export function formatGithubError(status: number, message: string, lang: Lang): string {
  const msg = String(message || '');
  if (status === 403 || msg.toLowerCase().includes('resource not accessible')) {
    return lang === 'en'
      ? 'GitHub 403 (Resource not accessible by personal access token): Select this repository under "Repository access" and set Repository permissions -> Contents = "Read and write" (or use a Classic token with "repo" scope).'
      : 'GitHub 403 (Resource not accessible by personal access token): Fine-grained Token হলে Repository access-এ এই রেপো সিলেক্ট করে Contents = "Read and write" দিন (অথবা Classic Token-এ "repo" স্কোপ দিন)।';
  }
  if (status === 401) {
    return lang === 'en'
      ? 'GitHub 401: Invalid or expired Personal Access Token.'
      : 'GitHub 401: আপনার Personal Access Token সঠিক নয় বা মেয়াদ শেষ হয়েছে।';
  }
  if (status === 404) {
    return lang === 'en'
      ? 'GitHub 404: Repository or branch not found. Check the repo name and token access.'
      : 'GitHub 404: রেপো বা ব্রাঞ্চ খুঁজে পাওয়া যায়নি। রেপো নাম ও টোকেন পারমিশন চেক করুন।';
  }
  return msg || `GitHub error (${status})`;
}

export async function resolveRepoDefaultBranch(
  token: string,
  owner: string,
  repo: string,
  lang: Lang
): Promise<string> {
  const repoApi = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const res = await fetch(repoApi, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`
    }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatGithubError(res.status, err.message, lang));
  }
  const data = await res.json();
  if (data.permissions) {
    if (data.permissions.push !== true) {
      throw new Error(formatGithubError(403, 'Resource not accessible by personal access token', lang));
    }
  } else {
    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`
      }
    });
    if (!userRes.ok) {
      throw new Error(formatGithubError(403, 'Resource not accessible by personal access token', lang));
    }
    const userData = await userRes.json();
    if (!userData.login || String(userData.login).toLowerCase() !== owner.toLowerCase()) {
      throw new Error(formatGithubError(403, 'Resource not accessible by personal access token', lang));
    }
  }
  return data.default_branch || 'main';
}

export async function githubUpsertFile(params: {
  token: string;
  owner: string;
  repo: string;
  branch?: string;
  repoPath: string;
  base64Content: string;
  message: string;
  lang: Lang;
}): Promise<string> {
  const targetBranch = params.branch || (await resolveRepoDefaultBranch(params.token, params.owner, params.repo, params.lang));
  const encodedPath = params.repoPath.split('/').map(encodeURIComponent).join('/');
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(params.owner)}/${encodeURIComponent(params.repo)}/contents/${encodedPath}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${params.token}`,
    'Content-Type': 'application/json'
  };

  let sha: string | undefined;
  const checkRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(targetBranch)}`, { headers });
  if (checkRes.ok) {
    const existing = await checkRes.json();
    sha = existing.sha;
  } else if (checkRes.status !== 404) {
    const err = await checkRes.json().catch(() => ({}));
    throw new Error(formatGithubError(checkRes.status, err.message, params.lang));
  }

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: params.message,
      content: params.base64Content,
      branch: targetBranch,
      ...(sha ? { sha } : {})
    })
  });
  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(formatGithubError(putRes.status, err.message, params.lang));
  }
  const resData = await putRes.json();
  return resData?.commit?.html_url || '';
}

export async function githubDeleteFile(params: {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  repoPath: string;
  sha: string;
  message: string;
  lang: Lang;
}): Promise<string> {
  const encodedPath = params.repoPath.split('/').map(encodeURIComponent).join('/');
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(params.owner)}/${encodeURIComponent(params.repo)}/contents/${encodedPath}`;
  const res = await fetch(apiUrl, {
    method: 'DELETE',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${params.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      message: params.message,
      sha: params.sha,
      branch: params.branch
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatGithubError(res.status, err.message, params.lang));
  }
  const data = await res.json();
  return data?.commit?.html_url || '';
}
