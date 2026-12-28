export type Lang = 'bn' | 'en';
export type Theme = 'dark' | 'light';
export type ProjectType = 'app' | 'website';
export type AccentColor = 'teal' | 'emerald' | 'indigo' | 'amber' | 'blue' | 'rose';

export interface BilingualText {
  bn: string;
  en: string;
}

export interface BilingualList {
  bn: string[];
  en: string[];
}

export interface PortfolioItem {
  id: string;
  type?: ProjectType;
  name: string;
  accent: AccentColor;
  subtitle?: string;
  category?: string;
  iconType?: 'image' | 'fa';
  iconImage?: string;
  iconClass?: string;
  releaseOwner?: string;
  releaseRepo?: string;
  description: BilingualText;
  features: BilingualList;
  apkUrl?: string;
  liveUrl?: string;
  techStack?: string[];
  screenshots: string[];
  desktopScreenshots?: string[];
  mobileScreenshots?: string[];
}

export interface UploadFilePayload {
  filename: string;
  contentBase64: string;
}

export interface AdminStatusResponse {
  mode: 'server';
  configured: boolean;
  needsSetup: boolean;
  githubConfigured: boolean;
  owner: string;
  repo: string;
  branch: string;
}

export interface GithubRepoFileItem {
  path: string;
  size: number;
  sha: string;
  category: 'unused-image' | 'junk' | 'other';
  reason: string;
  isImage: boolean;
  rawUrl?: string;
}

export interface GithubScanResponse {
  owner: string;
  repo: string;
  branch: string;
  totalFiles: number;
  protectedCount: number;
  usedImagesCount: number;
  unusedImagesCount: number;
  junkCount: number;
  items: GithubRepoFileItem[];
}
