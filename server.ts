import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import {GoogleGenAI} from '@google/genai';
import {
  createEmptyProgress,
  mergeProgress,
  normalizeSyncCode,
  sanitizeProgress,
  validateSyncCode,
} from './src/utils/syncLogic.ts';
import {buildZipArchive, type ZipEntryInput} from './src/utils/zipBuilder.ts';
import type {SavedProgress} from './src/types/learning.ts';

function getCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1] && !process.argv[idx + 1].startsWith('-')) {
    return process.argv[idx + 1];
  }
  const prefix = `${flag}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

const IS_PROD = process.env.NODE_ENV === 'production';
const CLI_PORT = getCliArg('--port');
const CLI_HOST = getCliArg('--host');
const ENV_PORT =
  !IS_PROD && process.env.NGINX_PORT && process.env.PORT === process.env.NGINX_PORT
    ? process.env.DEFAULT_APP_PORT
    : process.env.PORT;
const PORT = Number(CLI_PORT || ENV_PORT || 3000);
const HOST = CLI_HOST || process.env.HOST || '0.0.0.0';

// Confined local persistent store for cloud sync (autonomous-safe, no external provisioning)
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'sync-store.json');
const MAX_PROFILES = 5000;

interface StoredProfile {
  progress: SavedProgress;
  updatedAt: number;
}

const syncStore = new Map<string, StoredProfile>();

function ensureStoreLoaded(): void {
  if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid sync store path');
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    if (!fs.existsSync(STORE_FILE)) return;
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, StoredProfile>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
    for (const [k, v] of Object.entries(parsed)) {
      if (!validateSyncCode(k)) continue;
      if (!v || typeof v !== 'object') continue;
      syncStore.set(normalizeSyncCode(k), {
        progress: sanitizeProgress(v.progress),
        updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : Date.now(),
      });
    }
  } catch (err) {
    console.warn('[sync] Failed to load sync store, starting empty:', (err as Error).message);
  }
}

let flushTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, {recursive: true});
      }
      const obj: Record<string, StoredProfile> = Object.create(null);
      for (const [k, v] of syncStore.entries()) {
        obj[k] = v;
      }
      const tmp = `${STORE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(obj), 'utf8');
      fs.renameSync(tmp, STORE_FILE);
    } catch (err) {
      console.error('[sync] Failed to persist sync store:', (err as Error).message);
    }
  }, 300);
}

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/aac',
  'audio/x-m4a',
]);

function normalizeAudioMime(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const base = raw.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIMES.has(base)) return null;
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (base === 'audio/x-m4a') return 'audio/mp4';
  return base;
}

