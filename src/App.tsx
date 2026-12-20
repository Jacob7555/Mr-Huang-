import {useCallback, useEffect, useMemo, useState} from 'react';
import type {MainTab} from './types/learning';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {usePWAInstall} from './hooks/usePWAInstall';
import {useLearningStore} from './hooks/useLearningStore';
import {useDailyStudyTimer} from './hooks/useDailyStudyTimer';
import {
  calcCheckinStreak,
  calcDailyMission,
  calcDayStars,
  getTodayKey,
} from './utils/learningLogic';
import {
  setTtsAccent,
  setTtsRate,
  speakEnglish,
  stopAllSpeech,
  subscribeTtsStatus,
  type TtsPlaybackStatus,
  type VoiceAccent,
} from './utils/tts';
import {TopBar} from './components/TopBar';
import {BottomNav} from './components/BottomNav';
import {OfflineBanner} from './components/OfflineBanner';
import {StudyToolbar} from './components/StudyToolbar';
import {DailyMissionDock} from './components/DailyMissionDock';
import {ReadTab} from './components/ReadTab';
import {SpeakTab} from './components/SpeakTab';
import {TrainTab} from './components/TrainTab';
import {QuizTab} from './components/QuizTab';
import {MonopolyTab} from './components/MonopolyTab';
import {ReportTab} from './components/ReportTab';
import {ErrorBoundary} from './components/ErrorBoundary';
import {PronunciationModal} from './components/PronunciationModal';
import {SyncModal} from './components/SyncModal';
import {InstallModal} from './components/InstallModal';
import {SharePosterModal} from './components/SharePosterModal';
import {setBgmExternalDuck} from './utils/bgmEngine';

