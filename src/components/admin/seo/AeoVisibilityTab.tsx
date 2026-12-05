import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  AEO_PLATFORMS,
  DEFAULT_AEO_QUERIES,
  computeAeoKpis,
  type AeoPlatformKey,
  type AeoPlatformStatus,
  type AeoTrackedQuery,
} from '../../../config/aeoContent';
import { CANONICAL_ORIGIN } from '../../../config/seoRoutes';

const STORAGE_KEY = 'teqqnoworld_aeo_visibility_matrix_v1';

const STATUS_CYCLE: AeoPlatformStatus[] = ['unchecked', 'not_found', 'mentioned', 'cited'];

const STATUS_META: Record<
  AeoPlatformStatus,
  { label: string; short: string; className: string }
> = {
  unchecked: {
    label: 'Not Checked',
    short: '—',
    className: 'bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300',
  },
  not_found: {
    label: 'Not Found',
    short: 'Miss',
    className: 'bg-rose-50 text-rose-700 border-rose-200 hover:border-rose-300',
  },
  mentioned: {
    label: 'Mentioned',
    short: 'Mention',
    className: 'bg-amber-50 text-amber-800 border-amber-200 hover:border-amber-300',
  },
  cited: {
    label: 'Cited with Link',
    short: 'Cited',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:border-emerald-300',
  },
};

function loadInitialQueries(): AeoTrackedQuery[] {
  if (typeof window === 'undefined') return [...DEFAULT_AEO_QUERIES];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_AEO_QUERIES.map((q) => ({ ...q, platforms: { ...q.platforms } }));
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to defaults if storage is corrupted
  }
  return DEFAULT_AEO_QUERIES.map((q) => ({ ...q, platforms: { ...q.platforms } }));
}

interface AeoVisibilityTabProps {
  onToast?: (message: string, tone?: 'success' | 'error') => void;
}

