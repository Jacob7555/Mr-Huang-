import {tokenizeEnglishForLinks} from '../utils/learningLogic';

interface EnglishTextProps {
  text: string;
  onSpeak: (phrase: string) => void;
  className?: string;
}

export function EnglishText({text, onSpeak, className = ''}: EnglishTextProps) {
  const segments = tokenizeEnglishForLinks(text);
  return (
    <span className={className}>
      {segments.map((seg, idx) =>
        seg.isEnglish ? (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSpeak(seg.text);
            }}
            className="inline font-bold text-[#C93E5B] underline decoration-[#C93E5B]/35 underline-offset-2 hover:decoration-[#C93E5B] hover:bg-[#FFF0F3] rounded px-0.5 transition-colors cursor-pointer"
            title={`点击朗读：${seg.text}`}
          >
            {seg.text}
          </button>
        ) : (
          <span key={idx}>{seg.text}</span>
        ),
      )}
    </span>
  );
}
