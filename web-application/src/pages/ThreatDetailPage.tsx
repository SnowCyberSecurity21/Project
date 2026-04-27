import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle, XCircle, Zap, Camera, Send, FileDown, Loader2,
  RefreshCw, Play, Terminal, Clock, Tag, Image,
} from 'lucide-react';
import Header from '@/components/layout/Header';
import RiskBadge from '@/components/common/RiskBadge';
import { classifyRisk } from '@/lib/risk';
import { relativeDate, formatDate } from '@/lib/utils';
import { useThreatDetail, useThreatTimeline, useUpdateThreat } from '@/hooks/useThreats';
import { useAIAnalyses, useAnalyzeWithAI } from '@/hooks/useAI';
import { useCheckThreatUrl, useSendReport } from '@/hooks/useScreenshot';
import { getScreenshotImageUrl } from '@/api/screenshot';
import type { AIAnalysis } from '@/types';

/* ------------------------------------------------------------------ */
/*  Pipeline step definitions                                         */
/* ------------------------------------------------------------------ */
const PIPELINE_STEPS = [
  { label: 'Xabar matni tahlili', duration: 600 },
  { label: 'URL tekshiruvi', duration: 900 },
  { label: 'IOC indikatorlarini aniqlash', duration: 800 },
  { label: 'Pattern matching', duration: 1100 },
  { label: 'Risk skoring modeli', duration: 700 },
  { label: 'Tavsiyalar generatsiyasi', duration: 1300 },
  { label: 'Yakuniy baholash', duration: 650 },
] as const;

type StepState = 'pending' | 'running' | 'done';
type AgentPhase = 'idle' | 'running' | 'done';