const DEV_MANIFEST = {
  id: '/',
  name: '仙涌小学 · 四年级上册英语学习机',
  short_name: '仙涌英语',
  description: 'PEP新版四年级上册英语跨平台离线学习机，支持点读、AI口语评测、单词训练、题库与云同步。',
  lang: 'zh-CN',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  theme_color: '#C93E5B',
  background_color: '#FFF9F5',
  icons: [
    {src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
    {src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
    {src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
  ],
};

async function startServer(): Promise<void> {
  ensureStoreLoaded();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Basic security headers compatible with iframe previews
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      timestamp: Date.now(),
    });
  });

  // One-click complete source code ZIP export for users (includes Capacitor, Electron & GitHub Actions APK/EXE workflows)
  app.get('/api/export/source', (_req: Request, res: Response) => {
    try {
      const rootDir = path.resolve(process.cwd());
      const SKIP_DIRS = new Set([
        'node_modules',
        'dist',
        '.data',
        '.git',
        '.playwright-cli',
        '.vite',
        '.cache',
        'release',
      ]);
      const SKIP_FILES = new Set(['.env', '.env.local', 'package-lock.json']);
      const entries: ZipEntryInput[] = [];

      const walk = (dir: string, relBase: string): void => {
        const items = fs.readdirSync(dir, {withFileTypes: true});
        for (const item of items) {
          const full = path.resolve(dir, item.name);
          if (!full.startsWith(rootDir + path.sep)) continue;
          const rel = relBase ? `${relBase}/${item.name}` : item.name;
          if (item.isDirectory()) {
            if (SKIP_DIRS.has(item.name) || rel === 'public/assets/aistudio') continue;
            if (item.name.startsWith('.') && item.name !== '.github') continue;
            walk(full, rel);
          } else if (item.isFile()) {
            if (SKIP_FILES.has(item.name)) continue;
            if (item.name.startsWith('.') && item.name !== '.env.example') continue;
            const stat = fs.statSync(full);
            if (stat.size > 15 * 1024 * 1024) continue;
            entries.push({
              name: `xianchong-english-4a/${rel}`,
              data: fs.readFileSync(full),
              mtime: stat.mtime,
            });
          }
        }
      };

      walk(rootDir, '');
      const zipBuffer = buildZipArchive(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="xianchong-english-4a-source.zip"',
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err) {
      console.error('[export] Failed to build source zip:', (err as Error).message);
      res.status(500).json({error: '打包源码失败，请稍后重试。'});
    }
  });

  // Helper to resolve safe public app URL for downloadable native profiles / launchers
  const resolvePublicOrigin = (req: Request): string => {
    const rawHost = String(req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`).replace(
      /[^a-zA-Z0-9.:-]/g,
      '',
    );
    const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
    const safeProto = proto === 'http' || proto === 'https' ? proto : 'https';
    return `${safeProto}://${rawHost}`;
  };

  const escapeXml = (s: string): string =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  // Apple iOS / iPadOS Native WebClip Configuration Profile (.mobileconfig)
  app.get('/api/export/ios-webclip', (req: Request, res: Response) => {
    try {
      const origin = resolvePublicOrigin(req);
      const iconPath = path.resolve(process.cwd(), 'public', 'apple-touch-icon.png');
      let iconXml = '';
      if (fs.existsSync(iconPath)) {
        const iconB64 = fs.readFileSync(iconPath).toString('base64');
        iconXml = `        <key>Icon</key>\n        <data>${iconB64}</data>\n`;
      }

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
${iconXml}      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>仙涌英语</string>
      <key>PayloadDescription</key>
      <string>在主屏幕添加全屏「仙涌小学四年级上册英语学习机」应用图标</string>
      <key>PayloadDisplayName</key>
      <string>仙涌英语小课堂</string>
      <key>PayloadIdentifier</key>
      <string>com.xianchong.english4a.webclip</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>8C41C6A1-4E53-4E2A-B842-202504010001</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${escapeXml(origin)}/</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>安装后即可在 iPhone / iPad 桌面全屏运行仙涌小学四年级上册英语学习机（含大富翁模式、622题库、离线点读）。</string>
  <key>PayloadDisplayName</key>
  <string>仙涌英语小课堂（iOS/iPadOS 桌面应用）</string>
  <key>PayloadIdentifier</key>
  <string>com.xianchong.english4a.profile</string>
  <key>PayloadOrganization</key>
  <string>仙涌小学四年级英语</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>8C41C6A1-4E53-4E2A-B842-202504010002</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
      const buf = Buffer.from(xml, 'utf8');
      res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="xianchong-english-ios.mobileconfig"',
      );
      res.setHeader('Content-Length', String(buf.length));
      res.send(buf);
    } catch (err) {
      console.error('[export] Failed to build iOS mobileconfig:', (err as Error).message);
      res.status(500).json({error: '生成 iOS 描述文件失败，请稍后重试。'});
    }
  });

  // Windows Desktop Direct-Launcher + Electron EXE Packaging Kit (.zip)
  app.get('/api/export/windows-kit', (req: Request, res: Response) => {
    try {
      const origin = resolvePublicOrigin(req);
      const rootDir = path.resolve(process.cwd());
      const electronMain = fs.readFileSync(path.resolve(rootDir, 'electron', 'main.cjs'));
      const electronPkg = fs.readFileSync(path.resolve(rootDir, 'electron', 'package.json'));
      const workflowYml = fs.readFileSync(
        path.resolve(rootDir, '.github', 'workflows', 'build-apk-exe.yml'),
      );

      const launcherBat = [
        '@echo off',
        'chcp 65001 >nul',
        `set APP_URL=${origin}/`,
        'echo 正在以独立桌面窗口启动「仙涌小学四年级英语学习机」...',
        'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (',
        '  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app=%APP_URL%',
        '  exit /b',
        ')',
        'if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (',
        '  start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app=%APP_URL%',
        '  exit /b',
        ')',
        'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (',
        '  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app=%APP_URL%',
        '  exit /b',
        ')',
        'start "" "%APP_URL%"',
        '',
      ].join('\r\n');

      const buildExeBat = [
        '@echo off',
        'chcp 65001 >nul',
        'echo ===================================================',
        'echo   仙涌小学四年级英语学习机 - 一键打包 Windows EXE',
        'echo ===================================================',
        'echo 请先确保已解压「完整项目源码包」并把本脚本放在源码根目录运行。',
        'echo 需要电脑已安装 Node.js 20+ (https://nodejs.org/)',
        'pause',
        'call npm install',
        'if errorlevel 1 exit /b 1',
        'call npm run build',
        'if errorlevel 1 exit /b 1',
        'cd electron',
        'call npm install',
        'if errorlevel 1 exit /b 1',
        'call npm run dist:win',
        'echo 打包完成！请在 release 文件夹中查看生成的 .exe 安装包与便携版 .exe！',
        'pause',
        '',
      ].join('\r\n');

      const readmeTxt = [
        '仙涌小学 · 四年级上册英语学习机（Windows 桌面版与 EXE 打包套件）',
        '==============================================================',
        '',
        '【方式一：零安装 1 秒打开独立桌面窗口（推荐立即使用）】',
        '直接双击「启动仙涌英语学习机(Win桌面直启).bat」，将使用 Win10/11 自带 Edge 无边框独立软件窗口打开，首次加载后断网也能 100% 离线使用！',
        '',
        '【方式二：全自动云端生成真正的 .exe 安装包（无需本地装软件）】',
        '1. 在 AI Studio 点击「GitHub」将项目同步到你的 GitHub 仓库。',
        '2. 打开仓库的 Actions 页面，运行「Build Android APK & Windows EXE」。',
        '3. 约 3 分钟即可在 Artifacts 直接下载 Windows NSIS 安装版 .exe 和免安装便携版 .exe！',
        '',
        '【方式三：在本地 Windows 电脑编译离线 .exe】',
        '1. 下载「完整项目源码包 (.zip)」并解压（已内置 electron/ 目录）。',
        '2. 双击「一键打包Windows_EXE.bat」，即可在 release/ 目录生成完整离线 .exe。',
        '',
      ].join('\r\n');

      const entries: ZipEntryInput[] = [
        {name: 'xianchong-windows-kit/启动仙涌英语学习机(Win桌面直启).bat', data: Buffer.from(launcherBat, 'utf8')},
        {name: 'xianchong-windows-kit/仙涌小学四年级英语学习机.url', data: Buffer.from(`[InternetShortcut]\r\nURL=${origin}/\r\n`, 'utf8')},
        {name: 'xianchong-windows-kit/一键打包Windows_EXE.bat', data: Buffer.from(buildExeBat, 'utf8')},
        {name: 'xianchong-windows-kit/Windows桌面版与打包EXE说明.txt', data: Buffer.from(readmeTxt, 'utf8')},
        {name: 'xianchong-windows-kit/electron/main.cjs', data: electronMain},
        {name: 'xianchong-windows-kit/electron/package.json', data: electronPkg},
        {name: 'xianchong-windows-kit/.github/workflows/build-apk-exe.yml', data: workflowYml},
      ];

      const zipBuffer = buildZipArchive(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="xianchong-english-windows-kit.zip"',
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err) {
      console.error('[export] Failed to build windows kit:', (err as Error).message);
      res.status(500).json({error: '打包 Windows 套件失败，请稍后重试。'});
    }
  });

  // Android Capacitor APK Packaging Kit (.zip)
  app.get('/api/export/android-kit', (req: Request, res: Response) => {
    try {
      const origin = resolvePublicOrigin(req);
      const rootDir = path.resolve(process.cwd());
      const capConfig = fs.readFileSync(path.resolve(rootDir, 'capacitor.config.json'));
      const workflowYml = fs.readFileSync(
        path.resolve(rootDir, '.github', 'workflows', 'build-apk-exe.yml'),
      );

      const buildApkBat = [
        '@echo off',
        'chcp 65001 >nul',
        'echo ===================================================',
        'echo   仙涌小学四年级英语学习机 - 一键编译 Android APK',
        'echo ===================================================',
        'echo 需在完整源码根目录运行，且本地已安装 Node.js 20+、JDK 21 与 Android SDK。',
        'echo 如不想装 Android SDK，请直接使用 .github/workflows/build-apk-exe.yml 在 GitHub 云端免费自动生成 APK！',
        'pause',
        'call npm install --legacy-peer-deps',
        'call npm run build',
        'call npm install --no-save --legacy-peer-deps @capacitor/core@^7.0.0 @capacitor/cli@^7.0.0 @capacitor/android@^7.0.0',
        'call npx cap add android',
        'call npx cap sync android',
        'cd android',
        'call gradlew.bat assembleDebug',
        'echo APK 已生成：android\\app\\build\\outputs\\apk\\debug\\app-debug.apk',
        'pause',
        '',
      ].join('\r\n');

      const buildApkSh = [
        '#!/usr/bin/env bash',
        'set -euo pipefail',
        'npm install --legacy-peer-deps',
        'npm run build',
        'npm install --no-save --legacy-peer-deps @capacitor/core@^7.0.0 @capacitor/cli@^7.0.0 @capacitor/android@^7.0.0',
        'npx cap add android || true',
        'npx cap sync android',
        'cd android && chmod +x gradlew && ./gradlew assembleDebug',
        'echo "APK ready at: android/app/build/outputs/apk/debug/app-debug.apk"',
        '',
      ].join('\n');

      const readmeTxt = [
        '仙涌小学 · 四年级上册英语学习机（Android APK 打包与离线安装指南）',
        '==================================================================',
        '',
        `手机直接安装入口：${origin}/`,
        '',
        '【方式一：免配置云端自动生成真正的 .apk（最省心，零环境安装）】',
        '1. 点击 AI Studio 的 GitHub 按钮将本项目同步到 GitHub（仓库中已内置 .github/workflows/build-apk-exe.yml）。',
        '2. 打开 GitHub 仓库 → Actions → 运行「Build Android APK & Windows EXE」。',
        '3. 等待 2~3 分钟后，点击 Artifacts 下载 xianchong-english-4a-android-apk 即可拿到真正的 .apk 安装包直接发到微信安装！',
        '',
        '【方式二：手机直接免打包安装离线 App（10秒搞定）】',
        '在手机 Chrome / Edge / 夸克 / 系统浏览器打开上方入口网址 → 菜单 → 「安装应用 / 添加到主屏幕」，即可全屏离线运行全部课程、622 题与大富翁游戏。',
        '',
        '【方式三：本地电脑编译 .apk】',
        '下载完整源码包并解压，运行本套件内的「一键打包Android_APK.bat」(Win) 或「build-apk.sh」(Mac/Linux)。',
        '',
      ].join('\r\n');

      const entries: ZipEntryInput[] = [
        {name: 'xianchong-android-kit/capacitor.config.json', data: capConfig},
        {name: 'xianchong-android-kit/一键打包Android_APK.bat', data: Buffer.from(buildApkBat, 'utf8')},
        {name: 'xianchong-android-kit/build-apk.sh', data: Buffer.from(buildApkSh, 'utf8')},
        {name: 'xianchong-android-kit/.github/workflows/build-apk-exe.yml', data: workflowYml},
        {name: 'xianchong-android-kit/Android安装与编译APK说明.txt', data: Buffer.from(readmeTxt, 'utf8')},
      ];

      const zipBuffer = buildZipArchive(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="xianchong-english-android-kit.zip"',
      );
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err) {
      console.error('[export] Failed to build android kit:', (err as Error).message);
      res.status(500).json({error: '打包 Android 套件失败，请稍后重试。'});
    }
  });

  // Cloud sync routes (strictly bounded payload size)
  app.get('/api/sync/:code', (req: Request, res: Response) => {
    const code = normalizeSyncCode(req.params.code || '');
    if (!validateSyncCode(code)) {
      res.status(400).json({error: '同步码格式无效，需为 4–24 位字母、数字或连字符。'});
      return;
    }
    const existing = syncStore.get(code);
    if (!existing) {
      res.status(404).json({error: '未找到该同步码的云端记录。', found: false});
      return;
    }
    res.json({
      found: true,
      code,
      progress: existing.progress,
      serverUpdatedAt: existing.updatedAt,
    });
  });

  app.post(
    '/api/sync/:code',
    express.json({limit: '256kb'}),
    (req: Request, res: Response) => {
      const code = normalizeSyncCode(req.params.code || '');
      if (!validateSyncCode(code)) {
        res.status(400).json({error: '同步码格式无效，需为 4–24 位字母、数字或连字符。'});
        return;
      }
      const incoming = sanitizeProgress(req.body?.progress);
      if (incoming.updatedAt === 0) {
        incoming.updatedAt = Date.now();
      }

      if (!syncStore.has(code) && syncStore.size >= MAX_PROFILES) {
        res.status(507).json({error: '云端同步空间已满，请稍后再试。'});
        return;
      }

      const existing = syncStore.get(code);
      const merged = existing
        ? mergeProgress(incoming, existing.progress)
        : mergeProgress(incoming, createEmptyProgress());
      const now = Date.now();
      syncStore.set(code, {progress: merged, updatedAt: now});
      scheduleFlush();

      res.json({
        ok: true,
        code,
        progress: merged,
        serverUpdatedAt: now,
      });
    },
  );

  // AI-powered pronunciation evaluation route
  app.post(
    '/api/pronunciation/evaluate',
    express.json({limit: '10mb'}),
    async (req: Request, res: Response) => {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        res.status(503).json({
          code: 'AI_NOT_CONFIGURED',
          error: '服务端尚未配置 AI 发音评测密钥，请使用离线声学评测或在环境变量中配置 GEMINI_API_KEY。',
        });
        return;
      }

      const targetText =
        typeof req.body?.targetText === 'string' ? req.body.targetText.trim().slice(0, 300) : '';
      const targetCn =
        typeof req.body?.targetCn === 'string' ? req.body.targetCn.trim().slice(0, 300) : '';
      const audioBase64 =
        typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
      const mimeType = normalizeAudioMime(req.body?.mimeType);

      if (!targetText) {
        res.status(400).json({error: '缺少目标英文句子。'});
        return;
      }
      if (!mimeType) {
        res.status(400).json({error: '不支持的录音音频格式。'});
        return;
      }
      if (!audioBase64 || audioBase64.length < 100 || audioBase64.length > 9_000_000) {
        res.status(400).json({error: '录音数据为空或超出大小限制（最大约 6MB）。'});
        return;
      }

      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
        });

        const systemInstruction = [
          '你是一位温柔、专业、鼓励式的小学四年级英语口语老师（PEP人教版）。',
          '请仔细聆听学生朗读的英文录音，并与目标英文句子逐词对比，给出准确、友好的中文发音反馈。',
          '如果录音里几乎没有清晰人声、全是噪音或与目标句子完全无关，请如实给出低分并在 summary 中温和提醒重录。',
          '所有分数为 0 到 100 的整数。',
          '必须严格返回符合 JSON Schema 的纯 JSON 对象，不要包含额外文字或 Markdown 代码块。',
        ].join('\n');

        const schema = {
          type: 'object',
          properties: {
            overallScore: {type: 'integer'},
            accuracyScore: {type: 'integer'},
            fluencyScore: {type: 'integer'},
            completenessScore: {type: 'integer'},
            intonationScore: {type: 'integer'},
            transcript: {type: 'string'},
            summary: {type: 'string'},
            phonicsTip: {type: 'string'},
            words: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  word: {type: 'string'},
                  status: {type: 'string', enum: ['good', 'fair', 'needs_work']},
                  tip: {type: 'string'},
                },
                required: ['word', 'status', 'tip'],
              },
            },
          },
          required: [
            'overallScore',
            'accuracyScore',
            'fluencyScore',
            'completenessScore',
            'intonationScore',
            'transcript',
            'summary',
            'phonicsTip',
            'words',
          ],
        };

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction: systemInstruction,
          input: [
            {
              type: 'text',
              text: `目标英文句子：${targetText}${targetCn ? `\n中文参考意思：${targetCn}` : ''}\n请逐词评测学生的朗读录音，并给出简洁实用的自然拼读改进建议。`,
            },
            {
              type: 'audio',
              mime_type: mimeType,
              data: audioBase64,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
        } as unknown as Parameters<typeof ai.interactions.create>[0]);

        const rawText = (interaction as unknown as {output_text?: string}).output_text || '';
        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        const clampScore = (v: unknown) =>
          Math.max(0, Math.min(100, Math.round(typeof v === 'number' ? v : 0)));

        const wordsRaw = Array.isArray(parsed.words) ? parsed.words : [];
        const words = wordsRaw.slice(0, 60).map((item) => {
          const w = item as Record<string, unknown>;
          const status =
            w.status === 'good' || w.status === 'fair' || w.status === 'needs_work'
              ? w.status
              : 'fair';
          return {
            word: String(w.word || '').slice(0, 60),
            status,
            tip: String(w.tip || '').slice(0, 120),
          };
        });

        res.json({
          source: 'ai',
          overallScore: clampScore(parsed.overallScore),
          accuracyScore: clampScore(parsed.accuracyScore),
          fluencyScore: clampScore(parsed.fluencyScore),
          completenessScore: clampScore(parsed.completenessScore),
          intonationScore: clampScore(parsed.intonationScore),
          transcript: String(parsed.transcript || '').slice(0, 300),
          summary: String(parsed.summary || '').slice(0, 400),
          phonicsTip: String(parsed.phonicsTip || '').slice(0, 300),
          words,
        });
      } catch (err) {
        console.error('[pronunciation] AI evaluation failed:', (err as Error).message);
        res.status(502).json({
          code: 'AI_UPSTREAM_ERROR',
          error: 'AI 发音评测服务暂时不可用，你可以先切换为「离线声学评测」或稍后重试。',
        });
      }
    },
  );

  // Return JSON 404 for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({error: 'Not found'});
  });

  const httpServer = http.createServer(app);
  let viteServer: {close: () => Promise<void>} | null = null;

  if (!IS_PROD) {
    app.get('/manifest.webmanifest', (_req: Request, res: Response) => {
      res.type('application/manifest+json').json(DEV_MANIFEST);
    });
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: disableHmr ? false : {server: httpServer},
        ws: {server: httpServer},
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const onListening = () => {
    console.log(`Server ready on http://localhost:${PORT} (${IS_PROD ? 'production' : 'development'})`);
    console.log(`  Local:   http://localhost:${PORT}/`);
    console.log(`  Network: http://0.0.0.0:${PORT}/`);
  };

  if (HOST === '0.0.0.0' || HOST === '::') {
    httpServer.listen(PORT, onListening);
  } else {
    httpServer.listen(PORT, HOST, onListening);
  }

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const forceExit = setTimeout(() => process.exit(0), 500);
    forceExit.unref();
    httpServer.closeAllConnections?.();
    httpServer.close(() => {
      if (viteServer) {
        void viteServer.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