export default function App() {
  const isOnline = useOnlineStatus();
  const pwa = usePWAInstall();
  const store = useLearningStore(isOnline);
  const studySeconds = useDailyStudyTimer();

  const [activeTab, setActiveTab] = useState<MainTab>('read');
  const [showCn, setShowCn] = useState<boolean>(true);
  const [rate, setRate] = useState<number>(0.9);
  const [accent, setAccent] = useState<VoiceAccent>('us');
  const [ttsStatus, setTtsStatus] = useState<TtsPlaybackStatus>({
    playing: false,
    text: '',
    phase: 'idle',
  });
  const [evalTarget, setEvalTarget] = useState<{en: string; cn: string} | null>(null);
  const [syncOpen, setSyncOpen] = useState<boolean>(false);
  const [installOpen, setInstallOpen] = useState<boolean>(false);
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    return subscribeTtsStatus(setTtsStatus);
  }, []);

  useEffect(() => {
    setBgmExternalDuck(Boolean(evalTarget));
    return () => setBgmExternalDuck(false);
  }, [evalTarget]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const handleRateChange = (next: number) => {
    setRate(next);
    setTtsRate(next);
  };

  const handleAccentChange = (next: VoiceAccent) => {
    setAccent(next);
    setTtsAccent(next);
    showToast(next === 'us' ? '已切换为美式课堂发音' : '已切换为英式课堂发音');
  };

  const handleSpeak = useCallback(
    (text: string, opts?: {doubleIfWord?: boolean; tone?: string}) => {
      store.recordRead();
      void speakEnglish(text, opts);
    },
    [store],
  );

  const handleSelectTab = (tab: MainTab) => {
    stopAllSpeech();
    setActiveTab(tab);
    window.scrollTo({top: 0, behavior: 'instant' as ScrollBehavior});
  };

  const handleOpenInstall = () => {
    setInstallOpen(true);
  };

  const todayKey = getTodayKey();
  const todayLog = store.progress.dailyLogs[todayKey];
  const todayStars = calcDayStars(todayLog);
  const dailyMission = useMemo(() => calcDailyMission(todayLog), [todayLog]);
  const streak = useMemo(
    () => calcCheckinStreak(store.progress.dailyLogs, todayKey),
    [store.progress.dailyLogs, todayKey],
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F5] text-[#3B2823]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenSync={() => setSyncOpen(true)}
        syncState={store.syncState}
        isOnline={isOnline}
      />

      <OfflineBanner isOnline={isOnline} />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 pt-5 pb-32 md:pb-24">
        <StudyToolbar
          stars={store.progress.stars}
          todayStars={todayStars}
          streakDays={streak.streakDays}
          rate={rate}
          onRateChange={handleRateChange}
          accent={accent}
          onAccentChange={handleAccentChange}
          showCn={showCn}
          onToggleCn={() => setShowCn((v) => !v)}
          onOpenInstall={handleOpenInstall}
          onOpenShare={() => setShareOpen(true)}
          isOnline={isOnline}
          syncState={store.syncState}
          ttsStatus={ttsStatus}
        />

        <ErrorBoundary scopeName="学习模块">
          {activeTab === 'read' && (
            <ReadTab
              showCn={showCn}
              onSpeak={handleSpeak}
              onEvaluate={(en, cn) => setEvalTarget({en, cn})}
            />
          )}

          {activeTab === 'speak' && (
            <SpeakTab
              showCn={showCn}
              practicedLines={store.progress.practicedLines}
              onSpeak={handleSpeak}
              onEvaluate={(en, cn) => setEvalTarget({en, cn})}
            />
          )}

          {activeTab === 'train' && (
            <TrainTab
              practicedWords={store.progress.practicedWords}
              onSpeak={handleSpeak}
              onEvaluate={(en, cn) => setEvalTarget({en, cn})}
              onWordDone={(wordEn, stars) => store.recordWord(wordEn, stars)}
            />
          )}

          {activeTab === 'quiz' && (
            <QuizTab
              wrongIds={store.progress.wrongIds}
              onSpeak={handleSpeak}
              onSubmitResult={(track, correct, total, wrongIds, rightIds) => {
                store.recordQuizResult(track, correct, total, wrongIds, rightIds);
                showToast(`批改完成：答对 ${correct}/${total} 题`);
              }}
            />
          )}

          {activeTab === 'game' && (
            <ErrorBoundary scopeName="3D 广佛禅顺英语大富翁">
              <MonopolyTab
                dailyMission={dailyMission}
                onSelectTab={handleSelectTab}
                onSpeak={handleSpeak}
                onEvaluate={(en, cn) => setEvalTarget({en, cn})}
                onWordDone={(wordEn, stars) => store.recordWord(wordEn, stars)}
                onQuizSubmit={(track, correct, total, wrongIds, rightIds) => {
                  store.recordQuizResult(track, correct, total, wrongIds, rightIds);
                }}
                onToast={showToast}
              />
            </ErrorBoundary>
          )}

          {activeTab === 'report' && (
            <ReportTab
              progress={store.progress}
              studySeconds={studySeconds}
              onUpdateStudent={store.setStudentInfo}
              onReset={() => {
                store.resetProgress();
                showToast('本地学习记录已清空');
              }}
              onOpenSharePoster={() => setShareOpen(true)}
              onOpenInstall={handleOpenInstall}
              onSelectTab={handleSelectTab}
            />
          )}
        </ErrorBoundary>
      </main>

      {/* Fixed Persistent Daily 15-20 Minute Mission Progress Tracker across EVERY screen */}
      <DailyMissionDock
        mission={dailyMission}
        studySeconds={studySeconds}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenShare={() => setShareOpen(true)}
      />

      <BottomNav activeTab={activeTab} onSelectTab={handleSelectTab} />

      <PronunciationModal
        target={evalTarget}
        isOnline={isOnline}
        onClose={() => setEvalTarget(null)}
        onScored={(en, stars) => {
          store.recordSpeak(en, stars);
          showToast(`跟读完成，获得 +${stars} 颗学习星`);
        }}
      />

      <SyncModal
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        isOnline={isOnline}
        syncState={store.syncState}
        progress={store.progress}
        onSyncNow={store.syncNow}
        onUnbind={store.unbindSyncCode}
        onImportJson={store.importProgressJson}
        onOpenInstall={() => setInstallOpen(true)}
        onToast={showToast}
      />

      <InstallModal
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        platform={pwa.platform}
        canNativeInstall={pwa.canNativeInstall}
        onTriggerInstall={() => void pwa.promptInstall()}
        onToast={showToast}
      />

      <SharePosterModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        progress={store.progress}
        studySeconds={studySeconds}
        onToast={showToast}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#3B2823] text-white text-sm font-bold shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
