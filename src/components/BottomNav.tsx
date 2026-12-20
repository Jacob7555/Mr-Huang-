import {Award, BookOpen, CheckSquare, Dices, Layers, Mic} from 'lucide-react';
import type {MainTab} from '../types/learning';

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
}

const ITEMS: Array<{id: MainTab; label: string; Icon: typeof BookOpen}> = [
  {id: 'read', label: '点读', Icon: BookOpen},
  {id: 'speak', label: '口语', Icon: Mic},
  {id: 'train', label: '单词', Icon: Layers},
  {id: 'quiz', label: '题库', Icon: CheckSquare},
  {id: 'game', label: '大富翁', Icon: Dices},
  {id: 'report', label: '打卡', Icon: Award},
];

export function BottomNav({activeTab, onSelectTab}: BottomNavProps) {
  return (
    <nav
      aria-label="移动端主导航"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#FFFDFB]/95 backdrop-blur-md border-t border-[#F2DFD3] grid grid-cols-6"
    >
      {ITEMS.map(({id, label, Icon}) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTab(id)}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
              active ? 'text-[#C93E5B]' : 'text-[#8C6D63] hover:text-[#3B2823]'
            }`}
          >
            <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
