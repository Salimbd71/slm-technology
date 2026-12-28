import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FolderSearch,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X
} from 'lucide-react';
import { GithubRepoFileItem, GithubScanResponse, Lang, PortfolioItem } from '../types';
import { formatBytes, formatGithubError, githubDeleteFile, resolveRepoDefaultBranch } from '../utils/safe';

interface GithubCleanupPanelProps {
  lang: Lang;
  runtimeMode: 'server' | 'static';
  sessionToken: string | null;
  githubToken: string;
  repoOwner: string;
  repoName: string;
  serverGithubConfigured: boolean;
  currentItems: PortfolioItem[];
}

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

function isProtectedPath(filePath: string, usedImages: Set<string>): boolean {
  const norm = String(filePath || '').replace(/^\/+/, '');
  if (!norm || norm.includes('..')) return true;
  if (PROTECTED_REPO_FILES.has(norm)) return true;
  if (norm.startsWith('src/') || norm.startsWith('.github/')) return true;
  if (usedImages.has(norm)) return true;
  return false;
}

function collectUsedImages(items: PortfolioItem[]): Set<string> {
  const set = new Set(PROTECTED_CORE_IMAGES);
  for (const item of items) {
    if (item.iconImage?.trim()) set.add(item.iconImage.trim());
    for (const k of ['screenshots', 'desktopScreenshots', 'mobileScreenshots'] as const) {
      for (const ref of item[k] || []) {
        if (ref?.trim()) set.add(ref.trim());
      }
    }
  }
  return set;
}

function classifyFile(filePath: string, usedImages: Set<string>, lang: Lang) {
  const lower = filePath.toLowerCase();
  const base = filePath.split('/').pop() || filePath;
  const extMatch = lower.match(/\.[a-z0-9]+$/);
  const ext = extMatch ? extMatch[0] : '';
  const isImage = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext);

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
      category: 'junk' as const,
      reason: filePath.startsWith('public/assets/aistudio/')
        ? lang === 'en' ? 'Duplicate uploaded attachment' : 'ডুপ্লিকেট আপলোড করা ফাইল'
        : lang === 'en' ? 'Temporary / stray file' : 'অপ্রয়োজনীয় / টেম্প ফাইল',
      isImage
    };
  }

  if (filePath.startsWith('Images/') && isImage && !usedImages.has(filePath)) {
    return {
      category: 'unused-image' as const,
      reason: lang === 'en' ? 'Not used in any app or website' : 'কোনো অ্যাপ বা ওয়েবসাইটে ব্যবহৃত নয়',
      isImage: true
    };
  }

  return {
    category: 'other' as const,
    reason: lang === 'en' ? 'Other repository file' : 'অন্যান্য রেপো ফাইল',
    isImage
  };
}

