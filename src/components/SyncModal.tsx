import {useRef, useState} from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  RefreshCw,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import type {SavedProgress, SyncState} from '../types/learning';
import {formatRelativeSyncTime} from '../utils/learningLogic';
import {generateSyncCode, normalizeSyncCode, validateSyncCode} from '../utils/syncLogic';

interface SyncModalProps {
  open: boolean;
  onClose: () => void;
  isOnline: boolean;
  syncState: SyncState;
  progress: SavedProgress;
  onSyncNow: (code?: string) => Promise<{ok: boolean; message: string}>;
  onUnbind: () => void;
  onImportJson: (raw: string) => {ok: boolean; error?: string};
  onOpenInstall: () => void;
  onToast: (msg: string) => void;
}

export function SyncModal({
  open,
  onClose,
  isOnline,
  syncState,
  progress,
  onSyncNow,
  onUnbind,
  onImportJson,
  onOpenInstall,
  onToast,
}: SyncModalProps) {
  const [inputCode, setInputCode] = useState(syncState.code);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const activeCode = syncState.code || normalizeSyncCode(inputCode);

  const handleGenerate = async () => {
    const code = generateSyncCode();
    setInputCode(code);
    setStatusMsg(null);
    const res = await onSyncNow(code);
    setStatusMsg(res.message);
    if (res.ok) onToast(res.message);
  };

  const handleBindAndSync = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeSyncCode(inputCode);
    if (!validateSyncCode(code)) {
      setStatusMsg('请输入 4–24 位字母、数字或连字符（例如 XY-AB12-CD34）。');
      return;
    }
    setStatusMsg(null);
    const res = await onSyncNow(code);
    setStatusMsg(res.message);
    if (res.ok) onToast(res.message);
  };

  const handleCopy = async () => {
    if (!activeCode) return;
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusMsg(`请手动复制同步码：${activeCode}`);
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `仙涌英语进度备份_${progress.studentName || 'student'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('已导出本地 JSON 备份文件');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = onImportJson(text);
      if (res.ok) {
        onToast('备份已成功导入并与当前进度合并');
        setStatusMsg('备份已导入并与当前进度合并。');
      } else {
        setStatusMsg(res.error || '导入失败。');
      }
    } catch {
      setStatusMsg('读取文件失败。');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
      className="fixed inset-0 z-50 bg-[#3B2823]/45 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl border border-[#F2DFD3] max-w-md w-full overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#F6E6DC] flex items-center justify-between bg-[#FFF9F6]">
          <div>
            <h2 id="sync-modal-title" className="font-display text-lg font-black text-[#3B2823]">
              多端云同步与离线备份
            </h2>
            <p className="text-xs text-[#7A5C52] mt-0.5">
              无需注册密码，使用同一个同步码即可在多设备自动合并进度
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

        <div className="p-5 space-y-4">
          {syncState.code ? (
            <div className="rounded-2xl border border-[#F2DFD3] bg-[#FFF8F5] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#8C6D63]">当前同步码</span>
                <span className="text-xs font-bold text-[#7A5C52]">
                  {!isOnline
                    ? '离线待同步'
                    : syncState.pending
                      ? '有未上传更改'
                      : formatRelativeSyncTime(syncState.lastSyncedAt)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xl font-black tracking-wider text-[#C93E5B]">
                  {syncState.code}
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-extrabold text-[#5B4037] hover:border-[#C93E5B] cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-[#0F8B6D]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copied ? '已复制' : '复制'}</span>
                </button>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={syncState.syncing}
                  onClick={async () => {
                    const res = await onSyncNow(syncState.code);
                    setStatusMsg(res.message);
                    if (res.ok) onToast(res.message);
                  }}
                  className="flex-1 h-10 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 hover:bg-[#B1304C] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${syncState.syncing ? 'animate-spin' : ''}`} />
                  <span>{syncState.syncing ? '正在同步...' : '立即双向同步'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUnbind();
                    setInputCode('');
                    setStatusMsg('已解除当前设备同步码绑定，本地记录已保留。');
                  }}
                  className="h-10 px-3.5 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-bold text-[#7A5C52] hover:text-rose-700 hover:border-rose-300 cursor-pointer"
                >
                  解绑
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleBindAndSync(e)} className="space-y-3">
              <label className="block">
                <span className="text-xs font-extrabold text-[#5B4037]">输入已有同步码</span>
                <input
                  type="text"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                  placeholder="例如：XY-AB12-CD34"
                  maxLength={24}
                  className="mt-1.5 w-full h-10 px-3 rounded-2xl border border-[#E8C8B8] font-mono text-sm uppercase tracking-wider focus:outline-none focus:border-[#C93E5B]"
                />
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={syncState.syncing}
                  className="flex-1 h-10 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 hover:bg-[#B1304C] disabled:opacity-50 cursor-pointer"
                >
                  <Cloud className="w-4 h-4" />
                  <span>绑定并同步</span>
                </button>
                <button
                  type="button"
                  disabled={syncState.syncing}
                  onClick={() => void handleGenerate()}
                  className="h-10 px-3.5 rounded-2xl border border-[#F2DFD3] bg-white text-sm font-extrabold text-[#3B2823] hover:border-[#C93E5B] whitespace-nowrap cursor-pointer"
                >
                  生成新同步码
                </button>
              </div>
            </form>
          )}

          {(statusMsg || syncState.error) && (
            <p className="text-xs text-[#5B4037] bg-[#FFF8F5] border border-[#F2DFD3] rounded-2xl px-3 py-2">
              {statusMsg || syncState.error}
            </p>
          )}

          <div className="pt-3 border-t border-[#F6E6DC] space-y-2.5">
            <p className="text-xs font-extrabold text-[#8C6D63]">纯离线备份（墙内断网同样可用）</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="h-10 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-extrabold text-[#5B4037] inline-flex items-center justify-center gap-1.5 hover:border-[#C93E5B] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出 JSON 备份</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-10 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-extrabold text-[#5B4037] inline-flex items-center justify-center gap-1.5 hover:border-[#C93E5B] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>导入 JSON 备份</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInstall();
              }}
              className="w-full h-10 rounded-2xl bg-[#FFF8F5] border border-[#F2DFD3] text-xs font-extrabold text-[#3B2823] inline-flex items-center justify-center gap-1.5 hover:border-[#C93E5B] cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#C93E5B]" />
              <span>打开客户端下载与源码中心</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
