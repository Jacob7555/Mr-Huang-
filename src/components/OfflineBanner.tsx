import {WifiOff} from 'lucide-react';

interface OfflineBannerProps {
  isOnline: boolean;
}

export function OfflineBanner({isOnline}: OfflineBannerProps) {
  if (isOnline) return null;
  return (
    <div
      role="status"
      className="bg-[#FFF6DC] border-b border-[#F3D89A] text-[#8A5400] text-xs font-semibold px-4 py-2"
    >
      <div className="max-w-5xl mx-auto flex items-center justify-center gap-2 text-center">
        <WifiOff className="w-3.5 h-3.5 shrink-0 text-[#C27803]" />
        <span>
          当前为离线模式：课本点读、本地升降调语音、单词训练、622道题库、离线声学评测与微信打卡海报均可正常使用。
        </span>
      </div>
    </div>
  );
}