export const GithubCleanupPanel: React.FC<GithubCleanupPanelProps> = ({
  lang,
  runtimeMode,
  sessionToken,
  githubToken,
  repoOwner,
  repoName,
  serverGithubConfigured,
  currentItems
}) => {
  const [scanData, setScanData] = useState<GithubScanResponse | null>(null);
  const [scanning, setScanning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [resultMsg, setResultMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [filterCat, setFilterCat] = useState<'recommended' | 'unused-image' | 'junk' | 'all'>('recommended');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [previewPath, setPreviewPath] = useState<string | null>(null);

  const runScan = async () => {
    setScanning(true);
    setError('');
    setResultMsg(null);
    setSelected(new Set());
    setConfirmDelete(false);

    try {
      if (runtimeMode === 'server') {
        if (!serverGithubConfigured) {
          throw new Error(
            lang === 'en'
              ? 'GITHUB_TOKEN is not configured in server Secrets yet.'
              : 'সার্ভারে GITHUB_TOKEN এখনো সেট করা হয়নি।'
          );
        }
        const res = await fetch('/api/admin/github/scan', {
          headers: { Authorization: `Bearer ${sessionToken}` }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Scan failed');
        setScanData(data);
      } else {
        const branch = await resolveRepoDefaultBranch(githubToken, repoOwner, repoName, lang);
        const treeUrl = `https://api.github.com/repos/${encodeURIComponent(repoOwner)}/${encodeURIComponent(repoName)}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
        const res = await fetch(treeUrl, {
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${githubToken}`
          }
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(formatGithubError(res.status, err.message, lang));
        }
        const treeData = await res.json();
        const blobs = Array.isArray(treeData.tree)
          ? treeData.tree.filter((n: { type: string }) => n.type === 'blob')
          : [];

        const usedImages = collectUsedImages(currentItems);
        const items: GithubRepoFileItem[] = [];
        let protectedCount = 0;
        let unusedImagesCount = 0;
        let junkCount = 0;

        for (const node of blobs) {
          const filePath = String(node.path || '');
          if (isProtectedPath(filePath, usedImages)) {
            protectedCount++;
            continue;
          }
          const meta = classifyFile(filePath, usedImages, lang);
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
          const ord = { junk: 0, 'unused-image': 1, other: 2 };
          return ord[a.category] - ord[b.category] || a.path.localeCompare(b.path);
        });

        setScanData({
          owner: repoOwner,
          repo: repoName,
          branch,
          totalFiles: blobs.length,
          protectedCount,
          usedImagesCount: usedImages.size,
          unusedImagesCount,
          junkCount,
          items
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setScanning(false);
    }
  };

  const visibleItems = useMemo(() => {
    if (!scanData) return [];
    const q = query.trim().toLowerCase();
    return scanData.items.filter((item) => {
      if (filterCat === 'recommended' && item.category === 'other') return false;
      if (filterCat === 'unused-image' && item.category !== 'unused-image') return false;
      if (filterCat === 'junk' && item.category !== 'junk') return false;
      if (q && !item.path.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [scanData, filterCat, query]);

  const selectedBytes = useMemo(() => {
    if (!scanData) return 0;
    return scanData.items
      .filter((i) => selected.has(i.path))
      .reduce((sum, i) => sum + (i.size || 0), 0);
  }, [scanData, selected]);

  const toggleItem = (filePath: string) => {
    setConfirmDelete(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(filePath)) next.delete(filePath);
      else next.add(filePath);
      return next;
    });
  };

  const selectAllRecommended = () => {
    if (!scanData) return;
    setConfirmDelete(false);
    const next = new Set<string>();
    scanData.items.forEach((item) => {
      if (item.category === 'junk' || item.category === 'unused-image') {
        next.add(item.path);
      }
    });
    setSelected(next);
  };

  const deleteSelected = async () => {
    if (!scanData || selected.size === 0) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    setConfirmDelete(false);
    setResultMsg(null);
    const toDelete = scanData.items.filter((i) => selected.has(i.path));

    try {
      if (runtimeMode === 'server') {
        const res = await fetch('/api/admin/github/delete-files', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`
          },
          body: JSON.stringify({
            files: toDelete.map((f) => ({ path: f.path, sha: f.sha }))
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Delete failed');
        const okCount = data.deleted?.length || 0;
        const failCount = data.failed?.length || 0;
        setResultMsg({
          type: failCount > 0 && okCount === 0 ? 'error' : 'success',
          text:
            lang === 'en'
              ? `Deleted ${okCount} file(s) from GitHub${failCount ? ` (${failCount} skipped/failed)` : ''}.`
              : `GitHub থেকে ${okCount}টি ফাইল সফলভাবে মুছে ফেলা হয়েছে${failCount ? ` (${failCount}টি বাদ পড়েছে)` : ''}।`
        });
        await runScan();
      } else {
        let okCount = 0;
        let failCount = 0;
        for (const f of toDelete) {
          try {
            await githubDeleteFile({
              token: githubToken,
              owner: scanData.owner,
              repo: scanData.repo,
              branch: scanData.branch,
              repoPath: f.path,
              sha: f.sha,
              message: `Remove unused file (${f.path}) via Admin Cleanup`,
              lang
            });
            okCount++;
          } catch {
            failCount++;
          }
        }
        setResultMsg({
          type: failCount > 0 && okCount === 0 ? 'error' : 'success',
          text:
            lang === 'en'
              ? `Deleted ${okCount} file(s) from GitHub${failCount ? ` (${failCount} failed)` : ''}.`
              : `GitHub থেকে ${okCount}টি ফাইল সফলভাবে মুছে ফেলা হয়েছে${failCount ? ` (${failCount}টি ব্যর্থ)` : ''}।`
        });
        await runScan();
      }
    } catch (err) {
      setResultMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Delete failed'
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-slate-950 dark:text-white flex items-center gap-2">
            <FolderSearch className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>
              {lang === 'en' ? 'GitHub Repository Cleanup' : 'GitHub অপ্রয়োজনীয় ফাইল ক্লিনআপ'}
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {lang === 'en'
              ? 'Scan your repository to find unused images, duplicate attachments, and stray files. Core website files and images referenced in apps.json are strictly protected from deletion.'
              : 'আপনার GitHub রেপো স্ক্যান করে অব্যবহৃত ছবি, ডুপ্লিকেট ফাইল এবং অপ্রয়োজনীয় ফাইল খুঁজে নিরাপদে রিমুভ করুন। ওয়েবসাইটের মূল ফাইল এবং apps.json-এ ব্যবহৃত কোনো ছবি কখনোই ডিলিট হবে না।'}
          </p>
        </div>

        <button
          type="button"
          onClick={runScan}
          disabled={scanning || deleting}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
          <span>
            {scanning
              ? lang === 'en' ? 'Scanning...' : 'স্ক্যান হচ্ছে...'
              : lang === 'en' ? 'Scan GitHub Repo' : 'রেপো স্ক্যান করুন'}
          </span>
        </button>
      </div>

      {/* Safety Notice */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-3 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2.5">
        <ShieldAlert className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>
          {lang === 'en'
            ? 'Protected automatically: index.html, admin.html, apps.json, src/*, hero_bg.jpg, Salim_Hossain.png, and all active app/website images.'
            : 'স্বয়ংক্রিয়ভাবে সুরক্ষিত: index.html, admin.html, apps.json, src/*, hero_bg.jpg, Salim_Hossain.png এবং ব্যবহৃত সকল ছবি।'}
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {resultMsg && (
        <div
          className={`rounded-xl border p-4 text-xs sm:text-sm flex items-start gap-2.5 ${
            resultMsg.type === 'success'
              ? 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {resultMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          )}
          <span>{resultMsg.text}</span>
        </div>
      )}

      {scanData && (
        <div className="space-y-5 animate-panel-in">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-slate-200 dark:border-slate-800 py-4 text-sm">
            <div>
              <p className="text-xl font-bold font-display tabular-nums text-slate-950 dark:text-white">
                {scanData.totalFiles}
              </p>
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Total Repo Files' : 'মোট রেপো ফাইল'}</p>
            </div>
            <div>
              <p className="text-xl font-bold font-display tabular-nums text-emerald-600 dark:text-emerald-400">
                {scanData.protectedCount}
              </p>
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Protected / In Use' : 'সুরক্ষিত ও ব্যবহৃত'}</p>
            </div>
            <div>
              <p className="text-xl font-bold font-display tabular-nums text-amber-600 dark:text-amber-400">
                {scanData.unusedImagesCount}
              </p>
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Unused Images' : 'অব্যবহৃত ছবি'}</p>
            </div>
            <div>
              <p className="text-xl font-bold font-display tabular-nums text-rose-600 dark:text-rose-400">
                {scanData.junkCount}
              </p>
              <p className="text-xs text-slate-500">{lang === 'en' ? 'Junk / Duplicates' : 'অপ্রয়োজনীয় / ডুপ্লিকেট'}</p>
            </div>
          </div>

          {/* Filter & Search Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {(
                [
                  { id: 'recommended', label: lang === 'en' ? 'Unused & Junk' : 'অব্যবহৃত ও অপ্রয়োজনীয়' },
                  { id: 'unused-image', label: lang === 'en' ? 'Unused Images' : 'অব্যবহৃত ছবি' },
                  { id: 'junk', label: lang === 'en' ? 'Junk Files' : 'জাঙ্ক / ডুপ্লিকেট' },
                  { id: 'all', label: lang === 'en' ? 'All Removable' : 'সব ফাইল' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterCat(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition whitespace-nowrap cursor-pointer ${
                    filterCat === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'en' ? 'Search file path...' : 'ফাইল খুঁজুন...'}
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Selection Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={selectAllRecommended}
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {lang === 'en' ? 'Select all unused & junk' : 'সব অব্যবহৃত ও ডুপ্লিকেট সিলেক্ট করুন'}
              </button>
              {selected.size > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelected(new Set());
                    setConfirmDelete(false);
                  }}
                  className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  {lang === 'en' ? 'Clear selection' : 'সিলেকশন বাতিল'}
                </button>
              )}
              <span className="text-slate-500 font-mono tabular-nums">
                {selected.size} {lang === 'en' ? 'selected' : 'টি নির্বাচিত'} ({formatBytes(selectedBytes)})
              </span>
            </div>

            <button
              type="button"
              disabled={selected.size === 0 || deleting}
              onClick={deleteSelected}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-40 ${
                confirmDelete
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {deleting
                  ? lang === 'en' ? 'Deleting...' : 'ডিলিট হচ্ছে...'
                  : confirmDelete
                    ? lang === 'en' ? `Confirm Delete (${selected.size})?` : `নিশ্চিত ডিলিট (${selected.size})?`
                    : lang === 'en' ? 'Delete Selected from GitHub' : 'সিলেক্টেড ফাইল ডিলিট করুন'}
              </span>
            </button>
          </div>

          {/* File List */}
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-[460px] overflow-y-auto">
            {visibleItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {lang === 'en'
                  ? 'No unnecessary files found in this view. Your repository is clean!'
                  : 'এই তালিকায় কোনো অপ্রয়োজনীয় ফাইল পাওয়া যায়নি। আপনার রেপোজিটরি পরিচ্ছন্ন আছে!'}
              </div>
            ) : (
              visibleItems.map((item) => {
                const isChecked = selected.has(item.path);
                return (
                  <div
                    key={item.path}
                    className={`flex items-center justify-between gap-3 px-4 py-3 text-xs transition ${
                      isChecked
                        ? 'bg-rose-50/60 dark:bg-rose-950/20'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/40'
                    }`}
                  >
                    <label className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleItem(item.path)}
                        className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-rose-600 focus:ring-rose-500"
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-slate-900 dark:text-slate-100 truncate">
                          {item.path}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={
                              item.category === 'junk'
                                ? 'text-rose-600 dark:text-rose-400 font-medium'
                                : item.category === 'unused-image'
                                  ? 'text-amber-600 dark:text-amber-400 font-medium'
                                  : ''
                            }
                          >
                            {item.reason}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatBytes(item.size)}</span>
                        </p>
                      </div>
                    </label>

                    {item.isImage && (
                      <button
                        type="button"
                        onClick={() => setPreviewPath(item.path)}
                        title="Preview"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Simple Image Preview Modal */}
      {previewPath && scanData && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/90 flex items-center justify-center p-6"
          onClick={() => setPreviewPath(null)}
        >
          <div
            className="relative max-w-2xl w-full rounded-2xl bg-slate-900 border border-white/15 p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-mono text-slate-200 truncate">{previewPath}</p>
              <button
                type="button"
                onClick={() => setPreviewPath(null)}
                className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={
                previewPath.startsWith('Images/')
                  ? previewPath
                  : `https://raw.githubusercontent.com/${encodeURIComponent(scanData.owner)}/${encodeURIComponent(scanData.repo)}/${encodeURIComponent(scanData.branch)}/${previewPath.split('/').map(encodeURIComponent).join('/')}`
              }
              alt={previewPath}
              referrerPolicy="no-referrer"
              className="max-h-[70vh] mx-auto rounded-lg object-contain bg-slate-950"
            />
          </div>
        </div>
      )}
    </section>
  );
};
