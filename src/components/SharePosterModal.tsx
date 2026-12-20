import {useEffect, useMemo, useState} from 'react';
import {Check, Copy, Download, RefreshCw, Share2, X} from 'lucide-react';
import type {SavedProgress} from '../types/learning';
import {
  calcCheckinStreak,
  calcDailyMission,
  calcDayStars,
  formatChineseDateLabel,
  formatStudyDuration,
  formatWeChatCheckinText,
  getDailyQuote,
  getTodayKey,
} from '../utils/learningLogic';
import posterBackdropImg from '../assets/images/wechat_poster_backdrop_1797738064342.jpg';
import bearMascotImg from '../assets/images/kawaii_mascot_bear_1797742536805.jpg';

interface SharePosterModalProps {
  open: boolean;
  onClose: () => void;
  progress: SavedProgress;
  studySeconds: number;
  onToast: (msg: string) => void;
}

type PosterTheme = 'peach' | 'meadow' | 'forest';

const THEMES: Array<{id: PosterTheme; label: string}> = [
  {id: 'peach', label: '蜜桃甜心'},
  {id: 'meadow', label: '晨光绘本'},
  {id: 'forest', label: '青松书院'},
];

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  filled: boolean,
  fillColor: string,
  emptyColor: string,
) {
  const innerR = outerR * 0.46;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? fillColor : emptyColor;
  ctx.fill();
}

