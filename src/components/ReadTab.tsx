import {useEffect, useMemo, useRef, useState} from 'react';
import {Mic, Play, Search, Square, Volume2} from 'lucide-react';
import {DB, getIconSrc} from '../data/curriculum';
import type {DialogueLine} from '../types/learning';
import {highlightPhonicsParts} from '../utils/learningLogic';
import {speakSequence, stopAllSpeech} from '../utils/tts';
import {EnglishText} from './EnglishText';
import bunnyHeroImg from '../assets/images/kawaii_study_bunny_hero_1797742535180.jpg';

type ReadScope = 'u1' | 'u2' | 'u3' | 'u4' | 'u5' | 'u6' | 'rev' | 'songs' | 'vocab' | 'grammar';
type UnitSectionKey = 'a_talk' | 'a_learn' | 'a_spell' | 'b_talk' | 'b_learn' | 'read' | 'story';

interface ReadTabProps {
  showCn: boolean;
  onSpeak: (text: string, opts?: {doubleIfWord?: boolean; tone?: string}) => void;
  onEvaluate: (en: string, cn: string) => void;
}

const SECTION_TABS: Array<{key: UnitSectionKey; label: string}> = [
  {key: 'a_talk', label: 'A 对话'},
  {key: 'a_learn', label: 'A 词汇'},
  {key: 'a_spell', label: 'A 拼读'},
  {key: 'b_talk', label: 'B 对话'},
  {key: 'b_learn', label: 'B 词汇'},
  {key: 'read', label: '读写'},
  {key: 'story', label: '故事'},
];

const EXTRA_SCOPES: Array<{id: ReadScope; label: string}> = [
  {id: 'rev', label: 'Revision'},
  {id: 'songs', label: '歌曲'},
  {id: 'vocab', label: '词汇表'},
  {id: 'grammar', label: '句型语法'},
];

