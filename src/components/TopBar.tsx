import {Cloud, CloudOff, RefreshCw} from 'lucide-react';
import type {MainTab, SyncState} from '../types/learning';
import bearMascotImg from '../assets/images/kawaii_mascot_bear_1797742536805.jpg';

interface TopBarProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  onOpenSync: () => void;
  syncState: SyncState;
  isOnline: boolean;
}

const NAV_ITEMS: Array<{id: MainTab; label: string}> = [
  {id: 'read', label: '课本点读'},
  {id: 'speak', label: '口语评测'},
  {id: 'train', label: '单词训练'},
  {id: 'quiz', label: '专项题库'},
  {id: 'game', label: '大富翁'},
  {id: 'report', label: '学习记录'},
];

export function TopBar({
  activeTab,
  onSelectTab,
  onOpenSync,
  syncState,
  isOnline,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 h-[52px] md:h-14 bg-[#FFFDFB]/95 backdrop-blur-md border-b border-[#F2DFD3]">
      <div className="max-w-5xl mx-auto h-full px-4 flex items-center justify-between gap-6">
        {/* Zone 1: Brand wordmark with cute bear mascot (1 line) */}
        <button
          type="button"
          onClick={() => onSelectTab('read')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src={bearMascotImg}
            alt="仙涌英语小熊"
            className="w-8 h-8 rounded-2xl object-cover border-2 border-[#F7C5CF] shrink-0"
          />
          <span className="font-display font-extrabold text-[17px] tracking-tight text-[#3B2823]">
            仙涌英语小课堂
          </span>
        </button>

        {/* Zone 2: Clean single-line text nav links (desktop) */}
        <nav aria-label="主导航" className="hidden md:flex items-center h-full gap-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative h-full px-3.5 text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-[#C93E5B]' : 'text-[#7A5C52] hover:text-[#3B2823]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-3 bottom-0 h-[3px] bg-[#C93E5B] rounded-t-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={onOpenSync}
          className="inline-flex items-center gap-1.5 h-9 md:h-10 px-4 rounded-2xl bg-[#C93E5B] text-white text-sm font-bold hover:bg-[#B1304C] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
        >
          {syncState.syncing ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : !isOnline ? (
            <CloudOff className="w-4 h-4" />
          ) : (
            <Cloud className="w-4 h-4" />
          )}
          <span>云同步</span>
        </button>
      </div>
    </header>
  );
}