export function SharePosterModal({
  open,
  onClose,
  progress,
  studySeconds,
  onToast,
}: SharePosterModalProps) {
  const [theme, setTheme] = useState<PosterTheme>('peach');
  const [quoteOffset, setQuoteOffset] = useState(0);
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const todayKey = getTodayKey();
  const todayLog = progress.dailyLogs[todayKey] || {read: 0, speak: 0, words: 0, quiz: 0};
  const mission = useMemo(() => calcDailyMission(todayLog), [todayLog]);
  const streak = useMemo(
    () => calcCheckinStreak(progress.dailyLogs, todayKey),
    [progress.dailyLogs, todayKey],
  );
  const dayStars = calcDayStars(todayLog);
  const quote = getDailyQuote(todayKey, quoteOffset);
  const captionText = useMemo(
    () =>
      `${formatWeChatCheckinText({
        dateKey: todayKey,
        studentClass: progress.studentClass,
        studentName: progress.studentName,
        log: todayLog,
        streak,
        totalStars: progress.stars,
      })}\n今日18分钟任务：已完成 ${mission.completedCount}/4 关（专注 ${formatStudyDuration(studySeconds)}）`,
    [
      todayKey,
      progress.studentClass,
      progress.studentName,
      todayLog,
      streak,
      progress.stars,
      mission.completedCount,
      studySeconds,
    ],
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const renderPoster = async () => {
      const W = 900;
      const H = 1240;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const [bgImg, mascotImg] = await Promise.all([
        theme === 'meadow' ? loadImage(posterBackdropImg) : Promise.resolve(null),
        loadImage(bearMascotImg),
      ]);
      if (cancelled) return;

      const fontSans =
        '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

      // 1. Background per theme
      if (theme === 'peach') {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#FFE4EC');
        g.addColorStop(0.5, '#FFF5EF');
        g.addColorStop(1, '#E6FAF2');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // Soft decorative circles
        ctx.fillStyle = 'rgba(201, 62, 91, 0.08)';
        ctx.beginPath();
        ctx.arc(800, 120, 175, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(15, 139, 109, 0.08)';
        ctx.beginPath();
        ctx.arc(110, 1140, 160, 0, Math.PI * 2);
        ctx.fill();

        // Inner cream card
        drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 40);
        ctx.fillStyle = '#FFFDFB';
        ctx.fill();
        ctx.strokeStyle = '#F2D5DF';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Cute strawberry top ribbon inside card
        ctx.save();
        drawRoundedRect(ctx, 40, 40, W - 80, 344, 40);
        ctx.clip();
        const topG = ctx.createLinearGradient(40, 40, W - 40, 384);
        topG.addColorStop(0, '#D94B68');
        topG.addColorStop(1, '#C93E5B');
        ctx.fillStyle = topG;
        ctx.fillRect(40, 40, W - 80, 344);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.beginPath();
        ctx.arc(790, 110, 150, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(130, 340, 110, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (theme === 'meadow' && bgImg) {
        const sx = bgImg.width * 0.08;
        const sy = bgImg.height * 0.06;
        const sw = bgImg.width * 0.84;
        const sh = bgImg.height * 0.88;
        ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, W, H);
        const grad = ctx.createLinearGradient(0, 265, 0, 435);
        grad.addColorStop(0, 'rgba(255, 249, 245, 0)');
        grad.addColorStop(0.55, 'rgba(255, 249, 245, 0.74)');
        grad.addColorStop(1, 'rgba(255, 249, 245, 0.97)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 265, W, H - 265);
      } else {
        ctx.fillStyle = '#0D5C4C';
        ctx.fillRect(0, 0, W, H);
        drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 36);
        ctx.fillStyle = '#FCFBF7';
        ctx.fill();
        ctx.save();
        drawRoundedRect(ctx, 44, 44, W - 88, 340, 36);
        ctx.clip();
        ctx.fillStyle = '#0D6E5B';
        ctx.fillRect(44, 44, W - 88, 340);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath();
        ctx.arc(800, 120, 180, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Top school & date header
      const isDarkHeader = theme === 'forest' || theme === 'peach';
      const headerY = theme === 'meadow' ? 76 : 108;
      const padX = theme === 'meadow' ? 68 : 86;

      if (theme === 'meadow') {
        drawRoundedRect(ctx, padX, headerY - 34, 415, 52, 26);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fill();
      }

      ctx.fillStyle = isDarkHeader ? '#FFFFFF' : '#C93E5B';
      ctx.font = `700 24px ${fontSans}`;
      ctx.fillText('仙涌小学 · 四年级上册英语', padX + (theme === 'meadow' ? 22 : 0), headerY);

      ctx.fillStyle = isDarkHeader ? 'rgba(255,255,255,0.9)' : '#3B2823';
      ctx.font = `600 22px ${fontSans}`;
      const dateStr = formatChineseDateLabel(todayKey);
      if (theme === 'meadow') {
        drawRoundedRect(ctx, padX, headerY + 34, 340, 42, 21);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.fill();
        ctx.fillStyle = '#3B2823';
        ctx.fillText(dateStr, padX + 20, headerY + 62);
      } else {
        ctx.fillText(dateStr, padX, headerY + 42);
      }

      // 3. Focal Streak Hero Section
      const heroTop = theme === 'meadow' ? 456 : 204;
      const displayDays = Math.max(1, streak.streakDays || (streak.checkedInToday ? 1 : 0));
      const heroLabel = streak.streakDays > 0 ? '坚持英语打卡' : '开启英语打卡';
      const summaryLine = `今日任务 ${mission.completedCount}/4 关  ·  学习 ${formatStudyDuration(studySeconds)}  ·  累计 ${progress.stars} ★`;

      if (isDarkHeader) {
        ctx.fillStyle = '#FFE8B6';
        ctx.font = `700 24px ${fontSans}`;
        ctx.fillText(heroLabel, padX, heroTop + 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 76px ${fontSans}`;
        const dayText = `${streak.streakDays > 0 ? displayDays : 0}`;
        ctx.fillText(dayText, padX, heroTop + 106);
        const numW = ctx.measureText(dayText).width;
        ctx.font = `700 28px ${fontSans}`;
        ctx.fillText('天', padX + numW + 12, heroTop + 102);

        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = `600 20px ${fontSans}`;
        ctx.fillText(summaryLine, padX, heroTop + 150);
      } else {
        ctx.fillStyle = '#C93E5B';
        ctx.font = `700 24px ${fontSans}`;
        ctx.fillText(heroLabel, padX, heroTop);

        ctx.fillStyle = '#3B2823';
        ctx.font = `800 82px ${fontSans}`;
        const dayText = `${streak.streakDays > 0 ? displayDays : 0}`;
        ctx.fillText(dayText, padX, heroTop + 84);
        const numW = ctx.measureText(dayText).width;
        ctx.fillStyle = '#C93E5B';
        ctx.font = `700 30px ${fontSans}`;
        ctx.fillText('天', padX + numW + 14, heroTop + 78);

        ctx.fillStyle = '#7A5C52';
        ctx.font = `600 20px ${fontSans}`;
        ctx.fillText(summaryLine, padX, heroTop + 124);
      }

      // Student badge on top right of hero
      const studentWho =
        [progress.studentClass, progress.studentName].filter(Boolean).join(' · ') ||
        '四年级英语小达人';
      ctx.save();
      ctx.font = `700 22px ${fontSans}`;
      const whoW = Math.min(340, ctx.measureText(studentWho).width + 44);
      const whoX = W - padX - whoW;
      const whoY = isDarkHeader ? 248 : heroTop + 26;
      drawRoundedRect(ctx, whoX, whoY, whoW, 50, 25);
      ctx.fillStyle = isDarkHeader ? 'rgba(255,255,255,0.18)' : '#FFF0F3';
      ctx.fill();
      ctx.fillStyle = isDarkHeader ? '#FFFFFF' : '#C93E5B';
      ctx.textAlign = 'center';
      ctx.fillText(studentWho, whoX + whoW / 2, whoY + 33, whoW - 24);
      ctx.restore();

      // 4. Today's completed workload (2x2 clean kawaii cards)
      const isCompact = theme === 'meadow';
      const gridTop = isCompact ? 610 : 424;
      const cardGap = isCompact ? 20 : 24;
      const cardW = (W - padX * 2 - cardGap) / 2;
      const cardH = isCompact ? 136 : 166;
      const stats = [
        {title: '课本点读', val: todayLog.read, goal: 8, unit: '次', color: '#C93E5B'},
        {title: '口语跟读', val: todayLog.speak, goal: 3, unit: '句', color: '#0F8B6D'},
        {title: '单词闯关', val: todayLog.words, goal: 6, unit: '次', color: '#D97706'},
        {title: '专项小测', val: todayLog.quiz, goal: 10, unit: '题', color: '#3B6EA5'},
      ];

      stats.forEach((s, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const cx = padX + col * (cardW + cardGap);
        const cy = gridTop + row * (cardH + cardGap);

        drawRoundedRect(ctx, cx, cy, cardW, cardH, 24);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = theme === 'peach' ? '#F2DFD3' : '#E5E1D6';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#7A5C52';
        ctx.font = `700 22px ${fontSans}`;
        ctx.fillText(s.title, cx + 26, cy + (isCompact ? 40 : 48));

        ctx.fillStyle = s.color;
        ctx.font = `800 ${isCompact ? 42 : 48}px ${fontSans}`;
        const vStr = `${s.val}`;
        const numY = cy + (isCompact ? 92 : 112);
        ctx.fillText(vStr, cx + 26, numY);
        const vw = ctx.measureText(vStr).width;
        ctx.fillStyle = '#8C6D63';
        ctx.font = `600 20px ${fontSans}`;
        ctx.fillText(`${s.unit} / 目标 ${s.goal}`, cx + 34 + vw, numY - 2);

        const barX = cx + 26;
        const barY = cy + (isCompact ? 112 : 136);
        const barW = cardW - 52;
        drawRoundedRect(ctx, barX, barY, barW, 8, 4);
        ctx.fillStyle = '#F5E6DC';
        ctx.fill();
        const ratio = Math.min(1, s.val / s.goal);
        if (ratio > 0) {
          drawRoundedRect(ctx, barX, barY, Math.max(12, barW * ratio), 8, 4);
          ctx.fillStyle = s.color;
          ctx.fill();
        }
      });

      // 5. Today's 12-star ribbon
      const starBoxY = gridTop + cardH * 2 + cardGap + (isCompact ? 20 : 28);
      const starBoxH = isCompact ? 106 : 118;
      drawRoundedRect(ctx, padX, starBoxY, W - padX * 2, starBoxH, 24);
      ctx.fillStyle = '#FFF8E2';
      ctx.fill();
      ctx.strokeStyle = '#F4D38B';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#8A5600';
      ctx.font = `700 22px ${fontSans}`;
      ctx.fillText('今日评价获星', padX + 28, starBoxY + (isCompact ? 42 : 46));

      ctx.fillStyle = '#D97706';
      ctx.font = `800 34px ${fontSans}`;
      ctx.fillText(`${dayStars} / 12 ★`, padX + 28, starBoxY + (isCompact ? 84 : 92));

      const starStartX = padX + 250;
      const starStep = (W - padX * 2 - 278) / 11;
      for (let i = 0; i < 12; i++) {
        drawStar(
          ctx,
          starStartX + i * starStep,
          starBoxY + starBoxH / 2 + 2,
          15,
          i < dayStars,
          '#F59E0B',
          '#ECDDBB',
        );
      }

      // 6. Bottom encouraging quote + Cute Bear companion stamp
      const footerY = isCompact ? 1068 : 1004;
      ctx.strokeStyle = '#F2DFD3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX, footerY - 22);
      ctx.lineTo(W - padX, footerY - 22);
      ctx.stroke();

      ctx.fillStyle = '#3B2823';
      ctx.font = `700 26px ${fontSans}`;
      ctx.fillText(`“${quote.en}”`, padX, footerY + 26, W - padX * 2 - 155);

      ctx.fillStyle = '#7A5C52';
      ctx.font = `500 21px ${fontSans}`;
      ctx.fillText(quote.cn, padX, footerY + 64, W - padX * 2 - 155);

      ctx.fillStyle = '#C93E5B';
      ctx.font = `700 18px ${fontSans}`;
      ctx.fillText('仙涌小学四年级英语小课堂 · 每日 18 分钟坚持打卡', padX, footerY + 108);

      if (mascotImg) {
        const size = 124;
        const ox = W - padX - size;
        const oy = footerY - 4;
        ctx.save();
        ctx.beginPath();
        ctx.arc(ox + size / 2, oy + size / 2, size / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(mascotImg, ox, oy, size, size);
        ctx.restore();
        ctx.beginPath();
        ctx.arc(ox + size / 2, oy + size / 2, size / 2, 0, Math.PI * 2);
        ctx.strokeStyle = '#F2D5DF';
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      if (!cancelled) {
        setPosterUrl(canvas.toDataURL('image/png'));
      }
    };

    void renderPoster();
    return () => {
      cancelled = true;
    };
  }, [
    open,
    theme,
    quoteOffset,
    todayKey,
    todayLog,
    mission.completedCount,
    studySeconds,
    streak,
    dayStars,
    progress,
    quote,
  ]);

  if (!open) return null;

  const handleDownload = () => {
    if (!posterUrl) return;
    const a = document.createElement('a');
    a.href = posterUrl;
    a.download = `仙涌英语打卡_${todayKey}_${progress.studentName || '同学'}.png`;
    a.click();
    onToast('高清打卡图已保存，打开微信群直接发送即可');
  };

  const handleNativeShare = async () => {
    if (!posterUrl) return;
    try {
      const res = await fetch(posterUrl);
      const blob = await res.blob();
      const file = new File(
        [blob],
        `仙涌英语打卡_${todayKey}.png`,
        {type: 'image/png'},
      );
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (nav.share && nav.canShare?.({files: [file]})) {
        await nav.share({
          title: '仙涌小学英语每日打卡',
          text: captionText,
          files: [file],
        });
        return;
      }
    } catch {
      // User cancelled or browser unsupported; fall through to save hint
    }
    handleDownload();
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      setCopied(true);
      onToast('打卡文案已复制，可直接粘贴到微信群');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('请长按上方海报保存图片发送给微信群');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-poster-title"
      className="fixed inset-0 z-50 bg-[#3B2823]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="bg-[#FFFDFB] rounded-3xl border border-[#F2DFD3] max-w-2xl w-full my-auto overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#F6E6DC] flex items-center justify-between gap-2 bg-[#FFF9F6]">
          <div>
            <h2 id="share-poster-title" className="font-display text-lg font-black text-[#3B2823]">
              微信群打卡海报
            </h2>
            <p className="text-xs text-[#7A5C52] mt-0.5">
              纯本地离线生成 · 手机端可长按下方图片直接转发到微信群
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭打卡海报窗口"
            className="w-10 h-10 rounded-2xl flex items-center justify-center text-[#7A5C52] hover:bg-[#FFF0F3] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-start max-h-[82vh] overflow-y-auto">
          {/* Poster preview */}
          <div className="md:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[330px] rounded-3xl overflow-hidden border border-[#F2DFD3] bg-white shadow-sm">
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt="仙涌小学四年级英语今日打卡海报"
                  className="w-full h-auto block"
                />
              ) : (
                <div className="aspect-[900/1240] flex items-center justify-center text-sm text-[#7A5C52]">
                  正在绘制高清打卡海报...
                </div>
              )}
            </div>
            <p className="text-xs text-[#7A5C52] mt-2 text-center">
              提示：微信内或手机浏览器中，长按图片即可直接保存或发给微信群
            </p>
          </div>

          {/* Theme & share actions */}
          <div className="md:col-span-5 space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-extrabold text-[#7A5C52]">选择海报风格</p>
              <div className="grid grid-cols-3 gap-1.5">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`h-10 rounded-2xl text-xs font-extrabold border transition-colors cursor-pointer ${
                      theme === t.id
                        ? 'bg-[#C93E5B] text-white border-[#C93E5B]'
                        : 'bg-white text-[#5B4037] border-[#F2DFD3] hover:border-[#C93E5B]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setQuoteOffset((v) => v + 1)}
              className="w-full h-10 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-extrabold text-[#5B4037] inline-flex items-center justify-center gap-1.5 hover:border-[#C93E5B] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#C93E5B]" />
              <span>换一句英文鼓励语</span>
            </button>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleDownload}
                className="w-full h-11 rounded-2xl bg-[#C93E5B] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:bg-[#B1304C] active:scale-[0.99] transition cursor-pointer shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>保存高清打卡图</span>
              </button>

              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="w-full h-11 rounded-2xl bg-[#F59E0B] text-[#3B2823] text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:bg-[#E08E07] active:scale-[0.99] transition cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>一键分享到微信 / 系统</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="w-full h-10 rounded-2xl border border-[#F2DFD3] bg-white text-sm font-bold text-[#3B2823] inline-flex items-center justify-center gap-1.5 hover:border-[#C93E5B] cursor-pointer"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-[#0F8B6D]" />
                ) : (
                  <Copy className="w-4 h-4 text-[#7A5C52]" />
                )}
                <span>{copied ? '已复制群打卡文案' : '复制微信群打卡文案'}</span>
              </button>
            </div>

            <div className="rounded-2xl border border-[#F2DFD3] bg-white p-3 text-xs text-[#7A5C52] leading-relaxed whitespace-pre-line">
              {captionText}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