export function ReadTab({showCn, onSpeak, onEvaluate}: ReadTabProps) {
  const [scope, setScope] = useState<ReadScope>('u1');
  const [secKey, setSecKey] = useState<UnitSectionKey>('a_talk');
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const [vocabQuery, setVocabQuery] = useState('');
  const [vocabUnit, setVocabUnit] = useState<string>('all');
  const stopSeqRef = useRef<(() => void) | null>(null);

  const stopContinuous = () => {
    stopSeqRef.current?.();
    stopSeqRef.current = null;
    stopAllSpeech();
    setPlayingIdx(null);
  };

  useEffect(() => {
    return () => {
      stopSeqRef.current?.();
    };
  }, []);

  const handleSelectScope = (next: ReadScope) => {
    stopContinuous();
    setScope(next);
    if (next.startsWith('u')) {
      setSecKey('a_talk');
    }
  };

  const handleSelectSection = (next: UnitSectionKey) => {
    stopContinuous();
    setSecKey(next);
  };

  const togglePlayAll = (lines: string[]) => {
    if (playingIdx !== null) {
      stopContinuous();
      return;
    }
    if (!lines.length) return;
    stopSeqRef.current = speakSequence(
      lines,
      (idx) => setPlayingIdx(idx),
      () => {
        setPlayingIdx(null);
        stopSeqRef.current = null;
      },
    );
  };

  const currentUnit = useMemo(
    () => DB.units.find((u) => u.id === scope) || null,
    [scope],
  );

  const filteredVocab = useMemo(() => {
    const q = vocabQuery.trim().toLowerCase();
    return DB.vocab.filter((v) => {
      if (vocabUnit !== 'all' && v.u !== vocabUnit) return false;
      if (!q) return true;
      return v.en.toLowerCase().includes(q) || v.cn.toLowerCase().includes(q);
    });
  }, [vocabQuery, vocabUnit]);

  const renderDialogueList = (lines: DialogueLine[], offset = 0) => (
    <div className="divide-y divide-[#F6E6DC]">
      {lines.map((line, i) => {
        const globalIdx = offset + i;
        const isPlaying = playingIdx === globalIdx;
        return (
          <div
            key={`${line.sp}-${i}`}
            className={`py-4 px-5 flex items-start justify-between gap-3 transition-colors ${
              isPlaying ? 'bg-[#FFF0F3]/85' : 'hover:bg-[#FFF9F5]'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                stopContinuous();
                onSpeak(line.en, {doubleIfWord: false, tone: line.tone});
              }}
              className="flex-1 text-left cursor-pointer min-w-0"
            >
              <div className="flex items-baseline gap-2 mb-0.5">
                <span className="text-xs font-extrabold tracking-wide text-[#C93E5B] shrink-0">
                  {line.sp}
                </span>
                {line.tone && (
                  <span
                    className="text-xs font-mono font-bold text-[#D97706]"
                    title={line.tone === '↗' ? '升调' : '降调'}
                  >
                    {line.tone}
                  </span>
                )}
              </div>
              <p className="text-[16px] leading-relaxed font-bold text-[#3B2823]">
                {line.en}
              </p>
              {showCn && line.cn && (
                <p className="text-sm text-[#7A5C52] mt-0.5 leading-relaxed">{line.cn}</p>
              )}
            </button>

            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  stopContinuous();
                  onSpeak(line.en, {doubleIfWord: false, tone: line.tone});
                }}
                aria-label={`朗读：${line.en}`}
                className="w-10 h-10 rounded-2xl border border-[#F2DFD3] bg-white flex items-center justify-center text-[#7A5C52] hover:border-[#C93E5B] hover:text-[#C93E5B] hover:bg-[#FFF0F3] transition-colors cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopContinuous();
                  onEvaluate(line.en, line.cn);
                }}
                aria-label={`跟读评测：${line.en}`}
                className="w-10 h-10 rounded-2xl border border-[#F2DFD3] bg-white flex items-center justify-center text-[#7A5C52] hover:border-[#0F8B6D] hover:text-[#0F8B6D] hover:bg-[#ECFBF5] transition-colors cursor-pointer"
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <section aria-label="课本点读" className="space-y-4">
      {/* Unit & Appendix selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {DB.units.map((u) => {
          const active = scope === u.id;
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => handleSelectScope(u.id as ReadScope)}
              className={`h-10 px-4 rounded-2xl text-sm font-extrabold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#C93E5B] text-white border-[#C93E5B] shadow-xs'
                  : 'bg-white text-[#5B4037] border-[#F2DFD3] hover:border-[#C93E5B]/55 hover:text-[#3B2823]'
              }`}
            >
              {u.code}
            </button>
          );
        })}
        <span className="h-5 w-px bg-[#EED5C8] mx-1 shrink-0" aria-hidden="true" />
        {EXTRA_SCOPES.map((ex) => {
          const active = scope === ex.id;
          return (
            <button
              key={ex.id}
              type="button"
              onClick={() => handleSelectScope(ex.id)}
              className={`h-10 px-4 rounded-2xl text-sm font-extrabold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#C93E5B] text-white border-[#C93E5B] shadow-xs'
                  : 'bg-white text-[#5B4037] border-[#F2DFD3] hover:border-[#C93E5B]/55 hover:text-[#3B2823]'
              }`}
            >
              {ex.label}
            </button>
          );
        })}
      </div>

      {/* Unit view */}
      {currentUnit && (
        <div className="bg-white rounded-3xl border border-[#F2DFD3] overflow-hidden shadow-[0_6px_22px_rgba(201,62,91,0.06)]">
          {/* Kawaii Bunny Storybook Unit Header */}
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch border-b border-[#F6E6DC] bg-gradient-to-br from-[#FFFDFB] via-[#FFF8F5] to-[#FFF2F4]">
            <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <p className="text-xs font-extrabold text-[#C93E5B]">
                  {currentUnit.code} · {currentUnit.cn} · {currentUnit.pages}
                </p>
                <h1 className="font-display text-2xl sm:text-[26px] font-black text-[#3B2823] tracking-tight mt-1">
                  {currentUnit.title}
                </h1>
                <p className="text-sm text-[#7A5C52] mt-2 leading-relaxed">
                  核心问题：
                  <button
                    type="button"
                    onClick={() => onSpeak(currentUnit.theme_q, {doubleIfWord: false})}
                    className="text-[#C93E5B] font-extrabold hover:underline cursor-pointer"
                  >
                    {currentUnit.theme_q}
                  </button>
                </p>
              </div>

              {/* Section sub-tabs */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pr-6 mt-5 -mb-5 sm:-mb-6 border-t border-[#F4DFD4] pt-2">
                {SECTION_TABS.map((t) => {
                  const active = secKey === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => handleSelectSection(t.key)}
                      className={`relative px-3.5 py-2.5 text-sm font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active ? 'text-[#C93E5B]' : 'text-[#7A5C52] hover:text-[#3B2823]'
                      }`}
                    >
                      {t.label}
                      {active && (
                        <span className="absolute inset-x-2.5 bottom-0 h-[3px] bg-[#C93E5B] rounded-t-full" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="hidden lg:block lg:col-span-4 relative bg-[#FFF3EE]">
              <img
                src={bunnyHeroImg}
                alt="可爱小兔英语书桌绘本插画"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Talk / Read / Story */}
          {(secKey === 'a_talk' ||
            secKey === 'b_talk' ||
            secKey === 'read' ||
            secKey === 'story') && (() => {
            const sec = currentUnit.sections[secKey];
            const enLines = sec.lines.map((l) => l.en);
            return (
              <div>
                <div className="px-5 py-3.5 bg-[#FFF7F3] border-b border-[#F6E6DC] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-extrabold text-[#3B2823]">{sec.title}</span>
                    <span className="text-[#E5C9BA] mx-2">·</span>
                    <span className="font-mono text-xs text-[#8C6D63]">{sec.page}</span>
                    {sec.tip && (
                      <p className="text-xs text-[#7A5C52] mt-1">
                        <EnglishText text={sec.tip} onSpeak={(p) => onSpeak(p)} />
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePlayAll(enLines)}
                    className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-2xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs ${
                      playingIdx !== null
                        ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                        : 'bg-[#C93E5B] text-white hover:bg-[#B1304C]'
                    }`}
                  >
                    {playingIdx !== null ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>停止连读</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>全文连读</span>
                      </>
                    )}
                  </button>
                </div>
                {renderDialogueList(sec.lines)}
              </div>
            );
          })()}

          {/* Learn (words + optional mini dialogue) */}
          {(secKey === 'a_learn' || secKey === 'b_learn') && (() => {
            const sec = currentUnit.sections[secKey];
            return (
              <div>
                <div className="px-5 py-3.5 bg-[#FFF7F3] border-b border-[#F6E6DC] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-extrabold text-[#3B2823]">{sec.title}</span>
                    <span className="text-[#E5C9BA] mx-2">·</span>
                    <span className="font-mono text-xs text-[#8C6D63]">{sec.page}</span>
                    <span className="text-[#E5C9BA] mx-2">·</span>
                    <span className="text-xs font-bold text-[#0F8B6D]">
                      点读单词自动先升调 ↗、再降调 ↘ 领读两遍
                    </span>
                  </div>
                </div>
                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {sec.words.map((w, idx) => {
                    const img = getIconSrc(w.icon);
                    return (
                      <div
                        key={`${w.en}-${idx}`}
                        className="rounded-2xl border border-[#F2DFD3] p-4 flex flex-col justify-between gap-3 hover:border-[#C93E5B]/60 transition-colors bg-[#FFFDFB]"
                      >
                        <button
                          type="button"
                          onClick={() => onSpeak(w.en, {doubleIfWord: true})}
                          className="flex items-start gap-3 text-left cursor-pointer"
                        >
                          {img && (
                            <img
                              src={img}
                              alt={w.cn}
                              className="w-16 h-16 rounded-2xl object-cover border border-[#F2DFD3] bg-white shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-base font-black text-[#3B2823] leading-snug">
                              {w.en}
                            </p>
                            {w.ipa && (
                              <p className="text-xs font-mono text-[#8C6D63] mt-0.5">{w.ipa}</p>
                            )}
                            {showCn && (
                              <p className="text-sm text-[#7A5C52] mt-1">{w.cn}</p>
                            )}
                          </div>
                        </button>
                        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#F6E6DC]">
                          {w.ex ? (
                            <button
                              type="button"
                              onClick={() => onSpeak(w.ex!, {doubleIfWord: false})}
                              className="text-xs text-[#C93E5B] font-bold text-left hover:underline truncate cursor-pointer"
                              title={w.ex}
                            >
                              {w.ex}
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() => onEvaluate(w.en, w.cn)}
                            aria-label={`跟读 ${w.en}`}
                            className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0F8B6D] hover:underline shrink-0 cursor-pointer"
                          >
                            <Mic className="w-3.5 h-3.5" />
                            <span>跟读</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {sec.dialogue && sec.dialogue.length > 0 && (
                  <div className="border-t border-[#F6E6DC]">
                    <div className="px-5 py-2.5 bg-[#FFF7F3] text-xs font-extrabold text-[#7A5C52]">
                      配套对话
                    </div>
                    {renderDialogueList(sec.dialogue)}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Spell (Phonics) */}
          {secKey === 'a_spell' && (() => {
            const sec = currentUnit.sections.a_spell;
            return (
              <div>
                <div className="px-5 py-3.5 bg-[#FFF7F3] border-b border-[#F6E6DC]">
                  <span className="font-extrabold text-sm text-[#3B2823]">{sec.title}</span>
                  <span className="text-[#E5C9BA] mx-2">·</span>
                  <span className="font-mono text-xs text-[#8C6D63]">{sec.page}</span>
                  <p className="text-sm font-extrabold text-[#C93E5B] mt-1">{sec.rule}</p>
                </div>
                <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {sec.words.map((w, idx) => (
                    <button
                      key={`${w.en}-${idx}`}
                      type="button"
                      onClick={() => onSpeak(w.en, {doubleIfWord: true})}
                      className="rounded-2xl border border-[#F2DFD3] p-3.5 text-center hover:border-[#C93E5B] hover:bg-[#FFF8F6] transition-colors cursor-pointer bg-[#FFFDFB]"
                    >
                      <p className="text-lg font-black tracking-tight text-[#3B2823]">
                        {highlightPhonicsParts(w.en, w.hl).map((part, pi) =>
                          part.highlight ? (
                            <span
                              key={pi}
                              className="text-[#C93E5B] underline decoration-[#F59E0B] decoration-2 underline-offset-2"
                            >
                              {part.text}
                            </span>
                          ) : (
                            <span key={pi}>{part.text}</span>
                          ),
                        )}
                      </p>
                      {showCn && <p className="text-xs text-[#7A5C52] mt-1">{w.cn}</p>}
                    </button>
                  ))}
                </div>
                <div className="px-5 pb-5">
                  <div className="rounded-2xl border border-[#F2DFD3] bg-[#FFF7F3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold text-[#8C6D63] mb-1">
                        Read, listen and chant
                      </p>
                      <p className="text-[15px] leading-relaxed font-bold text-[#3B2823]">
                        {sec.chant}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSpeak(sec.chant, {doubleIfWord: false})}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-2xl bg-[#C93E5B] text-white text-xs font-extrabold hover:bg-[#B1304C] cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>朗读歌谣</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEvaluate(sec.chant, '自然拼读歌谣')}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-extrabold text-[#5B4037] hover:border-[#0F8B6D] hover:text-[#0F8B6D] cursor-pointer"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>评测</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Revision */}
      {scope === 'rev' && (
        <div className="bg-white rounded-3xl border border-[#F2DFD3] overflow-hidden shadow-[0_6px_22px_rgba(201,62,91,0.06)]">
          <div className="p-5 border-b border-[#F6E6DC] flex flex-wrap items-center justify-between gap-2 bg-[#FFF9F6]">
            <div>
              <h1 className="font-display text-xl font-black text-[#3B2823]">
                {DB.revision.title}
              </h1>
              <p className="text-sm text-[#7A5C52] mt-0.5">总复习 · {DB.revision.pages}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                togglePlayAll([
                  ...DB.revision.dialogue.map((l) => l.en),
                  ...DB.revision.reading.map((l) => l.en),
                ])
              }
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-2xl bg-[#C93E5B] text-white text-xs font-extrabold hover:bg-[#B1304C] cursor-pointer"
            >
              {playingIdx !== null ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playingIdx !== null ? '停止连读' : '全文连读'}</span>
            </button>
          </div>
          <div className="px-5 py-2.5 bg-[#FFF7F3] text-xs font-extrabold text-[#7A5C52] border-b border-[#F6E6DC]">
            对话复习
          </div>
          {renderDialogueList(DB.revision.dialogue, 0)}
          <div className="px-5 py-2.5 bg-[#FFF7F3] text-xs font-extrabold text-[#7A5C52] border-y border-[#F6E6DC]">
            阅读复习
          </div>
          {renderDialogueList(DB.revision.reading, DB.revision.dialogue.length)}
          <div className="p-5 border-t border-[#F6E6DC] bg-[#FFF7F3]/60">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-[#8C6D63] mb-1">Chant</p>
                <p className="text-sm leading-relaxed font-bold text-[#3B2823]">
                  {DB.revision.chant}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSpeak(DB.revision.chant, {doubleIfWord: false})}
                className="inline-flex items-center gap-1 h-9 px-3.5 rounded-2xl border border-[#F2DFD3] bg-white text-xs font-extrabold text-[#5B4037] hover:border-[#C93E5B] shrink-0 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>朗读</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Songs */}
      {scope === 'songs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DB.appendixSongs.map((song, idx) => (
            <div key={idx} className="bg-white rounded-3xl border border-[#F2DFD3] p-5 shadow-xs">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <p className="text-xs font-extrabold text-[#C93E5B]">{song.u}</p>
                  <h2 className="font-display text-lg font-black text-[#3B2823]">
                    {song.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onSpeak(song.lines.join(' '), {doubleIfWord: false})}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-2xl bg-[#C93E5B] text-white text-xs font-extrabold hover:bg-[#B1304C] shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>朗读歌词</span>
                </button>
              </div>
              <div className="space-y-1.5">
                {song.lines.map((line, li) => (
                  <button
                    key={li}
                    type="button"
                    onClick={() => onSpeak(line, {doubleIfWord: false})}
                    className="block w-full text-left text-sm leading-relaxed text-[#5B4037] hover:text-[#C93E5B] cursor-pointer"
                  >
                    {line}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Vocabulary search */}
      {scope === 'vocab' && (
        <div className="bg-white rounded-3xl border border-[#F2DFD3] overflow-hidden shadow-xs">
          <div className="p-4 border-b border-[#F6E6DC] flex flex-wrap items-center gap-3 bg-[#FFF9F6]">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#9E7F74] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={vocabQuery}
                onChange={(e) => setVocabQuery(e.target.value)}
                placeholder="搜索英文单词或中文释义..."
                aria-label="搜索词汇表"
                className="w-full h-10 pl-9 pr-3 rounded-2xl border border-[#F2DFD3] bg-white text-sm focus:outline-none focus:border-[#C93E5B]"
              />
            </div>
            <select
              value={vocabUnit}
              onChange={(e) => setVocabUnit(e.target.value)}
              aria-label="按单元筛选"
              className="h-10 px-3 rounded-2xl border border-[#F2DFD3] bg-white text-sm font-bold text-[#5B4037] focus:outline-none focus:border-[#C93E5B]"
            >
              <option value="all">全部单元（{DB.vocab.length} 词）</option>
              {DB.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.code} · {u.cn}
                </option>
              ))}
            </select>
          </div>
          <div className="divide-y divide-[#F6E6DC]">
            {filteredVocab.map((v, idx) => (
              <div
                key={`${v.u}-${v.en}-${idx}`}
                className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FFF9F5]"
              >
                <button
                  type="button"
                  onClick={() => onSpeak(v.en, {doubleIfWord: true})}
                  className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                >
                  {getIconSrc(v.icon) && (
                    <img
                      src={getIconSrc(v.icon)!}
                      alt={v.cn}
                      className="w-11 h-11 rounded-2xl object-cover border border-[#F2DFD3] shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-extrabold text-[#3B2823]">{v.en}</span>
                      <span className="text-xs font-mono uppercase text-[#9E7F74]">{v.u}</span>
                      {v.syl.length > 1 && (
                        <span className="text-xs font-mono font-bold text-[#0F8B6D]">
                          {v.syl.join(' · ')}
                        </span>
                      )}
                    </div>
                    {showCn && (
                      <p className="text-xs text-[#7A5C52] mt-0.5 truncate">
                        {v.cn} · {v.spell}
                      </p>
                    )}
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSpeak(v.en, {doubleIfWord: true})}
                    aria-label={`朗读 ${v.en}`}
                    className="w-10 h-10 rounded-2xl border border-[#F2DFD3] flex items-center justify-center text-[#7A5C52] hover:border-[#C93E5B] hover:text-[#C93E5B] cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEvaluate(v.en, v.cn)}
                    aria-label={`评测 ${v.en}`}
                    className="w-10 h-10 rounded-2xl border border-[#F2DFD3] flex items-center justify-center text-[#7A5C52] hover:border-[#0F8B6D] hover:text-[#0F8B6D] cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {filteredVocab.length === 0 && (
              <p className="py-10 text-center text-sm text-[#7A5C52]">没有找到匹配的单词。</p>
            )}
          </div>
        </div>
      )}

      {/* Expressions, Grammar, QA & Verb Table */}
      {scope === 'grammar' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-[#F2DFD3] p-5">
            <h2 className="font-display text-lg font-black text-[#3B2823] mb-3">
              核心语法精讲（点击英文可点读）
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DB.appendixGrammar.map((g, i) => (
                <div key={i} className="rounded-2xl border border-[#F2DFD3] p-4 bg-[#FFFDFB]">
                  <h3 className="text-sm font-extrabold text-[#3B2823] mb-1.5">{g.t}</h3>
                  <p className="text-sm text-[#5B4037] leading-relaxed">
                    <EnglishText text={g.b} onSpeak={(p) => onSpeak(p)} />
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#F2DFD3] p-5">
            <h2 className="font-display text-lg font-black text-[#3B2823] mb-3">
              全册常用表达（P86–87）
            </h2>
            <div className="divide-y divide-[#F6E6DC]">
              {DB.appendixUseful.map(([unitLabel, en, cn], i) => (
                <div key={i} className="py-3 flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSpeak(en, {doubleIfWord: false})}
                    className="text-left flex-1 cursor-pointer"
                  >
                    <p className="text-xs font-extrabold text-[#C93E5B]">{unitLabel}</p>
                    <p className="text-sm font-bold text-[#3B2823] mt-0.5">{en}</p>
                    {showCn && <p className="text-xs text-[#7A5C52] mt-0.5">{cn}</p>}
                  </button>
                  <button
                    type="button"
                    onClick={() => onEvaluate(en, cn)}
                    aria-label={`跟读 ${en}`}
                    className="w-10 h-10 rounded-2xl border border-[#F2DFD3] flex items-center justify-center text-[#7A5C52] hover:border-[#0F8B6D] hover:text-[#0F8B6D] shrink-0 cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#F2DFD3] p-5">
            <h2 className="font-display text-lg font-black text-[#3B2823] mb-3">
              常用问答速查
            </h2>
            <div className="divide-y divide-[#F6E6DC]">
              {DB.appendixQA.map(([q, a], i) => (
                <div
                  key={i}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm"
                >
                  <button
                    type="button"
                    onClick={() => onSpeak(q, {doubleIfWord: false})}
                    className="font-bold text-[#C93E5B] text-left hover:underline cursor-pointer"
                  >
                    Q: {q}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeak(a.split('/')[0], {doubleIfWord: false})}
                    className="text-[#5B4037] text-left sm:text-right hover:text-[#3B2823] cursor-pointer"
                  >
                    A: {a}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#F2DFD3] overflow-hidden">
            <div className="p-5 pb-3">
              <h2 className="font-display text-lg font-black text-[#3B2823]">
                重点动词变形表
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#FFF7F3] border-y border-[#F6E6DC] text-xs font-extrabold text-[#7A5C52]">
                  <tr>
                    <th className="py-2.5 px-5">中文</th>
                    <th className="py-2.5 px-4">原形</th>
                    <th className="py-2.5 px-4">第三人称单数</th>
                    <th className="py-2.5 px-4">现在分词 (-ing)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F6E6DC]">
                  {DB.verbTable.map(([cn, base, s3, ing], i) => (
                    <tr key={i} className="hover:bg-[#FFF9F5]">
                      <td className="py-2.5 px-5 text-[#5B4037]">{cn}</td>
                      {[base, s3, ing].map((form, fi) => (
                        <td key={fi} className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => onSpeak(form, {doubleIfWord: false})}
                            className="font-extrabold text-[#C93E5B] hover:underline cursor-pointer"
                          >
                            {form}
                          </button>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
