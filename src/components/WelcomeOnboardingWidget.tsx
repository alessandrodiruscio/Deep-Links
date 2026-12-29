import React from 'react';
import {
  Sparkles,
  Link2,
  FolderPlus,
  QrCode,
  BarChart2,
  CheckCircle2,
  ArrowRight,
  X,
  Lock,
} from 'lucide-react';
import { UserProfile } from '../types/deepLink';

interface WelcomeOnboardingWidgetProps {
  user: UserProfile;
  linkCount: number;
  folderCount: number;
  hasNotes: boolean;
  isPro: boolean;
  onCreateFirstLink: () => void;
  onOpenAnalytics: () => void;
  onOpenFirstQr?: () => void;
  onDismiss: () => void;
}

export const WelcomeOnboardingWidget: React.FC<WelcomeOnboardingWidgetProps> = ({
  user,
  linkCount,
  folderCount,
  hasNotes,
  isPro,
  onCreateFirstLink,
  onOpenAnalytics,
  onOpenFirstQr,
  onDismiss,
}) => {
  const firstName = (user.name || user.email.split('@')[0] || 'Creator').trim().split(' ')[0];
  const step1Done = linkCount > 0;
  const step2Done = folderCount > 0 || hasNotes;
  const step3Done = isPro && linkCount > 0;

  const completedCount = [step1Done, step2Done, step3Done].filter(Boolean).length;

  return (
    <section
      aria-label="Guida rapida di benvenuto"
      className="mb-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition-colors"
    >
      {/* Top Bar */}
      <div className="px-5 py-4 bg-gradient-to-r from-violet-50/90 via-fuchsia-50/45 to-amber-50/40 dark:from-violet-950/45 dark:via-slate-900 dark:to-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-violet-600/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
              Benvenuto su SmartJump, {firstName}!
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Ecco cosa puoi fare subito per trasformare i tuoi link social in aperture dirette in app.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-semibold tabular-nums text-violet-700 dark:text-violet-300">
              {completedCount}/3 passi
            </span>
            <div className="w-20 h-1.5 bg-slate-200/90 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-600 to-fuchsia-500 rounded-full transition-all duration-300"
                style={{ width: `${Math.max(12, Math.round((completedCount / 3) * 100))}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-white/80 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            title="Nascondi guida rapida"
            aria-label="Nascondi guida rapida"
          >
            <span className="hidden sm:inline">Nascondi</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3 Actionable Cards */}
      <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Step 1: Create first deep link */}
        <button
          type="button"
          onClick={onCreateFirstLink}
          className={`group text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
            step1Done
              ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/90 dark:border-emerald-800/40'
              : 'bg-slate-50/80 hover:bg-violet-50/70 dark:bg-slate-950/50 dark:hover:bg-violet-950/30 border-slate-200/80 hover:border-violet-300 dark:border-slate-800 dark:hover:border-violet-500/40'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  step1Done
                    ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    : 'bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300'
                }`}
              >
                {step1Done ? <CheckCircle2 className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {step1Done ? 'Completato' : 'Passo 1'}
              </span>
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Crea il tuo primo Deep Link
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Incolla un link YouTube, Amazon, Spotify o del tuo sito: SmartJump bypassa automaticamente i browser di Instagram e TikTok.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300 group-hover:translate-x-0.5 transition-transform">
            <span>{step1Done ? 'Crea un altro link' : 'Crea ora il primo link'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </button>

        {/* Step 2: Folders & Coupon Notes */}
        <button
          type="button"
          onClick={onCreateFirstLink}
          className={`group text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
            step2Done
              ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/90 dark:border-emerald-800/40'
              : 'bg-slate-50/80 hover:bg-amber-50/60 dark:bg-slate-950/50 dark:hover:bg-amber-950/25 border-slate-200/80 hover:border-amber-300 dark:border-slate-800 dark:hover:border-amber-500/40'
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  step2Done
                    ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                }`}
              >
                {step2Done ? <CheckCircle2 className="w-4 h-4" /> : <FolderPlus className="w-4 h-4" />}
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {step2Done ? 'Completato' : 'Passo 2'}
              </span>
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Organizza in cartelle e note
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Dividi i link per campagna o cliente e salva codici sconto e appunti sempre visibili con copia rapida in 1 clic.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 group-hover:translate-x-0.5 transition-transform">
            <span>Aggiungi link con cartella</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </button>

        {/* Step 3: QR Code & PRO Analytics */}
        <button
          type="button"
          onClick={linkCount > 0 && onOpenFirstQr && !isPro ? onOpenFirstQr : onOpenAnalytics}
          className="group text-left p-4 rounded-xl border bg-slate-50/80 hover:bg-fuchsia-50/60 dark:bg-slate-950/50 dark:hover:bg-fuchsia-950/25 border-slate-200/80 hover:border-fuchsia-300 dark:border-slate-800 dark:hover:border-fuchsia-500/40 transition-all cursor-pointer flex flex-col justify-between gap-3"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-lg bg-fuchsia-100 dark:bg-fuchsia-500/20 text-fuchsia-700 dark:text-fuchsia-300 flex items-center justify-center">
                {isPro ? <BarChart2 className="w-4 h-4" /> : linkCount > 0 ? <QrCode className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isPro ? 'Piano PRO' : 'Passo 3'}
              </span>
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                {isPro ? 'Monitora le tue Analytics' : 'QR Code & Analytics PRO'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {isPro
                  ? 'Controlla click, aperture in app nativa, dispositivi iOS/Android e traffico da Instagram e TikTok.'
                  : 'Scarica QR Code per ogni link (fino a 3 nel piano Free) o passa a PRO per link illimitati e statistiche complete.'}
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-fuchsia-700 dark:text-fuchsia-300 group-hover:translate-x-0.5 transition-transform">
            <span>
              {isPro
                ? 'Apri Statistiche & Click'
                : linkCount > 0 && onOpenFirstQr
                  ? 'Apri QR Code del primo link'
                  : 'Scopri le Analytics PRO'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </button>
      </div>
    </section>
  );
};
