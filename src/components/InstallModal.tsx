import {useState} from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Laptop,
  Monitor,
  Package,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import type {DevicePlatform} from '../hooks/usePWAInstall';

interface InstallModalProps {
  open: boolean;
  onClose: () => void;
  platform: DevicePlatform;
  canNativeInstall: boolean;
  onTriggerInstall: () => void;
  onToast?: (msg: string) => void;
}

type GuideTab = 'android' | 'windows' | 'ios' | 'macos' | 'source';

export function InstallModal({
  open,
  onClose,
  platform,
  canNativeInstall,
  onTriggerInstall,
  onToast,
}: InstallModalProps) {
  const [tab, setTab] = useState<GuideTab>(() =>
    platform === 'ios'
      ? 'ios'
      : platform === 'windows'
        ? 'windows'
        : platform === 'desktop'
          ? 'macos'
          : 'android',
  );
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  if (!open) return null;

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://localhost:3000';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      onToast?.('客户端入口链接已复制，可直接发送到手机/电脑浏览器打开');
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      onToast?.('请长按或手动复制上方网址');
    }
  };

  const triggerDownload = async (endpoint: string, filename: string, key: string, successMsg: string) => {
    if (busyKey) return;
    setBusyKey(key);
    try {
      const res = await fetch(endpoint);
      if (!res.ok) throw new Error('download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      onToast?.(successMsg);
    } catch {
      onToast?.('当前为离线状态或服务暂不可用，请联网后重新下载');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      className="fixed inset-0 z-50 bg-[#3B2823]/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-3xl border border-[#F2DFD3] max-w-xl w-full my-auto overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#F6E6DC] flex items-center justify-between bg-[#FFF9F6]">
          <div>
            <h2 id="install-modal-title" className="font-display text-lg font-black text-[#3B2823]">
              多端客户端下载与 APK / EXE 打包中心
            </h2>
            <p className="text-xs text-[#7A5C52] mt-0.5">
              支持 Android APK、Windows EXE、苹果 iOS/iPadOS 描述文件与 macOS 离线运行
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭窗口"
            className="w-10 h-10 rounded-2xl flex items-center justify-center text-[#7A5C52] hover:bg-[#FFF0F3] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Direct App Link Bar */}
          <div className="rounded-2xl border border-[#F2DFD3] bg-[#FFF8F5] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#7A5C52] inline-flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5 text-[#C93E5B]" />
                各端统一安装入口网址（国内直连）
              </span>
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-white border border-[#F2DFD3] text-xs font-extrabold text-[#C93E5B] hover:border-[#C93E5B] cursor-pointer shrink-0"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#0F8B6D]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? '已复制' : '复制网址'}</span>
              </button>
            </div>
            <p className="font-mono text-xs text-[#3B2823] bg-white rounded-xl border border-[#F2DFD3] px-3 py-2 break-all select-all">
              {appUrl}
            </p>
          </div>

          {canNativeInstall && (
            <button
              type="button"
              onClick={onTriggerInstall}
              className="w-full h-11 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:bg-[#B1304C] cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>一键安装到当前设备桌面</span>
            </button>
          )}

          {/* 5 Platform / Source Tabs */}
          <div className="grid grid-cols-5 gap-1 rounded-2xl border border-[#F2DFD3] bg-[#FFF8F5] p-1">
            {(
              [
                {id: 'android', label: 'Android', Icon: Smartphone},
                {id: 'windows', label: 'Windows', Icon: Monitor},
                {id: 'ios', label: 'iOS苹果', Icon: Tablet},
                {id: 'macos', label: 'macOS', Icon: Laptop},
                {id: 'source', label: '完整源码', Icon: Code2},
              ] as const
            ).map(({id, label, Icon}) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 py-2 px-1 rounded-xl text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === id ? 'bg-white text-[#C93E5B] shadow-xs' : 'text-[#7A5C52] hover:text-[#3B2823]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {tab === 'android' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#ECFBF5] border border-[#B2E6D4] p-3.5 space-y-2">
                <p className="text-xs font-black text-[#095C47] flex items-center gap-1.5">
                  <Package className="w-4 h-4" />
                  <span>生成真正的 Android 安装包 (.apk) — 两种现成方案</span>
                </p>
                <ol className="text-xs text-[#1B5747] space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>
                    <strong>云端零环境自动编译（推荐）</strong>：点聊天下方「GitHub」同步后，运行内置工作流 <code className="font-mono bg-white px-1 rounded">Build Android APK &amp; Windows EXE</code>，约 3 分钟直接在 Artifacts 下载真正的 <code className="font-mono font-bold">app-debug.apk</code>！
                  </li>
                  <li>
                    <strong>本地 Capacitor 一键脚本</strong>：下载下方 APK 打包套件并放入源码目录，双击 <code className="font-mono bg-white px-1 rounded">一键打包Android_APK.bat</code> 编译离线 APK。
                  </li>
                </ol>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() =>
                    void triggerDownload(
                      '/api/export/android-kit',
                      'xianchong-english-android-kit.zip',
                      'android',
                      'Android APK 打包套件 (.zip) 已开始下载',
                    )
                  }
                  className="w-full h-10 rounded-xl bg-[#0F8B6D] hover:bg-[#0B7158] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{busyKey === 'android' ? '正在打包...' : '下载 Android APK 打包套件 (.zip)'}</span>
                </button>
              </div>

              <div className="rounded-2xl border border-[#F2DFD3] bg-[#FFFDFB] p-3.5 space-y-1.5">
                <p className="text-xs font-black text-[#3B2823]">免编译 10 秒离线安装（全屏 App 体验）</p>
                <ol className="text-xs text-[#5B4037] space-y-1 list-decimal list-inside leading-relaxed">
                  <li>复制上方网址，用手机 <strong>Chrome / Edge / 自带浏览器</strong> 打开（微信内请点右上角选浏览器打开）。</li>
                  <li>点菜单 <strong>⋮ → 安装应用 / 添加到主屏幕</strong>，即可离线使用 622 道题、3D 广佛禅顺 17 站大富翁与 17 首自制 BGM。</li>
                </ol>
              </div>
            </div>
          )}

          {tab === 'windows' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#FFF4EE] border border-[#F6CCB5] p-3.5 space-y-2">
                <p className="text-xs font-black text-[#9A3C12] flex items-center gap-1.5">
                  <Monitor className="w-4 h-4" />
                  <span>Windows 桌面直启包 + Electron 离线 .exe 构建套件</span>
                </p>
                <p className="text-xs text-[#6B4433] leading-relaxed">
                  内含 <strong>Win 桌面无边框直启脚本 (.bat)</strong>（双击立享独立软件窗口）、<strong>Electron 离线 .exe 打包配置</strong> 与 <strong>GitHub 云编译工作流</strong>（同步 GitHub 后 3 分钟自动产出 NSIS 安装版与便携版 <code className="font-mono font-bold">.exe</code>）。
                </p>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() =>
                    void triggerDownload(
                      '/api/export/windows-kit',
                      'xianchong-english-windows-kit.zip',
                      'windows',
                      'Windows 桌面直启与 EXE 打包套件 (.zip) 已开始下载',
                    )
                  }
                  className="w-full h-10 rounded-xl bg-[#C93E5B] hover:bg-[#B1304C] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{busyKey === 'windows' ? '正在打包...' : '下载 Windows 直启与 EXE 打包套件 (.zip)'}</span>
                </button>
              </div>

              <div className="rounded-2xl border border-[#F2DFD3] bg-[#FFFDFB] p-3.5 space-y-1">
                <p className="text-xs font-black text-[#3B2823]">浏览器一键安装到任务栏</p>
                <p className="text-xs text-[#5B4037] leading-relaxed">
                  使用 Win10/11 自带 <strong>Microsoft Edge</strong> 打开上方网址，点击地址栏最右侧「安装应用」图标，即可固定到桌面与任务栏离线运行。
                </p>
              </div>
            </div>
          )}

          {tab === 'ios' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#FFF0F4] border border-[#F5C0CE] p-3.5 space-y-2">
                <p className="text-xs font-black text-[#9E2B44] flex items-center gap-1.5">
                  <Tablet className="w-4 h-4" />
                  <span>方案 A：苹果原生桌面描述文件（.mobileconfig 免 App Store）</span>
                </p>
                <p className="text-xs text-[#6B4433] leading-relaxed">
                  使用 iPhone / iPad 的 <strong>Safari</strong> 下载下方描述文件，前往「设置 → 已下载描述文件 → 安装」，桌面立即生成高清小熊图标的全屏离线学习机！
                </p>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() =>
                    void triggerDownload(
                      '/api/export/ios-webclip',
                      'xianchong-english-ios.mobileconfig',
                      'ios',
                      'iOS/iPadOS 桌面应用描述文件 (.mobileconfig) 已开始下载',
                    )
                  }
                  className="w-full h-10 rounded-xl bg-[#C93E5B] hover:bg-[#B1304C] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{busyKey === 'ios' ? '正在生成...' : '下载 iOS/iPadOS 描述文件 (.mobileconfig)'}</span>
                </button>
              </div>

              <div className="rounded-2xl border border-[#F2DFD3] bg-[#FFFDFB] p-3.5 space-y-1">
                <p className="text-xs font-black text-[#3B2823]">方案 B：Safari 添加到主屏幕（最快捷）</p>
                <ol className="text-xs text-[#5B4037] space-y-1 list-decimal list-inside leading-relaxed">
                  <li>在 iPhone / iPad 用 <strong>Safari</strong> 打开上方网址，点分享按钮 → <strong>添加到主屏幕</strong>。</li>
                  <li>如需上架 App Store / TestFlight，源码包已配置 Capacitor，可在 Mac 上 <code className="font-mono">npx cap add ios</code> 打开 Xcode 编译。</li>
                </ol>
              </div>
            </div>
          )}

          {tab === 'macos' && (
            <div className="space-y-3">
              <ol className="text-sm text-[#5B4037] space-y-2 list-decimal list-inside leading-relaxed">
                <li><strong>Safari 一键添加到程序坞（macOS Sonoma+）</strong>：打开上方网址 → 菜单栏「文件」→ <strong>「添加到程序坞」</strong>，立即变成原生 macOS 独立应用。</li>
                <li><strong>Chrome / Edge 安装</strong>：点击地址栏右侧安装图标，一键加入「应用程序」文件夹，断网可用。</li>
                <li><strong>打包独立 .dmg 桌面应用</strong>：下载完整源码包后，在 <code className="font-mono bg-[#FFF0F3] px-1 rounded">electron/</code> 目录执行 <code className="font-mono bg-[#FFF0F3] px-1 rounded">npm install &amp;&amp; npm run dist:mac</code> 即可生成 macOS <code className="font-mono">.dmg</code>。</li>
              </ol>
            </div>
          )}

          {tab === 'source' && (
            <div className="space-y-3.5">
              <div className="rounded-2xl border border-[#F2DFD3] bg-[#FFF8F5] p-4 space-y-2">
                <p className="text-sm font-black text-[#3B2823] flex items-center gap-2">
                  <FolderArchive className="w-4 h-4 text-[#C93E5B]" />
                  完整工程源码包（含 APK / EXE / iOS 全部打包配置）
                </p>
                <p className="text-xs text-[#7A5C52] leading-relaxed">
                  包含全部前端与后端源码、622 道题库、3D 旋转大富翁（每日学习解锁 + 8 位 Tier List 专属跳跃角色 + 成就殿堂 + 道具商店 + 禅城4镇街与顺德10镇街自北向南 17 站 + 17 首 BGM）、Capacitor Android/iOS 配置、Electron Windows EXE 工程以及 GitHub Actions 自动编译工作流。
                </p>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() =>
                    void triggerDownload(
                      '/api/export/source',
                      'xianchong-english-4a-source.zip',
                      'source',
                      '完整项目源码包 (.zip) 已开始下载',
                    )
                  }
                  className="mt-1 w-full h-11 rounded-2xl bg-[#C93E5B] hover:bg-[#B1304C] disabled:opacity-60 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>{busyKey === 'source' ? '正在打包最新源码...' : '立即下载完整项目源码 (.zip)'}</span>
                </button>
              </div>
              <p className="text-xs text-[#8C6D63] leading-relaxed">
                说明：在线云端预览环境为 Linux 沙箱（不含 Android SDK 与 Windows 编译器），因此直接提供免配置的 GitHub Actions 云编译脚本与本地一键打包套件，一键产出真实 <code className="font-mono">.apk</code> 与 <code className="font-mono">.exe</code>。
              </p>
            </div>
          )}

          <p className="text-xs text-[#8C6D63] pt-2 border-t border-[#F6E6DC] leading-relaxed">
            零境外字体依赖，国内网络直连秒开；首次缓存后，点读、升降调单词、九大单词训练、622 题库、3D 广佛禅顺 17 站大富翁与 17 首自制 BGM 均可 100% 离线运行。
          </p>
        </div>
      </div>
    </div>
  );
}
