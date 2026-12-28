import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudUpload,
  FileJson,
  FolderSearch,
  Globe,
  KeyRound,
  Languages,
  Layers,
  Lock,
  LockOpen,
  Moon,
  Pencil,
  PlugZap,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  X
} from 'lucide-react';
import {
  AccentColor,
  AdminStatusResponse,
  Lang,
  PortfolioItem,
  ProjectType,
  Theme,
  UploadFilePayload
} from './types';
import {
  decryptTokenFromVault,
  encryptTokenToVault,
  githubUpsertFile,
  isSafeUrl,
  parseOwnerRepo,
  readFileAsBase64,
  resolveRepoDefaultBranch,
  sanitizeFilename,
  utf8ToBase64
} from './utils/safe';
import { GithubCleanupPanel } from './components/GithubCleanupPanel';

const ACCENT_OPTIONS: AccentColor[] = ['indigo', 'teal', 'emerald', 'blue', 'amber', 'rose'];

export const AdminApp: React.FC = () => {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem('slm_lang') === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });

  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem('slm_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  // Auth & runtime mode
  const [mode, setMode] = useState<'checking' | 'server' | 'static'>('checking');
  const [serverNeedsSetup, setServerNeedsSetup] = useState(false);
  const [serverGithubConfigured, setServerGithubConfigured] = useState(false);
  const [serverOwner, setServerOwner] = useState('Salimbd71');
  const [serverRepo, setServerRepo] = useState('slm-technology');
  const [sessionToken, setSessionToken] = useState<string | null>(null);

  // Server login inputs
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasswordConfirm, setAdminPasswordConfirm] = useState('');
  const [authError, setAuthError] = useState('');

  // Static GitHub Pages vault gate state
  const [repoInput, setRepoInput] = useState(() => {
    try {
      return localStorage.getItem('slm_admin_repo') || 'Salimbd71/slm-technology';
    } catch {
      return 'Salimbd71/slm-technology';
    }
  });
  const [patInput, setPatInput] = useState('');
  const [vaultPinInput, setVaultPinInput] = useState('');
  const [unlockPinInput, setUnlockPinInput] = useState('');
  const [hasSavedVault, setHasSavedVault] = useState(() => {
    try {
      return Boolean(localStorage.getItem('slm_pat_vault'));
    } catch {
      return false;
    }
  });
  const [staticVerified, setStaticVerified] = useState(false);
  const [staticStatus, setStaticStatus] = useState<{ error: boolean; msg: string } | null>(null);
  const [verifyingStatic, setVerifyingStatic] = useState(false);

  // Workspace tabs
  const [activeTab, setActiveTab] = useState<'catalog' | 'cleanup'>('catalog');
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Entry / Edit Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [itemType, setItemType] = useState<ProjectType>('app');
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [category, setCategory] = useState('');
  const [accent, setAccent] = useState<AccentColor>('indigo');
  const [position, setPosition] = useState<'keep' | 'top' | 'bottom'>('top');
  const [apkUrl, setApkUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [techStackRaw, setTechStackRaw] = useState('');
  const [releaseOwner, setReleaseOwner] = useState('');
  const [releaseRepo, setReleaseRepo] = useState('');
  const [descBn, setDescBn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [featBnRaw, setFeatBnRaw] = useState('');
  const [featEnRaw, setFeatEnRaw] = useState('');
  const [iconClass, setIconClass] = useState('fa-solid fa-mobile-screen-button');
  const [existingIcon, setExistingIcon] = useState('');
  const [existingShots, setExistingShots] = useState<string[]>([]);
  const [existingDesktopShots, setExistingDesktopShots] = useState<string[]>([]);
  const [existingMobileShots, setExistingMobileShots] = useState<string[]>([]);
  const [newIconFile, setNewIconFile] = useState<File | null>(null);
  const [newShotFiles, setNewShotFiles] = useState<File[]>([]);
  const [newDesktopFiles, setNewDesktopFiles] = useState<File[]>([]);
  const [newMobileFiles, setNewMobileFiles] = useState<File[]>([]);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'info';
    msg: string;
    commitUrl?: string;
  } | null>(null);

  const isUnlocked = mode === 'server' ? Boolean(sessionToken) : staticVerified;

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('slm_lang', lang);
    } catch {}
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('slm_theme', theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) throw new Error('static');
        return (await res.json()) as AdminStatusResponse;
      })
      .then((data) => {
        if (!active) return;
        if (data.mode !== 'server') throw new Error('static');
        setMode('server');
        setServerNeedsSetup(Boolean(data.needsSetup));
        setServerGithubConfigured(Boolean(data.githubConfigured));
        setServerOwner(data.owner || 'Salimbd71');
        setServerRepo(data.repo || 'slm-technology');
      })
      .catch(() => {
        if (active) setMode('static');
      });
    return () => {
      active = false;
    };
  }, []);

  const loadCatalog = async (tokenOverride?: string) => {
    const activeSession = tokenOverride ?? sessionToken;
    try {
      if (mode === 'server' && activeSession) {
        const res = await fetch('/api/admin/apps', {
          headers: { Authorization: `Bearer ${activeSession}` }
        });
        if (res.ok) {
          const data = await res.json();
          setItems(Array.isArray(data.apps) ? data.apps : []);
          return;
        }
      }
      if (mode === 'static') {
        const res = await fetch(`./apps.json?t=${Date.now()}`);
        if (res.ok) {
          const data = await res.json();
          setItems(Array.isArray(data) ? data : []);
        }
      }
    } catch {
      setItems([]);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setSubtitle('');
    setCategory('');
    setAccent('indigo');
    setPosition('top');
    setApkUrl('');
    setLiveUrl('');
    setTechStackRaw('');
    setReleaseOwner('');
    setReleaseRepo('');
    setDescBn('');
    setDescEn('');
    setFeatBnRaw('');
    setFeatEnRaw('');
    setIconClass(itemType === 'website' ? 'fa-solid fa-globe' : 'fa-solid fa-mobile-screen-button');
    setExistingIcon('');
    setExistingShots([]);
    setExistingDesktopShots([]);
    setExistingMobileShots([]);
    setNewIconFile(null);
    setNewShotFiles([]);
    setNewDesktopFiles([]);
    setNewMobileFiles([]);
  };

  const startEdit = (item: PortfolioItem) => {
    const t: ProjectType = item.type === 'website' ? 'website' : 'app';
    setActiveTab('catalog');
    setEditingId(item.id);
    setItemType(t);
    setName(item.name || '');
    setSubtitle(item.subtitle || '');
    setCategory(item.category || '');
    setAccent(item.accent || 'indigo');
    setPosition('keep');
    setApkUrl(item.apkUrl || '');
    setLiveUrl(item.liveUrl || '');
    setTechStackRaw((item.techStack || []).join(', '));
    setReleaseOwner(item.releaseOwner || '');
    setReleaseRepo(item.releaseRepo || '');
    setDescBn(item.description?.bn || '');
    setDescEn(item.description?.en || '');
    setFeatBnRaw((item.features?.bn || []).join('\n'));
    setFeatEnRaw((item.features?.en || []).join('\n'));
    setIconClass(item.iconClass || (t === 'website' ? 'fa-solid fa-globe' : 'fa-solid fa-mobile-screen-button'));
    setExistingIcon(item.iconType === 'image' && item.iconImage ? item.iconImage : '');
    setExistingShots([...(item.screenshots || [])]);
    setExistingDesktopShots([...(item.desktopScreenshots || (t === 'website' ? item.screenshots || [] : []))]);
    setExistingMobileShots([...(item.mobileScreenshots || [])]);
    setNewIconFile(null);
    setNewShotFiles([]);
    setNewDesktopFiles([]);
    setNewMobileFiles([]);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleServerAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (serverNeedsSetup) {
      if (adminPassword.length < 6) {
        setAuthError(lang === 'en' ? 'Password must be at least 6 characters.' : 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
        return;
      }
      if (adminPassword !== adminPasswordConfirm) {
        setAuthError(lang === 'en' ? 'Passwords do not match.' : 'দুটি পাসওয়ার্ড মিলছে না।');
        return;
      }
    }

    try {
      const endpoint = serverNeedsSetup ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      setSessionToken(data.token);
      setServerNeedsSetup(false);
      setServerGithubConfigured(Boolean(data.githubConfigured));
      setAdminPassword('');
      setAdminPasswordConfirm('');
      await loadCatalog(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed');
    }
  };

  const lockWorkspace = () => {
    resetForm();
    setItems([]);
    setFeedback(null);
    if (mode === 'server') {
      setSessionToken(null);
    } else {
      setStaticVerified(false);
      setPatInput('');
      setStaticStatus({
        error: false,
        msg:
          lang === 'en'
            ? 'Admin panel locked. Unlock with your Quick PIN or token to continue.'
            : 'অ্যাডমিন প্যানেল লক করা হয়েছে। আবার দেখতে পিন বা টোকেন দিয়ে আনলক করুন।'
      });
    }
  };

  const handleStaticUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockPinInput.trim()) return;
    setVerifyingStatic(true);
    setStaticStatus(null);
    try {
      const vaultJson = localStorage.getItem('slm_pat_vault');
      if (!vaultJson) throw new Error('No saved token');
      const token = await decryptTokenFromVault(vaultJson, unlockPinInput.trim());
      const parsed = parseOwnerRepo(repoInput);
      if (!parsed) throw new Error(lang === 'en' ? 'Invalid repository name.' : 'সঠিক রেপো নাম দিন।');
      const branch = await resolveRepoDefaultBranch(token, parsed.owner, parsed.repo, lang);
      setPatInput(token);
      setUnlockPinInput('');
      setStaticVerified(true);
      await loadCatalog();
      setStaticStatus({
        error: false,
        msg:
          lang === 'en'
            ? `Unlocked! Connected to ${parsed.owner}/${parsed.repo} (${branch}).`
            : `আনলক সফল! ${parsed.owner}/${parsed.repo} (${branch})-এ কানেক্ট হয়েছে।`
      });
    } catch (err) {
      const isPinErr = err instanceof DOMException || (err instanceof Error && err.message === 'No saved token');
      setStaticStatus({
        error: true,
        msg: isPinErr
          ? lang === 'en' ? 'Incorrect PIN. Unable to unlock saved token.' : 'ভুল পিন। সেভ করা টোকেন আনলক করা যায়নি।'
          : err instanceof Error ? err.message : 'Verification failed.'
      });
    } finally {
      setVerifyingStatic(false);
    }
  };

  const handleStaticVerifyAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseOwnerRepo(repoInput);
    if (!parsed) {
      setStaticStatus({
        error: true,
        msg: lang === 'en' ? 'Enter a valid repo (e.g. Salimbd71/slm-technology).' : 'সঠিক রেপো নাম লিখুন (যেমন: Salimbd71/slm-technology)।'
      });
      return;
    }
    try {
      localStorage.setItem('slm_admin_repo', repoInput.trim());
    } catch {}
    if (!patInput.trim()) {
      setStaticStatus({
        error: true,
        msg: lang === 'en' ? 'Enter your GitHub Personal Access Token.' : 'আপনার GitHub Personal Access Token দিন।'
      });
      return;
    }
    if (vaultPinInput.trim().length > 0 && vaultPinInput.trim().length < 4) {
      setStaticStatus({
        error: true,
        msg: lang === 'en' ? 'Quick PIN must be at least 4 characters.' : 'সেভ পিন কমপক্ষে ৪ অক্ষরের হতে হবে।'
      });
      return;
    }

    setVerifyingStatic(true);
    setStaticStatus(null);
    try {
      const branch = await resolveRepoDefaultBranch(patInput.trim(), parsed.owner, parsed.repo, lang);
      let vaultSaved = false;
      if (vaultPinInput.trim().length >= 4 && window.crypto?.subtle) {
        const encrypted = await encryptTokenToVault(patInput.trim(), vaultPinInput.trim());
        localStorage.setItem('slm_pat_vault', encrypted);
        setHasSavedVault(true);
        setVaultPinInput('');
        vaultSaved = true;
      }
      setStaticVerified(true);
      await loadCatalog();
      setStaticStatus({
        error: false,
        msg: vaultSaved
          ? lang === 'en'
            ? `Verified & encrypted token saved (${parsed.owner}/${parsed.repo}, branch: ${branch}).`
            : `টোকেন যাচাই ও এনক্রিপ্টেড অবস্থায় সেভ হয়েছে (${parsed.owner}/${parsed.repo}, ব্রাঞ্চ: ${branch})।`
          : lang === 'en'
            ? `Verified & unlocked (${parsed.owner}/${parsed.repo}, branch: ${branch}). Add a 4+ char Quick PIN to save across reloads.`
            : `টোকেন যাচাই ও আনলক হয়েছে (${parsed.owner}/${parsed.repo}, ব্রাঞ্চ: ${branch})। রিলোডের পরও রাখতে ৪+ অক্ষরের পিন দিন।`
      });
    } catch (err) {
      setStaticStatus({
        error: true,
        msg: err instanceof Error ? err.message : 'Verification failed.'
      });
    } finally {
      setVerifyingStatic(false);
    }
  };

  const handleClearVault = () => {
    try {
      localStorage.removeItem('slm_pat_vault');
    } catch {}
    setHasSavedVault(false);
    lockWorkspace();
  };

  const filesToPayloads = async (list: File[]): Promise<UploadFilePayload[]> => {
    const out: UploadFilePayload[] = [];
    for (const f of list.slice(0, 12)) {
      out.push({
        filename: sanitizeFilename(f.name),
        contentBase64: await readFileAsBase64(f)
      });
    }
    return out;
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) return;
    setFeedback(null);

    const featBn = featBnRaw.split('\n').map((s) => s.trim()).filter(Boolean);
    const featEn = featEnRaw.split('\n').map((s) => s.trim()).filter(Boolean);
    const techStack = techStackRaw.split(',').map((s) => s.trim()).filter(Boolean);

    if (!name.trim() || !descBn.trim() || !descEn.trim() || !featBn.length || !featEn.length) {
      setFeedback({
        type: 'error',
        msg:
          lang === 'en'
            ? 'Please fill in Name, Bangla/English descriptions, and at least one feature in each language.'
            : 'অনুগ্রহ করে নাম, বাংলা ও ইংরেজি বিবরণ এবং অন্তত একটি করে ফিচার লিখুন।'
      });
      return;
    }

    if (itemType === 'app' && !/^https?:\/\//i.test(apkUrl.trim())) {
      setFeedback({
        type: 'error',
        msg: lang === 'en' ? 'Enter a valid http/https APK URL.' : 'সঠিক http/https APK লিংক দিন।'
      });
      return;
    }

    if (itemType === 'website' && !/^https?:\/\//i.test(liveUrl.trim())) {
      setFeedback({
        type: 'error',
        msg: lang === 'en' ? 'Enter a valid http/https Live Website URL.' : 'সঠিক http/https ওয়েবসাইট লিংক দিন।'
      });
      return;
    }

    setPublishing(true);
    setFeedback({
      type: 'info',
      msg: lang === 'en' ? 'Uploading assets and publishing...' : 'ছবি ও তথ্য আপলোড হচ্ছে, অপেক্ষা করুন...'
    });

    try {
      const iconFile = newIconFile
        ? { filename: sanitizeFilename(newIconFile.name), contentBase64: await readFileAsBase64(newIconFile) }
        : null;
      const screenshotFiles = itemType === 'app' ? await filesToPayloads(newShotFiles) : [];
      const desktopScreenshotFiles = itemType === 'website' ? await filesToPayloads(newDesktopFiles) : [];
      const mobileScreenshotFiles = itemType === 'website' ? await filesToPayloads(newMobileFiles) : [];

      const combinedShots = [
        ...(editingId ? existingShots : []),
        ...screenshotFiles.map((s) => `Images/${s.filename}`)
      ];
      const combinedDesktop = [
        ...(editingId ? existingDesktopShots : []),
        ...desktopScreenshotFiles.map((s) => `Images/${s.filename}`)
      ];
      const combinedMobile = [
        ...(editingId ? existingMobileShots : []),
        ...mobileScreenshotFiles.map((s) => `Images/${s.filename}`)
      ];

      const appPayload = {
        type: itemType,
        name: name.trim(),
        accent,
        subtitle: subtitle.trim(),
        category: category.trim(),
        iconType: iconFile ? 'image' : editingId && existingIcon ? 'image' : 'fa',
        iconImage: iconFile ? `Images/${iconFile.filename}` : editingId ? existingIcon : '',
        iconClass: iconClass.trim(),
        releaseOwner: releaseOwner.trim(),
        releaseRepo: releaseRepo.trim(),
        description: { bn: descBn.trim(), en: descEn.trim() },
        features: { bn: featBn, en: featEn },
        apkUrl: itemType === 'app' ? apkUrl.trim() : '',
        liveUrl: itemType === 'website' ? liveUrl.trim() : '',
        techStack: itemType === 'website' ? techStack : [],
        screenshots: itemType === 'website' ? combinedDesktop : combinedShots,
        desktopScreenshots: itemType === 'website' ? combinedDesktop : [],
        mobileScreenshots: itemType === 'website' ? combinedMobile : []
      };

      if (mode === 'server') {
        const endpoint = editingId ? `/api/admin/apps/${encodeURIComponent(editingId)}` : '/api/admin/apps';
        const res = await fetch(endpoint, {
          method: editingId ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionToken}`
          },
          body: JSON.stringify({
            app: appPayload,
            iconFile,
            screenshotFiles,
            desktopScreenshotFiles,
            mobileScreenshotFiles,
            insertPosition: editingId ? position : position === 'keep' ? 'top' : position,
            syncGithub: serverGithubConfigured
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Publish failed');
        setItems(data.apps || []);
        const savedName = name.trim();
        const wasEdit = Boolean(editingId);
        resetForm();
        setFeedback({
          type: 'success',
          msg: data.githubSynced
            ? lang === 'en'
              ? `${savedName} ${wasEdit ? 'updated' : 'published'} & pushed to GitHub!`
              : `${savedName} সফলভাবে ${wasEdit ? 'আপডেট' : 'পাবলিশ'} ও GitHub-এ পুশ হয়েছে!`
            : lang === 'en'
              ? `${savedName} saved locally! Set GITHUB_TOKEN in Secrets to sync to GitHub.`
              : `${savedName} লোকালি সেভ হয়েছে! GitHub-এ পুশ করতে Secrets-এ GITHUB_TOKEN সেট করুন।`,
          commitUrl: data.commitUrl
        });
      } else {
        const parsed = parseOwnerRepo(repoInput);
        if (!parsed) throw new Error('Invalid repository name.');
        let targetId = editingId;
        if (!targetId) {
          const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
          targetId = base;
          let n = 2;
          while (items.some((a) => a.id === targetId)) targetId = `${base}-${n++}`;
        }
        const nextItem: PortfolioItem = { id: targetId, ...(appPayload as Omit<PortfolioItem, 'id'>) };
        let updated: PortfolioItem[];
        if (editingId) {
          if (position === 'top') updated = [nextItem, ...items.filter((i) => i.id !== targetId)];
          else if (position === 'bottom') updated = [...items.filter((i) => i.id !== targetId), nextItem];
          else updated = items.map((i) => (i.id === targetId ? nextItem : i));
        } else {
          updated = position === 'bottom' ? [...items, nextItem] : [nextItem, ...items];
        }

        const branch = await resolveRepoDefaultBranch(patInput.trim(), parsed.owner, parsed.repo, lang);
        const allUploads = [
          ...(iconFile ? [iconFile] : []),
          ...screenshotFiles,
          ...desktopScreenshotFiles,
          ...mobileScreenshotFiles
        ];
        for (const f of allUploads) {
          await githubUpsertFile({
            token: patInput.trim(),
            owner: parsed.owner,
            repo: parsed.repo,
            branch,
            repoPath: `Images/${f.filename}`,
            base64Content: f.contentBase64,
            message: `${editingId ? 'Update' : 'Add'} ${name.trim()} asset (${f.filename})`,
            lang
          });
        }
        const commitUrl = await githubUpsertFile({
          token: patInput.trim(),
          owner: parsed.owner,
          repo: parsed.repo,
          branch,
          repoPath: 'apps.json',
          base64Content: utf8ToBase64(JSON.stringify(updated, null, 2) + '\n'),
          message: `${editingId ? 'Update' : 'Add'} ${name.trim()} in apps.json via Admin`,
          lang
        });

        setItems(updated);
        const savedName = name.trim();
        const wasEdit = Boolean(editingId);
        resetForm();
        setFeedback({
          type: 'success',
          msg:
            lang === 'en'
              ? `${savedName} ${wasEdit ? 'updated' : 'published'} directly to GitHub!`
              : `${savedName} সরাসরি GitHub-এ ${wasEdit ? 'আপডেট ও পাবলিশ' : 'পাবলিশ'} হয়েছে!`,
          commitUrl
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: err instanceof Error ? err.message : 'Operation failed'
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteItem = async (item: PortfolioItem) => {
    if (confirmDeleteId !== item.id) {
      setConfirmDeleteId(item.id);
      return;
    }
    setConfirmDeleteId(null);

    try {
      if (mode === 'server') {
        const res = await fetch(
          `/api/admin/apps/${encodeURIComponent(item.id)}?syncGithub=${serverGithubConfigured ? 'true' : 'false'}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${sessionToken}` }
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Remove failed');
        setItems(data.apps || []);
        setFeedback({
          type: 'success',
          msg: lang === 'en' ? `${item.name} removed.` : `${item.name} তালিকা থেকে সরানো হয়েছে।`,
          commitUrl: data.commitUrl
        });
      } else {
        const parsed = parseOwnerRepo(repoInput);
        if (!parsed) throw new Error('Invalid repository');
        const updated = items.filter((a) => a.id !== item.id);
        const branch = await resolveRepoDefaultBranch(patInput.trim(), parsed.owner, parsed.repo, lang);
        const commitUrl = await githubUpsertFile({
          token: patInput.trim(),
          owner: parsed.owner,
          repo: parsed.repo,
          branch,
          repoPath: 'apps.json',
          base64Content: utf8ToBase64(JSON.stringify(updated, null, 2) + '\n'),
          message: `Remove ${item.name} from apps.json via Admin`,
          lang
        });
        setItems(updated);
        setFeedback({
          type: 'success',
          msg: lang === 'en' ? `${item.name} removed from GitHub.` : `${item.name} GitHub থেকে সরানো হয়েছে।`,
          commitUrl
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', msg: err instanceof Error ? err.message : 'Remove failed' });
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(items, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'apps.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const parsedStaticRepo = parseOwnerRepo(repoInput);
  const cleanupOwner = mode === 'server' ? serverOwner : parsedStaticRepo?.owner || 'Salimbd71';
  const cleanupRepo = mode === 'server' ? serverRepo : parsedStaticRepo?.repo || 'slm-technology';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#090D16] dark:text-slate-100">
      {/* Admin Top Bar */}
      <header className="sticky top-0 z-50 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#090D16]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="index.html" className="inline-flex items-center gap-2.5 font-display font-extrabold text-base tracking-tight whitespace-nowrap shrink-0">
            <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>SLM TECHNOLOGY</span>
          </a>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="index.html"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'en' ? 'Portfolio' : 'হোমপেজ'}</span>
            </a>

            <button
              type="button"
              onClick={() => setLang((p) => (p === 'bn' ? 'en' : 'bn'))}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className={lang === 'en' ? 'text-indigo-600 dark:text-indigo-400' : 'opacity-60'}>EN</span>
              <span className="opacity-35">/</span>
              <span className={lang === 'bn' ? 'text-indigo-600 dark:text-indigo-400' : 'opacity-60'}>বাংলা</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((p) => (p === 'dark' ? 'light' : 'dark'))}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>

            {isUnlocked && (
              <button
                type="button"
                onClick={lockWorkspace}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{lang === 'en' ? 'Lock' : 'লক'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Heading */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              {lang === 'en' ? 'Portfolio Admin Console' : 'পোর্টফোলিও অ্যাডমিন প্যানেল'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'en'
                ? 'Manage Android apps, responsive websites, screenshots, and remove unused files from GitHub.'
                : 'অ্যান্ড্রয়েড অ্যাপ, রেসপন্সিভ ওয়েবসাইট, স্ক্রিনশট এবং GitHub-এর অপ্রয়োজনীয় ফাইল পরিচালনা করুন।'}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 self-start shrink-0">
            {mode === 'checking'
              ? 'Connecting...'
              : mode === 'server'
                ? serverGithubConfigured
                  ? `Server Mode · ${serverOwner}/${serverRepo}`
                  : 'Server Mode · GITHUB_TOKEN unset'
                : 'GitHub Pages Mode'}
          </span>
        </div>

        {/* Server Auth Gate */}
        {mode === 'server' && !sessionToken && (
          <section className="max-w-md mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-7 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-950 dark:text-white">
                  {serverNeedsSetup
                    ? lang === 'en' ? 'First-Run Admin Setup' : 'প্রথমবার অ্যাডমিন পাসওয়ার্ড সেট করুন'
                    : lang === 'en' ? 'Admin Sign In' : 'অ্যাডমিন লগইন'}
                </h2>
                <p className="text-xs text-slate-500">
                  {lang === 'en'
                    ? 'Content stays hidden until you sign in.'
                    : 'লগইন না করা পর্যন্ত সকল তথ্য সুরক্ষিত ও লুকানো থাকবে।'}
                </p>
              </div>
            </div>

            <form onSubmit={handleServerAuth} className="space-y-4">
              <div>
                <label htmlFor="srv-pass" className="block text-xs font-medium mb-1.5">
                  {lang === 'en' ? 'Admin Password' : 'অ্যাডমিন পাসওয়ার্ড'}
                </label>
                <input
                  id="srv-pass"
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              {serverNeedsSetup && (
                <div>
                  <label htmlFor="srv-pass-c" className="block text-xs font-medium mb-1.5">
                    {lang === 'en' ? 'Confirm Password' : 'পাসওয়ার্ড নিশ্চিত করুন'}
                  </label>
                  <input
                    id="srv-pass-c"
                    type="password"
                    required
                    value={adminPasswordConfirm}
                    onChange={(e) => setAdminPasswordConfirm(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}
              {authError && <p className="text-xs text-rose-600 dark:text-rose-400">{authError}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition cursor-pointer"
              >
                {serverNeedsSetup
                  ? lang === 'en' ? 'Set Password & Unlock' : 'সেট করে আনলক করুন'
                  : lang === 'en' ? 'Sign In' : 'লগইন করুন'}
              </button>
            </form>
          </section>
        )}

        {/* Static GitHub Token Encrypted Vault Gate */}
        {mode === 'static' && (
          <section className="rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/20 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
                  {staticVerified ? (
                    <LockOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  )}
                  <span>
                    {lang === 'en'
                      ? 'GitHub Access Verification · Encrypted Browser Vault'
                      : 'GitHub টোকেন ভেরিফিকেশন · এনক্রিপ্টেড ব্রাউজার সেভ'}
                  </span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-3xl">
                  {lang === 'en'
                    ? 'The form, published items list, and GitHub cleanup tool stay hidden until your write-capable GitHub token is verified or unlocked with your Quick PIN.'
                    : 'রাইট পারমিশনসহ বৈধ GitHub টোকেন যাচাই বা পিন দিয়ে আনলক না করা পর্যন্ত ফর্ম, পাবলিশড তালিকা ও ক্লিনআপ টুল লুকানো থাকবে।'}
                </p>
              </div>
            </div>

            {hasSavedVault && !staticVerified && (
              <form
                onSubmit={handleStaticUnlock}
                className="rounded-xl border border-indigo-400/50 bg-white dark:bg-slate-900/80 p-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Quick PIN Unlock:' : 'সেভ করা পিন দিয়ে আনলক:'}</span>
                </span>
                <input
                  type="password"
                  value={unlockPinInput}
                  onChange={(e) => setUnlockPinInput(e.target.value)}
                  placeholder={lang === 'en' ? 'Enter Quick PIN' : 'আপনার পিন দিন'}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={verifyingStatic}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    {lang === 'en' ? 'Unlock' : 'আনলক'}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearVault}
                    className="px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs cursor-pointer"
                  >
                    {lang === 'en' ? 'Clear' : 'মুছুন'}
                  </button>
                </div>
              </form>
            )}

            <form onSubmit={handleStaticVerifyAndSave} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <label htmlFor="st-repo" className="block text-xs font-medium mb-1">
                  {lang === 'en' ? 'Target Repo' : 'টার্গেট রেপো'}
                </label>
                <input
                  id="st-repo"
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="st-pat" className="block text-xs font-medium mb-1">
                  GitHub Personal Access Token
                </label>
                <input
                  id="st-pat"
                  type="password"
                  value={patInput}
                  onChange={(e) => setPatInput(e.target.value)}
                  placeholder="github_pat_... / ghp_..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="st-pin" className="block text-xs font-medium mb-1">
                  {lang === 'en' ? 'Quick PIN (4+)' : 'সেভ পিন (৪+)'}
                </label>
                <input
                  id="st-pin"
                  type="password"
                  value={vaultPinInput}
                  onChange={(e) => setVaultPinInput(e.target.value)}
                  placeholder="1234"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={verifyingStatic}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <PlugZap className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Verify & Unlock' : 'যাচাই ও আনলক'}</span>
                </button>
              </div>
            </form>

            {staticStatus && (
              <p className={`text-xs font-medium ${staticStatus.error ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {staticStatus.msg}
              </p>
            )}
          </section>
        )}

        {/* Unlocked Protected Admin Workspace */}
        {isUnlocked && (
          <div className="space-y-6 animate-panel-in">
            {/* Workspace Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80">
                <button
                  type="button"
                  onClick={() => setActiveTab('catalog')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    activeTab === 'catalog'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>{lang === 'en' ? 'Apps & Websites' : 'অ্যাপ ও ওয়েবসাইট'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('cleanup')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    activeTab === 'cleanup'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <FolderSearch className="w-4 h-4" />
                  <span>{lang === 'en' ? 'GitHub Cleanup' : 'GitHub ক্লিনআপ'}</span>
                </button>
              </div>

              {activeTab === 'catalog' && (
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <FileJson className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>{lang === 'en' ? 'Download apps.json' : 'apps.json ডাউনলোড'}</span>
                </button>
              )}
            </div>

            {mode === 'server' && !serverGithubConfigured && (
              <div className="rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  {lang === 'en'
                    ? 'GITHUB_TOKEN is not set in Server Secrets yet. Changes save locally to apps.json and Images/.'
                    : 'সার্ভারে GITHUB_TOKEN এখনো সেট করা হয়নি। এখন সাবমিট করলে লোকাল apps.json ও Images ফোল্ডারে সেভ হবে।'}
                </span>
              </div>
            )}

            {activeTab === 'cleanup' ? (
              <GithubCleanupPanel
                lang={lang}
                runtimeMode={mode === 'server' ? 'server' : 'static'}
                sessionToken={sessionToken}
                githubToken={patInput.trim()}
                repoOwner={cleanupOwner}
                repoName={cleanupRepo}
                serverGithubConfigured={serverGithubConfigured}
                currentItems={items}
              />
            ) : (
              <>
                {/* Entry / Edit Form */}
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 space-y-6">
                  {editingId && (
                    <div className="rounded-xl border border-indigo-400/50 bg-indigo-50 dark:bg-indigo-950/30 px-4 py-3 flex items-center justify-between gap-3">
                      <span className="text-xs sm:text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                        {lang === 'en' ? `Editing: ${name}` : `এডিট করা হচ্ছে: ${name}`}
                      </span>
                      <button
                        type="button"
                        onClick={resetForm}
                        className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:underline cursor-pointer"
                      >
                        {lang === 'en' ? 'Cancel Edit' : 'বাতিল করুন'}
                      </button>
                    </div>
                  )}

                  <form onSubmit={handlePublish} className="space-y-6">
                    {/* Type Switch: Android App vs Website */}
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                      <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setItemType('app');
                            if (!editingId) setIconClass('fa-solid fa-mobile-screen-button');
                          }}
                          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            itemType === 'app'
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Android App' : 'অ্যান্ড্রয়েড অ্যাপ'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setItemType('website');
                            if (!editingId) setIconClass('fa-solid fa-globe');
                          }}
                          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            itemType === 'website'
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Website' : 'ওয়েবসাইট'}</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={accent}
                          onChange={(e) => setAccent(e.target.value as AccentColor)}
                          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                        >
                          {ACCENT_OPTIONS.map((c) => (
                            <option key={c} value={c}>
                              {c[0].toUpperCase() + c.slice(1)}
                            </option>
                          ))}
                        </select>
                        <select
                          value={position}
                          onChange={(e) => setPosition(e.target.value as 'keep' | 'top' | 'bottom')}
                          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
                        >
                          {editingId && (
                            <option value="keep">{lang === 'en' ? 'Keep Position' : 'বর্তমান অবস্থান'}</option>
                          )}
                          <option value="top">{lang === 'en' ? 'Top (First)' : 'সবার উপরে'}</option>
                          <option value="bottom">{lang === 'en' ? 'Bottom' : 'নিচে'}</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          {lang === 'en' ? 'Project Name *' : 'প্রজেক্টের নাম *'}
                        </label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={itemType === 'website' ? 'e.g. SLM Business Portal' : 'e.g. InEx Tracker'}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          {lang === 'en' ? 'Subtitle / Tagline' : 'সাবটাইটেল'}
                        </label>
                        <input
                          type="text"
                          value={subtitle}
                          onChange={(e) => setSubtitle(e.target.value)}
                          placeholder={lang === 'en' ? 'Short one-line tagline' : 'এক লাইনের সংক্ষিপ্ত পরিচয়'}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      {itemType === 'app' ? (
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">
                            {lang === 'en' ? 'APK Download URL *' : 'APK ডাউনলোড লিংক *'}
                          </label>
                          <input
                            type="url"
                            required
                            value={apkUrl}
                            onChange={(e) => setApkUrl(e.target.value)}
                            placeholder="https://github.com/Salimbd71/.../app.apk"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-semibold mb-1.5">
                            {lang === 'en' ? 'Live Website URL *' : 'লাইভ ওয়েবসাইট লিংক *'}
                          </label>
                          <input
                            type="url"
                            required
                            value={liveUrl}
                            onChange={(e) => setLiveUrl(e.target.value)}
                            placeholder="https://example.com"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          {itemType === 'website'
                            ? lang === 'en' ? 'Tech Stack (comma separated)' : 'টেকনোলজি (কমা দিয়ে)'
                            : lang === 'en' ? 'Category (Optional)' : 'ক্যাটাগরি (ঐচ্ছিক)'}
                        </label>
                        {itemType === 'website' ? (
                          <input
                            type="text"
                            value={techStackRaw}
                            onChange={(e) => setTechStackRaw(e.target.value)}
                            placeholder="React, TypeScript, Tailwind CSS"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        ) : (
                          <input
                            type="text"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            placeholder="Finance, Health, Utility"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        )}
                      </div>
                    </div>

                    {itemType === 'app' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div>
                          <label className="block text-xs font-medium text-slate-500 mb-1">
                            GitHub Release Owner (Optional)
                          </label>
                          <input
                            type="text"
                            value={releaseOwner}
                            onChange={(e) => setReleaseOwner(e.target.value)}
                            placeholder="Salimbd71"
                            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-500 mb-1">
                            GitHub Release Repo (Optional)
                          </label>
                          <input
                            type="text"
                            value={releaseRepo}
                            onChange={(e) => setReleaseRepo(e.target.value)}
                            placeholder="InExTracker"
                            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          {lang === 'en' ? 'Description (Bangla) *' : 'বিবরণ (বাংলা) *'}
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={descBn}
                          onChange={(e) => setDescBn(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          {lang === 'en' ? 'Description (English) *' : 'বিবরণ (ইংরেজি) *'}
                        </label>
                        <textarea
                          rows={3}
                          required
                          value={descEn}
                          onChange={(e) => setDescEn(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          {lang === 'en' ? 'Features (Bangla - 1 per line) *' : 'ফিচারসমূহ (বাংলা - প্রতি লাইনে ১টি) *'}
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={featBnRaw}
                          onChange={(e) => setFeatBnRaw(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1.5">
                          {lang === 'en' ? 'Features (English - 1 per line) *' : 'ফিচারসমূহ (ইংরেজি - প্রতি লাইনে ১টি) *'}
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={featEnRaw}
                          onChange={(e) => setFeatEnRaw(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                        />
                      </div>
                    </div>

                    {/* Asset Uploads */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800">
                      <div className="space-y-3">
                        <label className="block text-xs font-semibold">
                          {lang === 'en' ? 'Icon / Logo Image (PNG/JPG)' : 'আইকন / লোগো ছবি (PNG/JPG)'}
                        </label>
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp"
                          onChange={(e) => setNewIconFile(e.target.files?.[0] || null)}
                          className="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:text-white file:text-xs file:font-semibold cursor-pointer"
                        />
                        {existingIcon && !newIconFile && isSafeUrl(existingIcon) && (
                          <div className="flex items-center gap-3">
                            <img src={existingIcon} alt="Current icon" className="w-10 h-10 rounded-lg border object-cover" />
                            <span className="text-xs font-mono text-slate-500 truncate">{existingIcon}</span>
                            <button
                              type="button"
                              onClick={() => setExistingIcon('')}
                              className="text-xs text-rose-600 hover:underline cursor-pointer"
                            >
                              {lang === 'en' ? 'Remove' : 'সরান'}
                            </button>
                          </div>
                        )}
                      </div>

                      {itemType === 'app' ? (
                        <div className="space-y-3">
                          <label className="block text-xs font-semibold">
                            {lang === 'en' ? 'App Screenshots (Portrait)' : 'অ্যাপ স্ক্রিনশট (মোবাইল)'}
                          </label>
                          <input
                            type="file"
                            multiple
                            accept=".png,.jpg,.jpeg,.webp"
                            onChange={(e) => setNewShotFiles(Array.from(e.target.files || []))}
                            className="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-teal-600 file:text-white file:text-xs file:font-semibold cursor-pointer"
                          />
                          {existingShots.length > 0 && (
                            <div className="flex gap-2 overflow-x-auto pb-1">
                              {existingShots.map((s, idx) => (
                                <div key={`${s}-${idx}`} className="relative shrink-0">
                                  <img src={s} alt="" className="w-12 h-20 object-cover rounded-md border" />
                                  <button
                                    type="button"
                                    onClick={() => setExistingShots((p) => p.filter((_, i) => i !== idx))}
                                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <label className="block text-xs font-semibold">
                              {lang === 'en' ? 'Desktop Screenshots (16:10 / 16:9)' : 'ডেক্সটপ স্ক্রিনশট (16:10)'}
                            </label>
                            <input
                              type="file"
                              multiple
                              accept=".png,.jpg,.jpeg,.webp"
                              onChange={(e) => setNewDesktopFiles(Array.from(e.target.files || []))}
                              className="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:text-white file:text-xs file:font-semibold cursor-pointer"
                            />
                            {existingDesktopShots.length > 0 && (
                              <div className="flex gap-2 overflow-x-auto pb-1">
                                {existingDesktopShots.map((s, idx) => (
                                  <div key={`${s}-${idx}`} className="relative shrink-0">
                                    <img src={s} alt="" className="w-20 h-12 object-cover rounded-md border" />
                                    <button
                                      type="button"
                                      onClick={() => setExistingDesktopShots((p) => p.filter((_, i) => i !== idx))}
                                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="space-y-2">
                            <label className="block text-xs font-semibold">
                              {lang === 'en' ? 'Mobile Screenshots (Portrait)' : 'মোবাইল ভিউ স্ক্রিনশট'}
                            </label>
                            <input
                              type="file"
                              multiple
                              accept=".png,.jpg,.jpeg,.webp"
                              onChange={(e) => setNewMobileFiles(Array.from(e.target.files || []))}
                              className="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-teal-600 file:text-white file:text-xs file:font-semibold cursor-pointer"
                            />
                            {existingMobileShots.length > 0 && (
                              <div className="flex gap-2 overflow-x-auto pb-1">
                                {existingMobileShots.map((s, idx) => (
                                  <div key={`${s}-${idx}`} className="relative shrink-0">
                                    <img src={s} alt="" className="w-12 h-20 object-cover rounded-md border" />
                                    <button
                                      type="button"
                                      onClick={() => setExistingMobileShots((p) => p.filter((_, i) => i !== idx))}
                                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {feedback && (
                      <div
                        className={`rounded-xl border p-4 text-xs sm:text-sm flex flex-col gap-1.5 ${
                          feedback.type === 'success'
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                            : feedback.type === 'error'
                              ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                              : 'border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-800 dark:text-indigo-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                          <span>{feedback.msg}</span>
                        </div>
                        {feedback.commitUrl && /^https?:\/\//i.test(feedback.commitUrl) && (
                          <a
                            href={feedback.commitUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline font-semibold self-start"
                          >
                            View GitHub Commit
                          </a>
                        )}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={publishing}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
                    >
                      <CloudUpload className="w-4 h-4" />
                      <span>
                        {editingId
                          ? lang === 'en' ? 'Update & Publish' : 'আপডেট ও পাবলিশ করুন'
                          : lang === 'en' ? 'Save & Publish' : 'যুক্ত ও পাবলিশ করুন'}
                      </span>
                    </button>
                  </form>
                </section>

                {/* Recent Published Items List */}
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                      {lang === 'en' ? 'Published Apps & Websites' : 'প্রকাশিত অ্যাপ ও ওয়েবসাইট তালিকা'}
                    </h2>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">{items.length} items</span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {items.map((item, idx) => (
                      <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-950 dark:text-white truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-slate-500 font-mono truncate">
                              {item.type === 'website' ? 'Website' : 'Android App'} · {item.accent} ·{' '}
                              {item.type === 'website'
                                ? `${(item.desktopScreenshots || []).length} desk / ${(item.mobileScreenshots || []).length} mob`
                                : `${(item.screenshots || []).length} screenshots`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700/70 text-indigo-700 dark:text-indigo-300 text-xs font-medium hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{lang === 'en' ? 'Edit' : 'এডিট'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800/70 text-rose-600 dark:text-rose-400 text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>
                              {confirmDeleteId === item.id
                                ? lang === 'en' ? 'Confirm?' : 'নিশ্চিত?'
                                : lang === 'en' ? 'Remove' : 'মুছুন'}
                            </span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
