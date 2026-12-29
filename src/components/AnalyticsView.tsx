import React, { useState } from 'react';
import {
  TrendingUp,
  Smartphone,
  Compass,
  Zap,
  PiggyBank,
  Users,
  BarChart2,
  Search,
  RefreshCw,
  Lock,
  Check,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { DeepLink, SupportedPlatform } from '../types/deepLink';
import { getPlatformName } from '../lib/deepLinkEngine';

interface AnalyticsViewProps {
  links: DeepLink[];
  isPro?: boolean;
  onOpenLinkStats?: (link: DeepLink) => void;
  onRefresh?: () => Promise<void> | void;
  onOpenUpgrade?: (interval?: 'monthly' | 'annual') => void;
  onBackToLinks?: () => void;
}

const PREVIEW_LINKS: DeepLink[] = [
  {
    id: 'preview_1',
    slug: 'offerta-youtube',
    originalUrl: 'https://youtube.com/watch?v=example',
    platform: 'youtube',
    targetMode: 'smart',
    title: 'Nuovo Video YouTube — Recensione Completa',
    description: '',
    folder: 'YouTube',
    project: 'YouTube',
    createdAt: '',
    updatedAt: '',
    clicks: 642,
    stats: {
      iosClicks: 398,
      androidClicks: 210,
      desktopClicks: 34,
      inAppBreaks: { instagram: 360, tiktok: 174, facebook: 38, whatsapp: 52, other: 18 },
      appOpens: 518,
      browserEscapes: 78,
    },
  },
  {
    id: 'preview_2',
    slug: 'amazon-kit-creator',
    originalUrl: 'https://amazon.it/dp/B0EXAMPLE',
    platform: 'amazon',
    targetMode: 'smart',
    title: 'Setup Creator Amazon — Offerta Lampo',
    description: '',
    folder: 'Affiliazioni',
    project: 'Affiliazioni',
    createdAt: '',
    updatedAt: '',
    clicks: 418,
    stats: {
      iosClicks: 265,
      androidClicks: 132,
      desktopClicks: 21,
      inAppBreaks: { instagram: 245, tiktok: 96, facebook: 24, whatsapp: 41, other: 12 },
      appOpens: 326,
      browserEscapes: 58,
    },
  },
  {
    id: 'preview_3',
    slug: 'podcast-spotify',
    originalUrl: 'https://open.spotify.com/episode/example',
    platform: 'spotify',
    targetMode: 'smart',
    title: 'Episodio Podcast — Strategia Social',
    description: '',
    folder: 'Audio',
    project: 'Audio',
    createdAt: '',
    updatedAt: '',
    clicks: 224,
    stats: {
      iosClicks: 148,
      androidClicks: 64,
      desktopClicks: 12,
      inAppBreaks: { instagram: 132, tiktok: 54, facebook: 14, whatsapp: 19, other: 5 },
      appOpens: 181,
      browserEscapes: 26,
    },
  },
];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  links,
  isPro = true,
  onOpenLinkStats,
  onRefresh,
  onOpenUpgrade,
  onBackToLinks,
}) => {
  const [selectedLinkId, setSelectedLinkId] = useState<string>('all');
  const [tableSearch, setTableSearch] = useState<string>('');
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const displayLinks = isPro ? links : PREVIEW_LINKS;

  const handleRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setRefreshing(false), 300);
    }
  };

  const selectedLink = selectedLinkId !== 'all' ? displayLinks.find((l) => l.id === selectedLinkId) : null;
  const activeLinks = selectedLink ? [selectedLink] : displayLinks;

  const totalClicks = activeLinks.reduce((acc, l) => acc + (l.clicks || 0), 0);
  const totalAppOpens = activeLinks.reduce((acc, l) => acc + (l.stats?.appOpens || 0), 0);
  const totalBrowserEscapes = activeLinks.reduce((acc, l) => acc + (l.stats?.browserEscapes || 0), 0);
  const totalIos = activeLinks.reduce((acc, l) => acc + (l.stats?.iosClicks || 0), 0);
  const totalAndroid = activeLinks.reduce((acc, l) => acc + (l.stats?.androidClicks || 0), 0);
  const totalDesktop = activeLinks.reduce((acc, l) => acc + (l.stats?.desktopClicks || 0), 0);

  const trackedClicks = totalIos + totalAndroid + totalDesktop;
  const mobileClicks = totalIos + totalAndroid;
  const osDenominator = trackedClicks > 0 ? trackedClicks : totalClicks;
  const hasLegacyClicksOnly = totalClicks > trackedClicks;

  const instagramClicks = activeLinks.reduce((acc, l) => acc + (l.stats?.inAppBreaks?.instagram || 0), 0);
  const tiktokClicks = activeLinks.reduce((acc, l) => acc + (l.stats?.inAppBreaks?.tiktok || 0), 0);
  const facebookClicks = activeLinks.reduce((acc, l) => acc + (l.stats?.inAppBreaks?.facebook || 0), 0);
  const whatsappClicks = activeLinks.reduce((acc, l) => acc + (l.stats?.inAppBreaks?.whatsapp || 0), 0);
  const otherClicks = activeLinks.reduce((acc, l) => acc + (l.stats?.inAppBreaks?.other || 0), 0);

  const totalInApp = instagramClicks + tiktokClicks + facebookClicks + whatsappClicks + otherClicks;

  const monthlySavings = totalClicks > 5000 ? 99 : totalClicks > 2000 ? 49 : 29;
  const annualSavings = monthlySavings * 12;

  const breakoutRateLabel =
    mobileClicks > 0
      ? `${Math.min(100, Math.round(((totalAppOpens + totalBrowserEscapes) / mobileClicks) * 100))}%`
      : trackedClicks > 0
        ? '100%'
        : totalClicks > 0
          ? '—'
          : '0%';

  const getPlatformBadgeColor = (p: SupportedPlatform) => {
    switch (p) {
      case 'amazon':
        return 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-400/10 border-amber-200 dark:border-amber-400/20';
      case 'youtube':
        return 'text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-400/10 border-red-200 dark:border-red-400/20';
      case 'spotify':
        return 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-400/10 border-emerald-200 dark:border-emerald-400/20';
      case 'instagram':
        return 'text-pink-700 dark:text-pink-400 bg-pink-50 dark:bg-pink-400/10 border-pink-200 dark:border-pink-400/20';
      case 'tiktok':
        return 'text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-400/10 border-cyan-200 dark:border-cyan-400/20';
      default:
        return 'text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-400/10 border-indigo-200 dark:border-indigo-400/20';
    }
  };

  const filteredLinksForTable = displayLinks.filter((l) => {
    const t = (l.title || '').toLowerCase();
    const s = (l.slug || '').toLowerCase();
    const f = (l.folder || l.project || '').toLowerCase();
    const q = tableSearch.toLowerCase();
    return t.includes(q) || s.includes(q) || f.includes(q);
  });

  return (
    <div className="relative">
      <div
        aria-hidden={!isPro}
        className={`space-y-6 transition-all duration-300 ${
          !isPro ? 'blur-md select-none pointer-events-none opacity-80 max-h-[760px] overflow-hidden' : ''
        }`}
      >
      {/* Header with Link Selector Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm transition-colors">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>Statistiche di Traffico e Risparmio</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            Analizza le metriche globali o filtra per un singolo link per visualizzare click, aperture in app native e tasso di bypass da Instagram e TikTok.
          </p>
        </div>

        {/* Link Filter Selector + Savings Badge */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Per-Link Dropdown Selector */}
          <div className="relative">
            <label htmlFor="link-filter-select" className="sr-only">Seleziona Link</label>
            <select
              id="link-filter-select"
              value={selectedLinkId}
              onChange={(e) => setSelectedLinkId(e.target.value)}
              className="py-2 pl-3 pr-8 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 cursor-pointer shadow-xs max-w-xs truncate"
            >
              <option value="all">📊 Tutti i link ({displayLinks.length} totali)</option>
              {displayLinks.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title} ({l.clicks || 0} click)
                </option>
              ))}
            </select>
          </div>

          {onRefresh && (
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-60"
              title="Aggiorna statistiche dal server"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Aggiorna</span>
            </button>
          )}

          {/* Savings Badge */}
          <div className="flex items-center gap-2.5 px-3.5 py-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 rounded-xl">
            <PiggyBank className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <div>
              <div className="text-[9px] uppercase font-bold text-emerald-700 dark:text-emerald-400">Risparmio</div>
              <div className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                ~{annualSavings} € <span className="text-[10px] text-emerald-600 dark:text-emerald-300 font-normal">/ anno</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {hasLegacyClicksOnly && (
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-600 dark:text-slate-400">
          I <span className="font-semibold text-slate-800 dark:text-slate-200">{(totalClicks - trackedClicks).toLocaleString()}</span> click registrati in precedenza includono solo il conteggio totale; da ora in poi ogni nuovo click salva automaticamente dispositivi, sorgenti social e aperture in app.
        </div>
      )}

      {/* Active Link Banner (If single link selected) */}
      {selectedLink && (
        <div className="p-4 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span
              className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded border ${getPlatformBadgeColor(
                selectedLink.platform
              )}`}
            >
              {getPlatformName(selectedLink.platform)}
            </span>
            <div>
              <span className="font-bold text-slate-900 dark:text-white text-sm block">
                {selectedLink.title}
              </span>
              <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                /l/{selectedLink.slug} · Destinazione: {selectedLink.originalUrl}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenLinkStats && (
              <button
                onClick={() => onOpenLinkStats(selectedLink)}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>Scheda Dettagliata Completa</span>
              </button>
            )}
            <button
              onClick={() => setSelectedLinkId('all')}
              className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Mostra Tutti i Link
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {selectedLink ? 'Click di Questo Link' : 'Click Totali Tracciati'}
            </span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {totalClicks.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {selectedLink ? `Slug: /l/${selectedLink.slug}` : `Attraverso ${displayLinks.length} deep link attivi`}
          </p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Aperture in App Nativa</span>
            <Smartphone className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 font-mono tabular-nums">
            {totalAppOpens.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Amazon, YouTube, Spotify, ecc.</p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Bypass su Safari/Chrome</span>
            <Compass className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-cyan-600 dark:text-cyan-400 font-mono tabular-nums">
            {totalBrowserEscapes.toLocaleString()}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Usciti dal webview di Instagram/TikTok</p>
        </div>

        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm transition-colors">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Tasso di Successo Bypass</span>
            <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
            {breakoutRateLabel}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Utenti non persi nel webview</p>
        </div>
      </div>

      {/* Traffic Origin & Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* In-App Browser Sources */}
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 shadow-sm transition-colors">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
            <span>Sorgenti WebView In-App</span>
            <span className="text-xs text-slate-500 font-normal">
              {selectedLink ? 'Origine di questo link' : 'Origine dei clic globali'}
            </span>
          </h3>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300 font-medium">📸 Instagram (Bio, Storie, DM)</span>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {instagramClicks} ({totalInApp > 0 ? Math.round((instagramClicks / totalInApp) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-pink-500 rounded-full"
                  style={{ width: `${totalInApp > 0 ? (instagramClicks / totalInApp) * 100 : 0}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300 font-medium">🎵 TikTok (Bio Link & Video)</span>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {tiktokClicks} ({totalInApp > 0 ? Math.round((tiktokClicks / totalInApp) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-500 rounded-full"
                  style={{ width: `${totalInApp > 0 ? (tiktokClicks / totalInApp) * 100 : 0}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300 font-medium">📘 Facebook Mobile</span>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {facebookClicks} ({totalInApp > 0 ? Math.round((facebookClicks / totalInApp) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full"
                  style={{ width: `${totalInApp > 0 ? (facebookClicks / totalInApp) * 100 : 0}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300 font-medium">💬 WhatsApp Web/App</span>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {whatsappClicks} ({totalInApp > 0 ? Math.round((whatsappClicks / totalInApp) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${totalInApp > 0 ? (whatsappClicks / totalInApp) * 100 : 0}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300 font-medium">🌐 Altri Webview</span>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {otherClicks} ({totalInApp > 0 ? Math.round((otherClicks / totalInApp) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-400 rounded-full"
                  style={{ width: `${totalInApp > 0 ? (otherClicks / totalInApp) * 100 : 0}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Operating Systems */}
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 shadow-sm transition-colors">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
            <span>Sistemi Operativi</span>
            <span className="text-xs text-slate-500 font-normal">Dispositivi utenti</span>
          </h3>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300 font-medium flex items-center gap-1.5">
                  🍏 Apple iOS (iPhone / iPad)
                </span>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {totalIos} ({osDenominator > 0 ? Math.round((totalIos / osDenominator) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full"
                  style={{ width: `${osDenominator > 0 ? (totalIos / osDenominator) * 100 : 0}%` }}
                ></div>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Apre URL Schemes nativi o attiva il redirect intelligente verso Safari.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300 font-medium flex items-center gap-1.5">
                  🤖 Google Android
                </span>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {totalAndroid} ({osDenominator > 0 ? Math.round((totalAndroid / osDenominator) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${osDenominator > 0 ? (totalAndroid / osDenominator) * 100 : 0}%` }}
                ></div>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Esegue Intent Chrome automatico: 0 clic per uscire dal webview!
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-700 dark:text-slate-300 font-medium">💻 Desktop / Mac / PC</span>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {totalDesktop} ({osDenominator > 0 ? Math.round((totalDesktop / osDenominator) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 dark:bg-slate-950 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-400 dark:bg-slate-600 rounded-full"
                  style={{ width: `${osDenominator > 0 ? (totalDesktop / osDenominator) * 100 : 0}%` }}
                ></div>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Reindirizzamento HTTP 302 istantaneo a piena velocità.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Link Breakdown Table (Statistiche per ogni singolo link) */}
      <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-4 shadow-sm transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-indigo-500" />
              <span>Statistiche Dettagliate per Singolo Link</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Clicca su un link per visualizzare l'analisi completa di click, app nativa, iOS, Android e social.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cerca link o cartella..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 font-semibold">Link & Piattaforma</th>
                <th className="py-2.5 px-3 font-semibold text-right">Click Totali</th>
                <th className="py-2.5 px-3 font-semibold text-right">App Nativa</th>
                <th className="py-2.5 px-3 font-semibold text-right">Bypass Webview</th>
                <th className="py-2.5 px-3 font-semibold text-right">Tasso Bypass</th>
                <th className="py-2.5 px-3 font-semibold text-center">Azione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredLinksForTable.map((l) => {
                const lClicks = l.clicks || 0;
                const lAppOpens = l.stats?.appOpens || 0;
                const lBrowserEscapes = l.stats?.browserEscapes || 0;
                const lMobile = (l.stats?.iosClicks || 0) + (l.stats?.androidClicks || 0);
                const lTracked = lMobile + (l.stats?.desktopClicks || 0);
                const lBreakoutLabel =
                  lMobile > 0
                    ? `${Math.min(100, Math.round(((lAppOpens + lBrowserEscapes) / lMobile) * 100))}%`
                    : lTracked > 0
                      ? '100%'
                      : lClicks > 0
                        ? '—'
                        : '0%';
                const lFolder = l.folder || l.project;

                return (
                  <tr
                    key={l.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0 ${getPlatformBadgeColor(
                            l.platform
                          )}`}
                        >
                          {getPlatformName(l.platform)}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate max-w-xs">
                            {l.title}
                          </div>
                          <div className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 truncate max-w-xs">
                            /l/{l.slug}
                            {lFolder && (
                              <span className="text-slate-400 font-sans ml-1.5">
                                · 📁 {lFolder}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                      {lClicks.toLocaleString()}
                    </td>

                    <td className="py-3 px-3 text-right font-mono tabular-nums text-indigo-600 dark:text-indigo-400 font-medium">
                      {lAppOpens.toLocaleString()}
                    </td>

                    <td className="py-3 px-3 text-right font-mono tabular-nums text-cyan-600 dark:text-cyan-400 font-medium">
                      {lBrowserEscapes.toLocaleString()}
                    </td>

                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      <span className="inline-block px-2 py-0.5 rounded-md font-semibold text-[11px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                        {lBreakoutLabel}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => {
                          if (onOpenLinkStats) {
                            onOpenLinkStats(l);
                          } else {
                            setSelectedLinkId(l.id);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 transition-colors cursor-pointer"
                        title="Vedi scheda statistiche del link"
                      >
                        <BarChart2 className="w-3.5 h-3.5" />
                        <span>Vedi Statistiche</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      </div>

      {/* PRO-only Paywall Overlay when user is on Free plan */}
      {!isPro && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="analytics-pro-gate-title"
          className="fixed inset-0 sm:absolute sm:inset-0 z-30 flex items-center justify-center p-4 sm:p-6 bg-slate-950/35 dark:bg-slate-950/55 backdrop-blur-[2px] rounded-2xl"
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-3xl shadow-2xl shadow-slate-900/20 dark:shadow-black/60 p-6 sm:p-8 space-y-6">
            {/* Emblem & Heading */}
            <div className="text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-amber-500 text-white flex items-center justify-center shadow-lg shadow-fuchsia-500/25">
                <Lock className="w-6 h-6" />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-fuchsia-600 dark:text-fuchsia-400">
                  Funzione Esclusiva Piano PRO
                </p>
                <h2
                  id="analytics-pro-gate-title"
                  className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight"
                >
                  Sblocca Statistiche &amp; Analytics Complete
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
                  Nel piano Free puoi gestire fino a <strong className="text-slate-900 dark:text-white">3 link attivi</strong>. Passa a <strong className="text-slate-900 dark:text-white">SmartJump PRO</strong> per scoprire da dove arrivano i tuoi click e rimuovere ogni limite.
                </p>
              </div>
            </div>

            {/* Feature Checklist */}
            <ul className="space-y-2.5 bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900 dark:text-white">Sorgenti social in tempo reale:</strong> Instagram, TikTok, Facebook e WhatsApp
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900 dark:text-white">Dispositivi &amp; App Native:</strong> iOS, Android, Desktop e tasso di bypass WebView
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900 dark:text-white">Scheda dettagliata per ogni link</strong> con filtro istantaneo
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-900 dark:text-white">Deep Link illimitati</strong> (invece di 3 del piano Free)
                </span>
              </li>
            </ul>

            {/* Pricing Note + Actions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs px-1 text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Attivazione immediata con Stripe o PayPal
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                  10 €/mese · 100 €/anno
                </span>
              </div>

              <button
                type="button"
                onClick={() => onOpenUpgrade?.('annual')}
                className="w-full min-h-[48px] px-5 py-3 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:opacity-95 text-white font-bold text-sm rounded-2xl shadow-lg shadow-fuchsia-500/25 flex items-center justify-center gap-2 transition-all hover:scale-[1.01] cursor-pointer"
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>Attiva Piano PRO — Sblocca le Analytics</span>
              </button>

              {onBackToLinks && (
                <button
                  type="button"
                  onClick={onBackToLinks}
                  className="w-full min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Torna ai tuoi Deep Link</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