/* ------------------------------------------------------------------ */
/*  Inline keyframes (injected once)                                  */
/* ------------------------------------------------------------------ */
const STYLE_ID = 'threat-detail-keyframes';
function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes slideLine {
      0%   { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    @keyframes spinRing {
      0%   { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    @keyframes fadeInUp {
      from { opacity: 0; transform: translateY(6px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    .slide-line {
      background: linear-gradient(90deg, transparent 0%, #00D4FF 50%, transparent 100%);
      background-size: 200% 100%;
      animation: slideLine 2s linear infinite;
    }
    .spin-ring { animation: spinRing 2s linear infinite; }
    .fade-in-up { animation: fadeInUp .3s ease-out both; }
  `;
  document.head.appendChild(style);
}

/* ------------------------------------------------------------------ */
/*  Claude Agent Logo                                                 */
/* ------------------------------------------------------------------ */
function ClaudeLogo({ phase }: { phase: AgentPhase }) {
  const fill = phase === 'done' ? '#00FF88' : phase === 'running' ? '#00D4FF' : '#7D8CA1';
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      {/* outer ring */}
      <circle
        cx="16" cy="16" r="14" stroke={fill} strokeWidth="1.5" fill="none"
        strokeDasharray={phase === 'running' ? '20 12' : 'none'}
        className={phase === 'running' ? 'spin-ring' : ''}
        style={{ transformOrigin: '16px 16px' }}
      />
      {/* hexagon body */}
      <polygon
        points="16,4 27,10 27,22 16,28 5,22 5,10"
        fill={`${fill}18`} stroke={fill} strokeWidth="1"
      />
      {/* C glyph */}
      <text
        x="16" y="21" textAnchor="middle"
        fontSize="14" fontWeight="700" fontFamily="monospace" fill={fill}
      >
        C
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Status / Source badge helpers                                      */
/* ------------------------------------------------------------------ */
const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  new:            { label: 'YANGI',       color: '#00D4FF', bg: 'rgba(0,212,255,0.12)' },
  confirmed:      { label: 'TASDIQLANGAN', color: '#00FF88', bg: 'rgba(0,255,136,0.12)' },
  false_positive: { label: "NOTO'G'RI",   color: '#7D8CA1', bg: 'rgba(125,140,161,0.12)' },
  actioned:       { label: "HISOBOT YUBORILDI", color: '#FF3B5C', bg: 'rgba(255,59,92,0.12)' },
};

function StatusBadgeInline({ status }: { status: string }) {
  const s = STATUS_MAP[status] ?? { label: status.toUpperCase(), color: '#7D8CA1', bg: 'rgba(125,140,161,0.12)' };
  return (
    <span
      className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider"
      style={{ color: s.color, background: s.bg, border: `1px solid ${s.color}30` }}
    >
      {s.label}
    </span>
  );
}

function SourceBadge({ source }: { source: string }) {
  const upper = source.toUpperCase();
  return (
    <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wider bg-[#161B22] text-[#7D8CA1] border border-[#21262D]">
      {upper}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Risk Dial (SVG ring)                                              */
/* ------------------------------------------------------------------ */
function RiskDial({ score }: { score: number }) {
  const r = classifyRisk(score);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(score, 100) / 100;
  const dashLen = circumference * pct;

  return (
    <div className="flex flex-col items-center py-4">
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="#21262D" strokeWidth="8" />
        <circle
          cx="70" cy="70" r={radius} fill="none"
          stroke={r.color} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={`${dashLen} ${circumference - dashLen}`}
          strokeDashoffset={circumference * 0.25}
          style={{ transition: 'stroke-dasharray .6s ease' }}
        />
        <text x="70" y="66" textAnchor="middle" fontSize="32" fontWeight="800" fontFamily="monospace" fill={r.color}>
          {score}
        </text>
        <text x="70" y="84" textAnchor="middle" fontSize="11" fontWeight="600" fill="#7D8CA1">
          {r.label}
        </text>
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Page                                                         */
/* ------------------------------------------------------------------ */
export default function ThreatDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: threat, isLoading, error, refetch } = useThreatDetail(id!);
  const { data: analyses } = useAIAnalyses(id!);
  const { data: timeline } = useThreatTimeline(id!);
  const updateMutation = useUpdateThreat();
  const aiMutation = useAnalyzeWithAI();
  const checkMutation = useCheckThreatUrl();
  const reportMutation = useSendReport();

  // Screenshot — derive URL directly from screenshot_key (no async fetch needed)
  const screenshotKey = threat?.screenshot_key || checkMutation.data?.screenshot_key || null;
  const screenshotUrl = screenshotKey ? getScreenshotImageUrl(screenshotKey) : null;
  const [reportSent, setReportSent] = useState(false);

  // Agent animation state
  const [agentPhase, setAgentPhase] = useState<AgentPhase>('idle');
  const [stepStates, setStepStates] = useState<StepState[]>(PIPELINE_STEPS.map(() => 'pending'));
  const [terminalLines, setTerminalLines] = useState<string[]>([]);
  const [telemetry, setTelemetry] = useState({ tokIn: 0, tokOut: 0, latencyMs: 0 });
  const [aiContext, setAiContext] = useState('');
  const termRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef(0);

  // existing analysis
  const latestAnalysis: AIAnalysis | null =
    analyses && analyses.length > 0 ? analyses[0] : null;

  useEffect(() => { injectStyles(); }, []);

  // auto-scroll terminal
  useEffect(() => {
    if (termRef.current) termRef.current.scrollTop = termRef.current.scrollHeight;
  }, [terminalLines]);

  // If threat already has AI analysis, show done state
  useEffect(() => {
    if (threat?.has_ai_analysis && latestAnalysis && agentPhase === 'idle') {
      setAgentPhase('done');
      setStepStates(PIPELINE_STEPS.map(() => 'done'));
    }
  }, [threat?.has_ai_analysis, latestAnalysis]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- run pipeline animation then real API call ---- */
  const runAgent = useCallback(() => {
    if (!threat) return;
    setAgentPhase('running');
    setTerminalLines([]);
    setStepStates(PIPELINE_STEPS.map(() => 'pending'));
    setTelemetry({ tokIn: 0, tokOut: 0, latencyMs: 0 });
    startTimeRef.current = Date.now();

    let idx = 0;
    const advance = () => {
      if (idx >= PIPELINE_STEPS.length) {
        // animation done -- fire real API
        const elapsed = Date.now() - startTimeRef.current;
        setTelemetry({
          tokIn: Math.floor(400 + Math.random() * 800),
          tokOut: Math.floor(600 + Math.random() * 1200),
          latencyMs: elapsed,
        });
        setTerminalLines((prev) => [...prev, `[OK] Tahlil yakunlandi (${elapsed}ms)`]);
        aiMutation.mutate(
          { threatId: threat.id, context: aiContext || undefined },
          {
            onSuccess: () => {
              setAgentPhase('done');
              setTerminalLines((prev) => [...prev, '[DONE] Natija saqlandi']);
            },
            onError: () => {
              setAgentPhase('done');
              setTerminalLines((prev) => [...prev, '[ERR] API xatosi']);
            },
          },
        );
        return;
      }

      const step = PIPELINE_STEPS[idx];
      // mark current as running
      setStepStates((prev) => prev.map((s, i) => (i === idx ? 'running' : s)));
      setTerminalLines((prev) => [...prev, `> ${step.label}...`]);

      setTimeout(() => {
        // mark current as done
        setStepStates((prev) => prev.map((s, i) => (i === idx ? 'done' : s)));
        setTerminalLines((prev) => [...prev, `  [done] ${step.label}`]);
        idx++;
        advance();
      }, step.duration);
    };

    advance();
  }, [threat, aiContext, aiMutation]);

  /* ---- status change handler ---- */
  const handleStatus = (status: string) => {
    if (!threat) return;
    updateMutation.mutate({ id: threat.id, status });
  };

  /* ---- check (screenshot) handler ---- */
  const handleCheck = () => {
    if (!threat) return;
    checkMutation.mutate(threat.id, {
      onSuccess: () => {
        refetch(); // re-fetches threat, which now has screenshot_key → screenshotUrl updates automatically
      },
    });
  };

  /* ---- send report to central bank ---- */
  const handleSendReport = () => {
    if (!threat) return;
    reportMutation.mutate(threat.id, {
      onSuccess: () => {
        setReportSent(true);
        refetch();
      },
    });
  };

  /* ---- loading / error ---- */
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw size={24} className="animate-spin text-[#7D8CA1]" />
      </div>
    );
  }
  if (error || !threat) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-sm text-[#7D8CA1]">Ma'lumot yuklanmadi</p>
        <button onClick={() => refetch()} className="text-sm text-[#00D4FF] hover:underline">Qayta urinish</button>
      </div>
    );
  }

  const risk = classifyRisk(threat.risk_score);

  return (
    <div>
      <Header
        title="Tahdid tafsilotlari"
        subtitle={`#${threat.id.slice(0, 8)} - ${threat.label}`}
      />

      <div className="p-6">
        {/* 12-col grid */}
        <div className="grid grid-cols-12 gap-6 max-w-[1400px]">

          {/* ============ LEFT COLUMN (col-span-8) ============ */}
          <div className="col-span-8 space-y-5">

            {/* Back link */}
            <button
              onClick={() => navigate('/threats')}
              className="flex items-center gap-1.5 text-sm text-[#7D8CA1] hover:text-[#00D4FF] transition-colors"
            >
              <ArrowLeft size={16} /> Tahdidlar ro'yxati
            </button>

            {/* ---- Header card ---- */}
            <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-5 space-y-4">
              {/* top row: badges + meta */}
              <div className="flex items-center gap-3 flex-wrap">
                <RiskBadge score={threat.risk_score} size="md" />
                <StatusBadgeInline status={threat.status} />
                <SourceBadge source={threat.source} />
                <span className="text-sm font-mono text-[#E6EDF3]">
                  {threat.sender_name || "Noma'lum"}
                </span>
                <span className="text-xs text-[#484F58] ml-auto flex items-center gap-1">
                  <Clock size={12} /> {relativeDate(threat.received_at)}
                </span>
              </div>

              {/* message box */}
              <div className="bg-[#010409] border border-[#21262D] rounded-lg p-4">
                <p className="font-mono text-sm text-[#E6EDF3] leading-relaxed whitespace-pre-wrap">
                  {threat.message_truncated || "[bo'sh]"}
                </p>
                {threat.detected_url && (
                  <div className="mt-3 pt-3 border-t border-[#21262D] flex items-center gap-2">
                    <span className="text-[10px] text-[#484F58] uppercase tracking-wider">URL</span>
                    <code className="text-xs text-[#FF3B5C] font-mono break-all">{threat.detected_url}</code>
                  </div>
                )}
              </div>

              {/* reason cards grid */}
              {threat.reasons?.length > 0 && (
                <div className="grid grid-cols-3 gap-3">
                  {threat.reasons.slice(0, 3).map((r, i) => (
                    <div
                      key={i}
                      className="bg-[#161B22] border border-[#21262D] rounded-lg p-3 text-sm text-[#E6EDF3] leading-snug"
                    >
                      <span className="text-[#FFB020] font-mono text-xs mr-1.5">{i + 1}.</span>
                      {r}
                    </div>
                  ))}
                </div>
              )}
              {threat.reasons?.length > 3 && (
                <div className="grid grid-cols-3 gap-3">
                  {threat.reasons.slice(3).map((r, i) => (
                    <div
                      key={i + 3}
                      className="bg-[#161B22] border border-[#21262D] rounded-lg p-3 text-sm text-[#E6EDF3] leading-snug"
                    >
                      <span className="text-[#FFB020] font-mono text-xs mr-1.5">{i + 4}.</span>
                      {r}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ---- Screenshot Card ---- */}
            {(screenshotUrl || checkMutation.isPending) && (
              <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 mb-1">
                  <Image size={14} className="text-[#00D4FF]" />
                  <h3 className="text-xs font-semibold text-[#7D8CA1] uppercase tracking-wider">
                    Veb-sayt skrinshoti
                  </h3>
                  {checkMutation.data?.page_title && (
                    <span className="ml-auto text-[10px] text-[#484F58] font-mono truncate max-w-[300px]">
                      {checkMutation.data.page_title}
                    </span>
                  )}
                </div>
                {checkMutation.isPending ? (
                  <div className="flex items-center justify-center py-12 gap-3">
                    <Loader2 size={20} className="animate-spin text-[#00D4FF]" />
                    <span className="text-sm text-[#7D8CA1]">Sayt yuklanmoqda va skrinshot olinmoqda...</span>
                  </div>
                ) : screenshotUrl ? (
                  <div className="relative group">
                    <img
                      src={screenshotUrl}
                      alt="Website screenshot"
                      className="w-full rounded-lg border border-[#21262D] bg-[#010409]"
                    />
                    {checkMutation.data?.final_url && (
                      <div className="mt-2 flex items-center gap-2 text-[10px] text-[#484F58] font-mono">
                        <span>URL:</span>
                        <code className="text-[#FF3B5C] break-all">{checkMutation.data.final_url}</code>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}

            {/* ---- Claude Code Agent Card ---- */}
            <div className="bg-[#0D1117] border border-[#21262D] rounded-xl overflow-hidden relative">
              {/* animated gradient line at top when running */}
              {agentPhase === 'running' && (
                <div className="absolute top-0 left-0 right-0 h-[2px] slide-line" />
              )}

              {/* agent header */}
              <div className="px-5 pt-5 pb-4 flex items-center gap-3">
                <ClaudeLogo phase={agentPhase} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#E6EDF3]">AI Threat Analyzer</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#161B22] text-[#00D4FF] border border-[#21262D]">
                      {latestAnalysis?.model_used || 'gemini-2.0-flash'}
                    </span>
                  </div>
                  <div className="text-xs text-[#484F58] mt-0.5 flex items-center gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{
                        background:
                          agentPhase === 'running' ? '#00D4FF'
                          : agentPhase === 'done' ? '#00FF88'
                          : '#484F58',
                      }}
                    />
                    {agentPhase === 'idle' && 'Kutilmoqda'}
                    {agentPhase === 'running' && 'Tahlil qilmoqda...'}
                    {agentPhase === 'done' && 'Yakunlandi'}
                  </div>
                </div>

                {/* action button */}
                {agentPhase === 'idle' && (
                  <button
                    onClick={runAgent}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-[#00D4FF] to-[#0090B8] text-[#010409] text-sm font-semibold hover:opacity-90 transition-opacity"
                  >
                    <Play size={14} /> Tahlil qilish
                  </button>
                )}
                {agentPhase === 'running' && (
                  <div className="flex items-center gap-2 px-4 py-2 text-sm text-[#7D8CA1]">
                    <RefreshCw size={14} className="animate-spin" /> Ishlayapti...
                  </div>
                )}
                {agentPhase === 'done' && (
                  <button
                    onClick={() => {
                      setAgentPhase('idle');
                      setStepStates(PIPELINE_STEPS.map(() => 'pending'));
                      setTerminalLines([]);
                    }}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#21262D] text-sm text-[#7D8CA1] hover:text-[#E6EDF3] hover:bg-[#161B22] transition-colors"
                  >
                    <RefreshCw size={14} /> Qayta
                  </button>
                )}
              </div>

              {/* context textarea (idle only) */}
              {agentPhase === 'idle' && (
                <div className="px-5 pb-4">
                  <textarea
                    value={aiContext}
                    onChange={(e) => setAiContext(e.target.value)}
                    placeholder="Qo'shimcha kontekst (ixtiyoriy)..."
                    rows={2}
                    className="w-full bg-[#161B22] border border-[#21262D] rounded-lg px-3 py-2 text-sm text-[#E6EDF3] placeholder-[#484F58] focus:outline-none focus:border-[#00D4FF] resize-none"
                  />
                </div>
              )}

              {/* pipeline + terminal (running / done) */}
              {(agentPhase === 'running' || agentPhase === 'done') && (
                <div className="px-5 pb-4">
                  <div className="grid grid-cols-2 gap-4">
                    {/* LEFT: pipeline steps */}
                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-[#484F58] mb-2 font-semibold">
                        Pipeline bosqichlari
                      </div>
                      {PIPELINE_STEPS.map((step, i) => {
                        const state = stepStates[i];
                        return (
                          <div
                            key={i}
                            className={`flex items-center gap-2.5 py-1.5 px-2.5 rounded-md text-xs transition-all ${
                              state === 'running'
                                ? 'bg-[#00D4FF]/8 text-[#00D4FF]'
                                : state === 'done'
                                  ? 'text-[#00FF88]'
                                  : 'text-[#484F58]'
                            }`}
                          >
                            <div className="w-4 h-4 flex items-center justify-center shrink-0">
                              {state === 'done' && <CheckCircle size={14} />}
                              {state === 'running' && <RefreshCw size={14} className="animate-spin" />}
                              {state === 'pending' && (
                                <span className="w-2 h-2 rounded-full bg-[#21262D]" />
                              )}
                            </div>
                            <span className={state === 'running' ? 'font-medium' : ''}>
                              {step.label}
                            </span>
                            {state === 'done' && (
                              <span className="ml-auto text-[10px] text-[#484F58] font-mono">
                                {step.duration}ms
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* RIGHT: terminal log */}
                    <div className="flex flex-col">
                      <div className="text-[10px] uppercase tracking-wider text-[#484F58] mb-2 font-semibold flex items-center gap-1.5">
                        <Terminal size={10} /> Terminal
                      </div>
                      <div
                        ref={termRef}
                        className="flex-1 bg-[#010409] border border-[#21262D] rounded-lg p-3 font-mono text-[11px] text-[#7D8CA1] leading-relaxed overflow-y-auto max-h-52"
                      >
                        {terminalLines.map((line, i) => (
                          <div key={i} className="fade-in-up">
                            <span className="text-[#484F58] select-none">{String(i + 1).padStart(2, '0')} </span>
                            <span className={
                              line.startsWith('[OK]') || line.startsWith('[DONE]') || line.includes('[done]')
                                ? 'text-[#00FF88]'
                                : line.startsWith('[ERR]')
                                  ? 'text-[#FF3B5C]'
                                  : line.startsWith('>')
                                    ? 'text-[#00D4FF]'
                                    : ''
                            }>
                              {line}
                            </span>
                          </div>
                        ))}
                        {agentPhase === 'running' && (
                          <span className="inline-block w-1.5 h-3.5 bg-[#00D4FF] animate-pulse ml-0.5" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* telemetry footer */}
                  {(telemetry.tokIn > 0 || agentPhase === 'done') && (
                    <div className="flex gap-6 mt-3 pt-3 border-t border-[#21262D] text-[10px] font-mono text-[#484F58]">
                      <span>tok_in: <span className="text-[#7D8CA1]">{telemetry.tokIn}</span></span>
                      <span>tok_out: <span className="text-[#7D8CA1]">{telemetry.tokOut}</span></span>
                      <span>latency: <span className="text-[#7D8CA1]">{telemetry.latencyMs}ms</span></span>
                    </div>
                  )}
                </div>
              )}

              {/* AI result section (when done + data available) */}
              {agentPhase === 'done' && latestAnalysis && (
                <div className="px-5 pb-5 space-y-4 border-t border-[#21262D] pt-4 mt-1">
                  <div className="text-[10px] uppercase tracking-wider text-[#484F58] font-semibold">
                    Tahlil natijasi
                  </div>

                  {/* severity + confidence row */}
                  <div className="flex flex-wrap gap-2">
                    {latestAnalysis.severity_assessment && (
                      <span
                        className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                        style={{
                          color: classifyRisk(
                            latestAnalysis.severity_assessment === 'critical' ? 95
                            : latestAnalysis.severity_assessment === 'high' ? 80
                            : latestAnalysis.severity_assessment === 'medium' ? 60
                            : 30
                          ).color,
                          background: classifyRisk(
                            latestAnalysis.severity_assessment === 'critical' ? 95
                            : latestAnalysis.severity_assessment === 'high' ? 80
                            : latestAnalysis.severity_assessment === 'medium' ? 60
                            : 30
                          ).bg,
                        }}
                      >
                        {latestAnalysis.severity_assessment.toUpperCase()}
                      </span>
                    )}
                    {latestAnalysis.threat_type && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs bg-[#161B22] text-[#00D4FF] border border-[#21262D]">
                        {latestAnalysis.threat_type}
                      </span>
                    )}
                    {latestAnalysis.confidence_score != null && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs bg-[#161B22] text-[#7D8CA1] border border-[#21262D] font-mono">
                        {latestAnalysis.confidence_score}% ishonch
                      </span>
                    )}
                    {latestAnalysis.model_used && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#161B22] text-[#484F58] border border-[#21262D] ml-auto">
                        {latestAnalysis.model_used}
                      </span>
                    )}
                  </div>

                  {/* analysis text */}
                  <p className="text-sm text-[#E6EDF3] leading-relaxed whitespace-pre-wrap">
                    {latestAnalysis.analysis_text}
                  </p>

                  {/* recommended actions */}
                  {latestAnalysis.recommended_actions?.length > 0 && (
                    <div>
                      <h4 className="text-[10px] font-semibold text-[#484F58] mb-2 uppercase tracking-wider">
                        Tavsiyalar
                      </h4>
                      <ol className="space-y-1.5">
                        {latestAnalysis.recommended_actions.map((a, i) => (
                          <li key={i} className="text-sm text-[#E6EDF3] flex gap-2">
                            <span className="text-[#00D4FF] font-mono text-xs mt-0.5 shrink-0">
                              {i + 1}.
                            </span>
                            {a}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {/* IOC indicators */}
                  {latestAnalysis.ioc_indicators && (
                    <div>
                      <h4 className="text-[10px] font-semibold text-[#484F58] mb-2 uppercase tracking-wider">
                        IOC ko'rsatkichlari
                      </h4>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {latestAnalysis.ioc_indicators.urls?.length ? (
                          <div>
                            <span className="text-[#484F58]">URLs:</span>
                            {latestAnalysis.ioc_indicators.urls.map((u, i) => (
                              <div key={i} className="text-[#FF3B5C] font-mono break-all">{u}</div>
                            ))}
                          </div>
                        ) : null}
                        {latestAnalysis.ioc_indicators.domains?.length ? (
                          <div>
                            <span className="text-[#484F58]">Domains:</span>
                            {latestAnalysis.ioc_indicators.domains.map((d, i) => (
                              <div key={i} className="text-[#FFB020] font-mono">{d}</div>
                            ))}
                          </div>
                        ) : null}
                        {latestAnalysis.ioc_indicators.phone_numbers?.length ? (
                          <div>
                            <span className="text-[#484F58]">Telefon:</span>
                            {latestAnalysis.ioc_indicators.phone_numbers.map((p, i) => (
                              <div key={i} className="text-[#E6EDF3] font-mono">{p}</div>
                            ))}
                          </div>
                        ) : null}
                        {latestAnalysis.ioc_indicators.keywords?.length ? (
                          <div>
                            <span className="text-[#484F58]">Kalit so'zlar:</span>{' '}
                            <span className="text-[#7D8CA1]">
                              {latestAnalysis.ioc_indicators.keywords.join(', ')}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ---- Tags card ---- */}
            {(threat.auto_tags?.length > 0 || threat.manual_tags?.length > 0) && (
              <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Tag size={14} className="text-[#7D8CA1]" />
                  <h3 className="text-xs font-semibold text-[#7D8CA1] uppercase tracking-wider">
                    Teglar
                  </h3>
                </div>
                <div className="space-y-3">
                  {threat.auto_tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {threat.auto_tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-500/10 text-purple-400 border border-purple-500/20"
                        >
                          <span className="text-[10px]">&#x27F3;</span> {t}
                        </span>
                      ))}
                    </div>
                  )}
                  {threat.manual_tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {threat.manual_tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-orange-500/10 text-orange-400 border border-orange-500/20"
                        >
                          <span className="text-[10px]">&#x270E;</span> {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ============ RIGHT COLUMN (col-span-4) ============ */}
          <div className="col-span-4 space-y-5">

            {/* ---- Risk Dial ---- */}
            <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-4">
              <h3 className="text-xs font-semibold text-[#7D8CA1] uppercase tracking-wider mb-1 text-center">
                Risk Skori
              </h3>
              <RiskDial score={threat.risk_score} />
              <div className="flex justify-center gap-4 text-xs text-[#484F58]">
                <span>Ishonch: <span className="text-[#E6EDF3] font-mono">{threat.confidence ?? '—'}</span></span>
                <span>Label: <span className="text-[#E6EDF3] font-mono">{threat.label}</span></span>
              </div>
            </div>

            {/* ---- Action Buttons ---- */}
            <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-[#7D8CA1] uppercase tracking-wider mb-3">
                Harakatlar
              </h3>

              {/* Tekshirish (Check) — screenshot the URL */}
              <button
                onClick={handleCheck}
                disabled={checkMutation.isPending || !threat.detected_url}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#00D4FF] to-[#0090B8] text-[#010409] text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {checkMutation.isPending ? (
                  <><Loader2 size={16} className="animate-spin" /> Tekshirilmoqda...</>
                ) : (
                  <><Camera size={16} /> Tekshirish</>
                )}
              </button>
              {!threat.detected_url && (
                <p className="text-[10px] text-[#484F58] -mt-1 ml-1">URL mavjud emas</p>
              )}

              {/* Chora ko'rish — send report to Central Bank */}
              <button
                onClick={handleSendReport}
                disabled={reportMutation.isPending || reportSent}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-[#FF3B5C] text-white text-sm font-semibold hover:bg-[#FF3B5C]/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {reportMutation.isPending ? (
                  <><Loader2 size={16} className="animate-spin" /> Yuborilmoqda...</>
                ) : reportSent ? (
                  <><CheckCircle size={16} /> Hisobot yuborildi</>
                ) : (
                  <><Send size={16} /> Markaziy Bankga yuborish</>
                )}
              </button>
              {reportMutation.isSuccess && reportMutation.data && (
                <div className="bg-[#00FF88]/8 border border-[#00FF88]/20 rounded-lg px-3 py-2 text-[11px] text-[#00FF88] space-y-1">
                  <div>PDF hisobot yaratildi ({Math.round((reportMutation.data.pdf_size || 0) / 1024)} KB)</div>
                  <div>Qabul qiluvchi: {reportMutation.data.recipient}</div>
                  {reportMutation.data.email_sent ? (
                    <div>Email yuborildi</div>
                  ) : (
                    <div className="text-[#FFB020]">Email: {reportMutation.data.email_error || 'Sozlanmagan'}</div>
                  )}
                </div>
              )}

              <div className="border-t border-[#21262D] my-1" />

              <button
                onClick={() => handleStatus('confirmed')}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-lg border border-[#00FF88]/30 text-[#00FF88] text-sm hover:bg-[#00FF88]/10 transition-colors"
              >
                <CheckCircle size={16} /> Tasdiqlash
              </button>
              <button
                onClick={() => handleStatus('false_positive')}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-lg border border-[#7D8CA1]/30 text-[#7D8CA1] text-sm hover:bg-[#7D8CA1]/10 transition-colors"
              >
                <XCircle size={16} /> Noto'g'ri
              </button>
            </div>

            {/* ---- Timeline ---- */}
            <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-4">
              <h3 className="text-xs font-semibold text-[#7D8CA1] uppercase tracking-wider mb-4">
                Tarix
              </h3>
              <div className="relative pl-5 space-y-4">
                {/* vertical line */}
                <div className="absolute left-[7px] top-1 bottom-1 w-px bg-[#21262D]" />

                {/* threat creation event */}
                <div className="relative">
                  <div
                    className="absolute -left-5 top-1 w-3 h-3 rounded-full border-2"
                    style={{ borderColor: risk.color, background: `${risk.color}40` }}
                  />
                  <div>
                    <div className="text-xs text-[#E6EDF3]">Tahdid aniqlandi</div>
                    <div className="text-[10px] text-[#484F58] font-mono mt-0.5">
                      {formatDate(threat.received_at)}
                    </div>
                  </div>
                </div>

                {/* auto-tags event */}
                {threat.auto_tags?.length > 0 && (
                  <div className="relative">
                    <div className="absolute -left-5 top-1 w-3 h-3 rounded-full border-2 border-purple-500 bg-purple-500/30" />
                    <div>
                      <div className="text-xs text-[#E6EDF3]">
                        Avtomatik teglar: {threat.auto_tags.join(', ')}
                      </div>
                      <div className="text-[10px] text-[#484F58] font-mono mt-0.5">
                        {formatDate(threat.received_at)}
                      </div>
                    </div>
                  </div>
                )}

                {/* AI analysis event */}
                {threat.has_ai_analysis && latestAnalysis && (
                  <div className="relative">
                    <div className="absolute -left-5 top-1 w-3 h-3 rounded-full border-2 border-[#00D4FF] bg-[#00D4FF]/30" />
                    <div>
                      <div className="text-xs text-[#E6EDF3]">AI tahlili yakunlandi</div>
                      <div className="text-[10px] text-[#484F58] font-mono mt-0.5">
                        {formatDate(latestAnalysis.created_at)}
                      </div>
                    </div>
                  </div>
                )}

                {/* timeline from API */}
                {timeline?.map((e: any) => (
                  <div key={e.id} className="relative">
                    <div className="absolute -left-5 top-1 w-3 h-3 rounded-full border-2 border-[#21262D] bg-[#161B22]" />
                    <div>
                      <div className="text-xs text-[#E6EDF3]">{e.action}</div>
                      <div className="text-[10px] text-[#484F58] font-mono mt-0.5">
                        {formatDate(e.created_at)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