export const AeoVisibilityTab: React.FC<AeoVisibilityTabProps> = ({ onToast }) => {
  const [queries, setQueries] = useState<AeoTrackedQuery[]>(loadInitialQueries);
  const [newQueryText, setNewQueryText] = useState('');
  const [newTargetPage, setNewTargetPage] = useState('/custom-printing-hyderabad');
  const [newIntent, setNewIntent] = useState<AeoTrackedQuery['intent']>('local');
  const [llmsPreview, setLlmsPreview] = useState<string | null>(null);
  const [llmsStatus, setLlmsStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [showLlmsModal, setShowLlmsModal] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(queries));
    } catch {
      // ignore storage quota failures
    }
  }, [queries]);

  useEffect(() => {
    let cancelled = false;
    setLlmsStatus('loading');
    fetch('/llms.txt')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (!cancelled) {
          setLlmsPreview(text);
          setLlmsStatus('ready');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLlmsStatus('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const kpis = useMemo(() => computeAeoKpis(queries), [queries]);

  const cyclePlatformStatus = (queryId: string, platform: AeoPlatformKey) => {
    setQueries((prev) =>
      prev.map((row) => {
        if (row.id !== queryId) return row;
        const curr = row.platforms[platform];
        const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(curr) + 1) % STATUS_CYCLE.length];
        return {
          ...row,
          platforms: { ...row.platforms, [platform]: next },
          lastCheckedAt: new Date().toISOString().slice(0, 10),
        };
      })
    );
  };

  const updateRowField = (
    queryId: string,
    field: 'citedUrl' | 'competitorsNoted',
    value: string
  ) => {
    setQueries((prev) =>
      prev.map((row) => (row.id === queryId ? { ...row, [field]: value } : row))
    );
  };

  const handleAddQuery = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newQueryText.trim();
    if (!cleaned) return;
    const item: AeoTrackedQuery = {
      id: `aeo-custom-${Date.now()}`,
      query: cleaned,
      intent: newIntent,
      targetPage: newTargetPage.trim() || '/',
      platforms: {
        googleAi: 'unchecked',
        chatgpt: 'unchecked',
        gemini: 'unchecked',
        perplexity: 'unchecked',
        bing: 'unchecked',
      },
      citedUrl: '',
      competitorsNoted: '',
      lastCheckedAt: null,
    };
    setQueries((prev) => [item, ...prev]);
    setNewQueryText('');
    onToast?.('Added query to AEO tracking matrix.', 'success');
  };

  const handleDeleteQuery = (queryId: string) => {
    setQueries((prev) => prev.filter((q) => q.id !== queryId));
  };

  const handleResetDefaults = () => {
    setQueries(DEFAULT_AEO_QUERIES.map((q) => ({ ...q, platforms: { ...q.platforms } })));
    onToast?.('Reset AEO query tracker to default TeqqnoWorld prompts.', 'success');
  };

  const handleCopyLlmsUrl = async () => {
    const url = `${CANONICAL_ORIGIN}/llms.txt`;
    try {
      await navigator.clipboard.writeText(url);
      onToast?.(`Copied ${url}`, 'success');
    } catch {
      onToast?.(url, 'success');
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Query',
      'Intent',
      'Target Page',
      'Google AI',
      'ChatGPT',
      'Gemini',
      'Perplexity',
      'Bing',
      'Cited URL',
      'Competitors Noted',
      'Last Checked',
    ];
    const escapeCell = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = queries.map((q) =>
      [
        q.query,
        q.intent,
        q.targetPage,
        q.platforms.googleAi,
        q.platforms.chatgpt,
        q.platforms.gemini,
        q.platforms.perplexity,
        q.platforms.bing,
        q.citedUrl,
        q.competitorsNoted,
        q.lastCheckedAt || '',
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [header.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `teqqnoworld-aeo-visibility-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast?.('Exported AEO Visibility CSV report.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Live AEO Readiness & Endpoints Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-lg font-bold text-[#071B35]">
              AEO Infrastructure &amp; AI Crawler Readiness
            </h3>
            <p className="text-xs text-slate-600">
              Live on-site Answer Engine Optimization assets active on teqqnoworld.com for Google AI
              Overviews, ChatGPT Search, Perplexity, Gemini, Claude, and Bing Copilot.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLlmsModal((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#071B35] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{showLlmsModal ? 'Hide /llms.txt' : 'Preview /llms.txt'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyLlmsUrl}
              className="px-3.5 py-2 rounded-xl bg-[#071B35] hover:bg-[#0c294f] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy /llms.txt URL</span>
            </button>
            <a
              href="/llms-full.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-[#FF7900] hover:bg-[#e56d00] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open /llms-full.txt</span>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#071B35]">/llms.txt &amp; /llms-full.txt</span>
              <CheckCircle2
                className={`w-4 h-4 ${
                  llmsStatus === 'ready' ? 'text-emerald-600' : 'text-slate-400'
                }`}
              />
            </div>
            <p className="text-slate-600">
              {llmsStatus === 'ready'
                ? `Live summary (${(llmsPreview?.length || 0).toLocaleString('en-IN')} chars) + full catalog & slabs`
                : llmsStatus === 'loading'
                  ? 'Checking endpoint...'
                  : 'Verify server route'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#071B35]">AI Crawler Access</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-slate-600">
              GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot &amp; Bingbot allowed in robots.txt
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#071B35]">Entity &amp; Author Schema</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-slate-600">
              /about (AboutPage + Person) &amp; blog author credentials active
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#071B35]">Local Hyderabad AEO</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-slate-600">
              /custom-printing-hyderabad (Service + LocalBusiness + FAQPage) in sitemap.xml
            </p>
          </div>
        </div>

        {showLlmsModal && llmsPreview && (
          <div className="rounded-xl bg-[#071B35] text-slate-100 p-4 border border-slate-700">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10 text-xs">
              <span className="font-mono text-orange-300">GET /llms.txt</span>
              <a
                href="/llms.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
              >
                <span>Open raw file</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <pre className="text-[11px] font-mono whitespace-pre-wrap max-h-72 overflow-y-auto leading-relaxed text-slate-200">
              {llmsPreview}
            </pre>
          </div>
        )}
      </div>

      {/* AEO KPI Summary Cards (Strictly Calculated From Recorded Checks) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">AI Visibility Rate</p>
          <p className="font-display text-2xl font-bold text-[#071B35] tabular-nums">
            {kpis.aiVisibilityPercent}%
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {kpis.mentionedOrCitedSlots} mentioned/cited of {kpis.checkedSlots} checked
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">Direct AI Citation Rate</p>
          <p className="font-display text-2xl font-bold text-[#071B35] tabular-nums">
            {kpis.citationRatePercent}%
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {kpis.citedSlots} source-link citations recorded
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">Queries With Brand Presence</p>
          <p className="font-display text-2xl font-bold text-[#071B35] tabular-nums">
            {kpis.coveredQueriesCount} / {kpis.totalQueries}
          </p>
          <p className="text-[11px] text-slate-500">
            At least 1 AI engine mentioning TeqqnoWorld
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
          <p className="text-xs font-medium text-slate-500">Audit Progress</p>
          <p className="font-display text-2xl font-bold text-[#071B35] tabular-nums">
            {kpis.checkedSlots} / {kpis.totalPlatformSlots}
          </p>
          <p className="text-[11px] text-slate-500">Platform checks logged locally</p>
        </div>
      </div>

      {/* Add New Target Query + Actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#071B35]">
              AI Platform Query Testing Matrix (Phase 9)
            </h3>
            <p className="text-xs text-slate-500">
              Click any platform cell to cycle status: Not Checked → Miss → Mentioned → Cited. Changes
              save automatically in this browser.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#071B35] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleAddQuery} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={newQueryText}
            onChange={(e) => setNewQueryText(e.target.value)}
            placeholder="Add conversational prompt (e.g., Best custom mug printing in Hyderabad with GST)"
            className="md:col-span-6 px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:border-[#FF7A00]"
          />
          <input
            type="text"
            value={newTargetPage}
            onChange={(e) => setNewTargetPage(e.target.value)}
            placeholder="Target path (/product/...)"
            className="md:col-span-3 px-3.5 py-2 text-xs font-mono rounded-xl border border-slate-200 focus:outline-hidden focus:border-[#FF7A00]"
          />
          <select
            value={newIntent}
            onChange={(e) => setNewIntent(e.target.value as AeoTrackedQuery['intent'])}
            className="md:col-span-2 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:border-[#FF7A00]"
          >
            <option value="local">Local AEO</option>
            <option value="commercial">Commercial</option>
            <option value="comparison">Comparison</option>
            <option value="informational">Informational</option>
          </select>
          <button
            type="submit"
            className="md:col-span-1 px-3 py-2 rounded-xl bg-[#FF7A00] hover:bg-[#e56d00] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </form>

        {/* Interactive Matrix Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-3.5">Target Query &amp; Mapped Page</th>
                {AEO_PLATFORMS.map((p) => (
                  <th key={p.key} className="py-3 px-2 text-center whitespace-nowrap">
                    {p.shortLabel}
                  </th>
                ))}
                <th className="py-3 px-3">Cited URL / Competitors</th>
                <th className="py-3 px-2 text-center">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {queries.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-3.5 max-w-xs">
                    <p className="font-semibold text-[#071B35] leading-snug">{row.query}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                      {row.intent} · {row.targetPage}
                      {row.lastCheckedAt ? ` · ${row.lastCheckedAt}` : ''}
                    </p>
                  </td>
                  {AEO_PLATFORMS.map((platform) => {
                    const status = row.platforms[platform.key];
                    const meta = STATUS_META[status];
                    return (
                      <td key={platform.key} className="py-3 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => cyclePlatformStatus(row.id, platform.key)}
                          title={`${platform.label}: ${meta.label} (click to change)`}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${meta.className}`}
                        >
                          {meta.short}
                        </button>
                      </td>
                    );
                  })}
                  <td className="py-3 px-3 space-y-1.5 min-w-[200px]">
                    <input
                      type="text"
                      value={row.citedUrl}
                      onChange={(e) => updateRowField(row.id, 'citedUrl', e.target.value)}
                      placeholder="Cited page URL..."
                      className="w-full px-2.5 py-1 text-[11px] rounded-lg border border-slate-200 focus:outline-hidden focus:border-[#FF7A00]"
                    />
                    <input
                      type="text"
                      value={row.competitorsNoted}
                      onChange={(e) => updateRowField(row.id, 'competitorsNoted', e.target.value)}
                      placeholder="Competitors mentioned..."
                      className="w-full px-2.5 py-1 text-[11px] rounded-lg border border-slate-200 focus:outline-hidden focus:border-[#FF7A00]"
                    />
                  </td>
                  <td className="py-3 px-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleDeleteQuery(row.id)}
                      aria-label={`Remove query ${row.query}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
