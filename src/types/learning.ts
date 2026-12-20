export interface DialogueLine {
  sp: string;
  en: string;
  cn: string;
  tone?: string;
}

export interface LearnWord {
  en: string;
  ipa?: string;
  cn: string;
  icon?: string;
  ex?: string;
}

export interface SpellWord {
  en: string;
  hl: string;
  cn: string;
}

export interface TalkSection {
  title: string;
  page: string;
  tip?: string;
  lines: DialogueLine[];
}

export interface LearnSection {
  title: string;
  page: string;
  words: LearnWord[];
  dialogue?: DialogueLine[];
}

export interface SpellSection {
  title: string;
  page: string;
  rule: string;
  words: SpellWord[];
  chant: string;
}

export interface UnitSections {
  a_talk: TalkSection;
  a_learn: LearnSection;
  a_spell: SpellSection;
  b_talk: TalkSection;
  b_learn: LearnSection;
  read: TalkSection;
  story: TalkSection;
}

export interface UnitData {
  id: string;
  code: string;
  title: string;
  cn: string;
  theme_q: string;
  pages: string;
  sections: UnitSections;
}

export interface RevisionData {
  title: string;
  pages: string;
  dialogue: DialogueLine[];
  reading: DialogueLine[];
  chant: string;
}

export interface SongData {
  u: string;
  title: string;
  lines: string[];
}

export interface VocabItem {
  u: string;
  en: string;
  cn: string;
  icon?: string;
  spell: string;
  forms: string;
  syl: string[];
  cloze: string;
}

export interface FormDrill {
  cat: string;
  prompt: string;
  ans: string;
  opts: string[];
  exp: string;
}

export interface GrammarTopic {
  t: string;
  b: string;
}

export interface QuizQuestion {
  id: string;
  u: string;
  type: string;
  q: string;
  audio?: string;
  img?: string;
  imgs?: string[];
  opts?: string[];
  ans?: number;
  input?: boolean;
  ansText?: string;
  passage?: string;
  title?: string;
  exp: string;
}

export interface CurriculumDB {
  units: UnitData[];
  revision: RevisionData;
  appendixSongs: SongData[];
  appendixUseful: [string, string, string][];
  vocab: VocabItem[];
  formDrills: FormDrill[];
  appendixGrammar: GrammarTopic[];
  appendixQA: [string, string][];
  verbTable: [string, string, string, string][];
  listeningBank: QuizQuestion[];
  writtenBank: QuizQuestion[];
  readingBank: QuizQuestion[];
}

export type IconMap = Record<string, string>;

export type QuizTrack = 'listening' | 'written' | 'reading' | 'wrong';

export type MainTab = 'read' | 'speak' | 'train' | 'quiz' | 'game' | 'report';

export type TrainMode =
  | 'recog'
  | 'phonics'
  | 'en2cn'
  | 'cn2en'
  | 'scramble'
  | 'write'
  | 'listen'
  | 'cloze'
  | 'forms';

export type VadSensitivity = 'patient' | 'normal' | 'fast';

export interface DailyLog {
  read: number;
  speak: number;
  words: number;
  quiz: number;
}

export interface TrackScore {
  best: number;
  total: number;
  attempts: number;
  lastAt: number;
}

export interface SavedProgress {
  version: number;
  studentClass: string;
  studentName: string;
  stars: number;
  practicedWords: string[];
  practicedLines: string[];
  wrongIds: string[];
  resolvedWrongIds: string[];
  trackScores: Record<string, TrackScore>;
  dailyLogs: Record<string, DailyLog>;
  updatedAt: number;
}

export interface WordPronunciationFeedback {
  word: string;
  status: 'good' | 'fair' | 'needs_work';
  tip: string;
}

export interface PronunciationEvaluation {
  source: 'ai' | 'local';
  overallScore: number;
  accuracyScore: number;
  fluencyScore: number;
  completenessScore: number;
  intonationScore: number;
  transcript: string;
  summary: string;
  phonicsTip: string;
  words: WordPronunciationFeedback[];
}

export interface AcousticMetrics {
  durationMs: number;
  voicedMs: number;
  peakRms: number;
  avgVoicedRms: number;
  noiseFloor: number;
  segmentCount: number;
  expectedWords: number;
}

export interface SyncState {
  code: string;
  lastSyncedAt: number | null;
  pending: boolean;
  syncing: boolean;
  error: string | null;
}
