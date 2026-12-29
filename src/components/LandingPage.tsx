import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Zap,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Sliders,
  DollarSign,
  ShieldCheck,
  Flame,
  MousePointerClick,
  Smartphone,
  RefreshCw,
  Copy,
  Sparkles,
  Link2,
  TrendingUp,
  Globe,
  Share2,
  Lock,
  Fingerprint,
  XCircle,
  ChevronRight
} from 'lucide-react';
import { UserProfile } from '../types/deepLink';

interface LandingPageProps {
  onGoToDashboard: () => void;
  onOpenCreateModal: () => void;
  onOpenAuth: () => void;
  onOpenUpgrade: (interval?: 'monthly' | 'annual') => void;
  currentUser: UserProfile | null;
}

// Official full brand logos matching openup.to (real icon + full wordmark)
interface CarouselBrand {
  name: string;
  lightSrc: string;
  darkSrc: string;
}

const CAROUSEL_BRANDS: CarouselBrand[] = [
  {
    name: 'Instagram',
    lightSrc: '/assets/brands/instagram.webp',
    darkSrc: '/assets/brands/instagram-dark.webp',
  },
  {
    name: 'Twitch',
    lightSrc: '/assets/brands/twitch.webp',
    darkSrc: '/assets/brands/twitch.webp',
  },
  {
    name: 'Amazon',
    lightSrc: '/assets/brands/amazon.webp',
    darkSrc: '/assets/brands/amazon-dark.webp',
  },
  {
    name: 'YouTube',
    lightSrc: '/assets/brands/youtube.webp',
    darkSrc: '/assets/brands/youtube-dark.webp',
  },
  {
    name: 'Spotify',
    lightSrc: '/assets/brands/spotify.webp',
    darkSrc: '/assets/brands/spotify.webp',
  },
  {
    name: 'Google',
    lightSrc: '/assets/brands/google.webp',
    darkSrc: '/assets/brands/google.webp',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onGoToDashboard,
  onOpenCreateModal,
  onOpenAuth,
  onOpenUpgrade,
  currentUser,
}) => {
  // Interactive Quick Demo input (openup.to hero signature)
  const [demoUrl, setDemoUrl] = useState<string>('https://amazon.it/dp/B0CX23V6PT');

  // ROI Calculator state (openup.to / taap.it style)
  const [monthlyClicks, setMonthlyClicks] = useState<number>(5000);
  const [avgOrderValue, setAvgOrderValue] = useState<number>(35); // in €

  // FAQ state
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');

  const isPro = currentUser?.plan === 'pro';

  // Calculator calculations
  const trafficLostPercent = 65; // ~65% of traffic lost in in-app browser
  const lostClicks = Math.round((monthlyClicks * trafficLostPercent) / 100);
  const estimatedConversionRate = 0.038; // 3.8% conversion in native app vs 0.8% in in-app
  const recoveredSales = Math.round(lostClicks * estimatedConversionRate);
  const recoveredRevenue = recoveredSales * avgOrderValue;

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser) {
      onOpenCreateModal();
    } else {
      onOpenAuth();
    }
  };

  const faqs = [
    {
      q: "Cos'è la 'Trappola del Browser In-App' di Instagram?",
      a: "Quando un tuo follower clicca su un link nella tua Bio o nelle Storie di Instagram, non si apre il browser di sistema o l'app nativa, ma un visualizzatore interno isolato (WebView). In questo ambiente l'utente NON è autenticato sui suoi account (come Amazon, YouTube o Spotify), non ha Apple Pay o Google Pay e deve digitare password lunghe e complesse. Oltre il 70% degli utenti abbandona all'istante senza comprare o iscriversi."
    },
    {
      q: "Come funziona la tecnologia di smartjump?",
      a: "smartjump rileva istantaneamente il sistema operativo (iOS di Apple o Android) e l'app di provenienza in meno di 200 millisecondi. Tramite protocolli ufficiali di Universal Links e Android Intent, forza lo smartphone ad aprire direttamente l'app nativa ufficiale già installata sul dispositivo, dove l'utente è già loggato e conclude l'acquisto con 1-Click Buy o Apple Pay."
    },
    {
      q: "Cosa succede se il follower non ha l'app installata sul telefono?",
      a: "Nessun errore! smartjump adotta uno Smart Fallback intelligente: se l'app non è presente, forza l'uscita dalla WebView aprendo Safari su iPhone o Chrome su Android, dove l'utente ritrova le sue password memorizzate e il portachiavi iCloud."
    },
    {
      q: "I cookie di affiliazione Amazon Associates e i parametri UTM sono salvi?",
      a: "Sì, al 100%. smartjump trasferisce e preserva integralmente ogni parametro UTM, query string e tag di affiliazione (come tag=tuoid-21 per Amazon). Tutte le commissioni vengono regolarmente accreditate sul tuo conto affiliato."
    },
    {
      q: "È conforme alle regole e alle norme di Meta e Amazon?",
      a: "Assolutamente sì. smartjump si basa sugli standard ufficiali di Apple (Universal Links) e Google (App Links), raccomandati per il routing nativo mobile. Non effettua alcun exploit o scraping e rispetta al 100% le linee guida di Meta e Amazon Associates."
    },
    {
      q: "Posso utilizzare il mio Dominio Personalizzato (es. link.miosito.it)?",
      a: "Certamente! Nel Piano PRO puoi collegare il tuo dominio o sottodominio aziendale (es. go.iltuonome.it o link.brand.com) con un semplice CNAME DNS, garantendo la massima credibilità e CTR tra i tuoi follower."
    },
    {
      q: "Come avviene l'attivazione del Piano PRO tramite SamCart?",
      a: "L'attivazione è istantanea e completamente automatica: completando il pagamento su SamCart, il webhook ufficiale aggiorna il tuo account sbloccando subito link illimitati e tutte le funzioni avanzate, senza alcuna attesa."
    },
    {
      q: "Qual è la differenza esatta tra il Piano Free e il Piano PRO?",
      a: "Il Piano Free è gratuito per sempre e consente di gestire fino a 3 deep link con bypass completo e redirect nativo. Il Piano PRO sblocca deep link illimitati, la dashboard completa di Statistiche & Analytics (dispositivi, sorgenti social e tasso di bypass), traffico illimitato e supporto prioritario."
    }
  ];

  return (
    <div className="space-y-24 pb-20 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* =========================================================================
          HERO SECTION (openup.to aesthetic with Instagram colors)
         ========================================================================= */}
      <section className="relative w-full overflow-hidden pt-12 sm:pt-16 pb-8 border-b border-slate-200/60 dark:border-slate-800/60">
        {/* Full-bleed & Full-height Instagram Gradient Background */}
        <div className="absolute inset-0 w-full h-full pointer-events-none select-none overflow-hidden">
          {/* Subtle vertical gradient wash covering entire height and width */}
          <div className="absolute inset-0 w-full h-full bg-gradient-to-b from-[#833ab4]/15 via-[#fd1d1d]/[0.08] via-[#fcb045]/[0.05] to-transparent dark:from-[#833ab4]/25 dark:via-[#fd1d1d]/12 dark:via-[#fcb045]/[0.08] dark:to-transparent" />
          
          {/* Massive radial aura across the top and entire width */}
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[140vw] max-w-[1900px] h-[550px] bg-gradient-to-tr from-[#833ab4]/30 via-[#e1306c]/25 via-[#fd1d1d]/20 to-[#fcb045]/25 blur-[120px] rounded-full pointer-events-none" />
          
          {/* Left ambient glow */}
          <div className="absolute top-0 left-0 w-3/5 h-full max-h-[600px] bg-gradient-to-br from-[#833ab4]/20 via-[#e1306c]/15 to-transparent blur-[100px] pointer-events-none" />
          
          {/* Right ambient glow */}
          <div className="absolute top-0 right-0 w-3/5 h-full max-h-[600px] bg-gradient-to-bl from-[#fd1d1d]/18 via-[#fcb045]/16 to-transparent blur-[100px] pointer-events-none" />
        </div>

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
          {/* Eyebrow badge (openup.to style) */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-pink-50 dark:bg-pink-950/40 border border-pink-200 dark:border-pink-500/30 text-pink-700 dark:text-pink-300 text-xs font-semibold uppercase tracking-wider shadow-sm">
            <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse" />
            <span>Smart Deep Linking per Instagram & Social</span>
          </div>

          {/* Main Title with Instagram Gradient */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black text-slate-900 dark:text-white tracking-tight leading-[1.08]">
            Fai aprire i tuoi link{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#833ab4] via-[#e1306c] to-[#fd1d1d]">
              direttamente nell'App
            </span>{' '}
            invece che nel browser di Instagram.
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Bypassa il mini-browser interno che uccide le conversioni. Fai atterrare i tuoi follower direttamente su{' '}
            <strong className="text-slate-900 dark:text-white">Amazon, YouTube, Spotify e TikTok</strong> dove sono già loggati con{' '}
            <strong className="text-slate-900 dark:text-white">Apple Pay e 1-Click Buy</strong>.
          </p>

          {/* Interactive URL Generator Bar (openup.to signature) */}
          <div className="max-w-2xl mx-auto pt-2">
            <form
              onSubmit={handleHeroSubmit}
              className="p-2 sm:p-2.5 bg-white dark:bg-slate-900 border-2 border-pink-200 dark:border-pink-500/30 rounded-2xl shadow-xl shadow-pink-500/10 flex flex-col sm:flex-row items-center gap-2"
            >
              <div className="flex items-center gap-2.5 px-3 w-full text-slate-400">
                <Link2 className="w-5 h-5 text-pink-500 shrink-0" />
                <input
                  type="url"
                  required
                  value={demoUrl}
                  onChange={(e) => setDemoUrl(e.target.value)}
                  placeholder="Incolla qui qualsiasi link (Amazon, YouTube, Spotify...)"
                  className="w-full bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:opacity-95 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-pink-500/25 transition-all hover:scale-[1.02] flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer shrink-0"
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>Crea Deep Link Gratis</span>
              </button>
            </form>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 text-center">
              Prova subito: incolla qualsiasi link e scopri l'apertura istantanea in-app.
            </p>
          </div>

          {/* Social Proof Mini Badges */}
          <div className="pt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <Check className="w-3.5 h-3.5 text-pink-600 dark:text-pink-400" /> Nessuna carta di credito richiesta
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <Check className="w-3.5 h-3.5 text-pink-600 dark:text-pink-400" /> +310% conversioni medie
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <Check className="w-3.5 h-3.5 text-pink-600 dark:text-pink-400" /> Cookie di affiliazione 100% protetti
            </span>
          </div>
        </div>

        {/* =========================================================================
            CONTINUOUS INFINITE MOVING LOGO CAROUSEL (openup.to style: 1 single row of full brand logos)
           ========================================================================= */}
        <div className="mt-14 relative w-full overflow-hidden py-4">
          <p className="text-center text-xs sm:text-sm font-medium tracking-wide text-slate-500 dark:text-slate-400 mb-6">
            Work with your favourite app
          </p>

          <div className="relative w-full overflow-hidden">
            {/* Edge gradient masks */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-24 sm:w-40 bg-gradient-to-r from-slate-50 via-slate-50/80 to-transparent dark:from-slate-950 dark:via-slate-950/80 z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-24 sm:w-40 bg-gradient-to-l from-slate-50 via-slate-50/80 to-transparent dark:from-slate-950 dark:via-slate-950/80 z-10" />

            {/* Single Continuous Track: Moving left */}
            <div className="flex overflow-hidden py-3 select-none">
              <div className="animate-marquee flex items-center">
                {/* Half 1 */}
              <div className="flex items-center gap-14 sm:gap-20 pr-14 sm:pr-20 shrink-0">
                {[...CAROUSEL_BRANDS, ...CAROUSEL_BRANDS].map((brand, i) => (
                  <div
                    key={`brand-a-${i}`}
                    title={brand.name}
                    className="flex items-center justify-center shrink-0 opacity-80 hover:opacity-100 transition-all duration-200 hover:scale-105 cursor-default"
                  >
                    {brand.lightSrc === brand.darkSrc ? (
                      <img
                        src={brand.lightSrc}
                        alt={`${brand.name} logo`}
                        className="h-7 sm:h-8 w-auto max-w-[160px] object-contain select-none pointer-events-none"
                        loading="lazy"
                      />
                    ) : (
                      <>
                        <img
                          src={brand.lightSrc}
                          alt={`${brand.name} logo`}
                          className="h-7 sm:h-8 w-auto max-w-[160px] object-contain select-none pointer-events-none dark:hidden"
                          loading="lazy"
                        />
                        <img
                          src={brand.darkSrc}
                          alt={`${brand.name} logo`}
                          className="h-7 sm:h-8 w-auto max-w-[160px] object-contain select-none pointer-events-none hidden dark:block"
                          loading="lazy"
                        />
                      </>
                    )}
                  </div>
                ))}
              </div>
              {/* Half 2 (exact duplicate for infinite smooth loop) */}
              <div className="flex items-center gap-14 sm:gap-20 pr-14 sm:pr-20 shrink-0">
                {[...CAROUSEL_BRANDS, ...CAROUSEL_BRANDS].map((brand, i) => (
                  <div
                    key={`brand-b-${i}`}
                    title={brand.name}
                    className="flex items-center justify-center shrink-0 opacity-80 hover:opacity-100 transition-all duration-200 hover:scale-105 cursor-default"
                  >
                    {brand.lightSrc === brand.darkSrc ? (
                      <img
                        src={brand.lightSrc}
                        alt={`${brand.name} logo`}
                        className="h-7 sm:h-8 w-auto max-w-[160px] object-contain select-none pointer-events-none"
                        loading="lazy"
                      />
                    ) : (
                      <>
                        <img
                          src={brand.lightSrc}
                          alt={`${brand.name} logo`}
                          className="h-7 sm:h-8 w-auto max-w-[160px] object-contain select-none pointer-events-none dark:hidden"
                          loading="lazy"
                        />
                        <img
                          src={brand.darkSrc}
                          alt={`${brand.name} logo`}
                          className="h-7 sm:h-8 w-auto max-w-[160px] object-contain select-none pointer-events-none hidden dark:block"
                          loading="lazy"
                        />
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      </section>

      {/* Subsequent Landing Page Sections Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-24">
        {/* =========================================================================
            BEFORE VS AFTER INTERACTIVE COMPARISON (openup.to Dual Phone Showcase)
           ========================================================================= */}
        <section className="max-w-5xl mx-auto space-y-10 scroll-mt-24">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Il Problema del Browser di Instagram</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
            Perché i Link Tradizionali Falliscono
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Guarda la differenza tra cosa vede il tuo follower quando tocca un link normale vs quando utilizzi un Deep Link di smartjump:
          </p>

        </div>

        {/* Dual Video Showcase - OpenUp style full width, no padding, no borders, no titles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-start">
          {/* VIDEO 1: SENZA SMARTJUMP */}
          <div className="relative w-full aspect-square rounded-3xl bg-black overflow-hidden shadow-xl">
            <iframe
              src="https://livid.com/embed/_a4pId0bN56F?autoplay=1&loop=1&muted=1&background=1"
              title="Senza smartjump"
              className="w-full h-full border-0 select-none bg-black"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              loading="eager"
            />

            {/* Absolute Shield: strictly prevents clicking play, pause, or seeking */}
            <div
              className="absolute inset-0 z-10 cursor-default select-none pointer-events-auto"
              aria-hidden="true"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onContextMenu={(e) => e.preventDefault()}
            />
          </div>

          {/* VIDEO 2: CON SMARTJUMP */}
          <div className="relative w-full aspect-square rounded-3xl bg-black overflow-hidden shadow-xl">
            <iframe
              src="https://livid.com/embed/ciMQbnr6TMg-?autoplay=1&loop=1&muted=1&background=1"
              title="Con smartjump"
              className="w-full h-full border-0 select-none bg-black"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              loading="eager"
            />

            {/* Absolute Shield: strictly prevents clicking play, pause, or seeking */}
            <div
              className="absolute inset-0 z-10 cursor-default select-none pointer-events-auto"
              aria-hidden="true"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onContextMenu={(e) => e.preventDefault()}
            />
          </div>
        </div>
      </section>

      {/* =========================================================================
          PERCHÉ USARE SMARTJUMP: LA PSICOLOGIA DELLE CONVERSIONI FUORI DAL BROWSER IN-APP
         ========================================================================= */}
      <section className="max-w-5xl mx-auto space-y-12 scroll-mt-24">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold tracking-wide shadow-sm">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>La Psicologia delle Conversioni Mobile</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
            Perché le persone agiscono solo{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500">
              fuori dal browser dell'app
            </span>
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Quando un follower tocca il tuo link, la differenza tra un acquisto completato e un carrello abbandonato
            dipende dall'ambiente in cui atterra. Ecco la verità dietro i numeri:
          </p>
        </div>

        {/* The Concrete Comparison: In-App Browser vs Native App via SmartJump */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
          {/* Card 1: Nel Browser Interno (Cosa succede senza SmartJump) */}
          <div className="p-7 sm:p-8 rounded-3xl bg-gradient-to-b from-red-50/70 to-red-100/30 dark:from-red-950/20 dark:to-slate-900 border-2 border-red-200 dark:border-red-900/40 space-y-6 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 text-xs font-bold uppercase tracking-wider">
                <XCircle className="w-4 h-4 text-red-500" />
                Browser Interno di Instagram
              </span>
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                Tasso di abbandono: ~68%
              </span>
            </div>

            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                  ✕
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">Utente anonimo e disconnesso</strong>
                  L'utente atterra in una finestra isolata (WebView). Non ha le password salvate, non c'è il portachiavi iCloud e deve digitare credenziali complesse con 2FA.
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                  ✕
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">Nessun Apple Pay o 1-Click Buy</strong>
                  I metodi di pagamento biometrici sono disattivati. Chi è sul divano non si alza per prendere la carta di credito e copiare 16 cifre: chiude il link e dimentica l'acquisto.
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                  ✕
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">Iscrizioni e Follow bloccati</strong>
                  Su YouTube, Spotify o Twitch, per iscriversi o seguire il tuo canale l'utente deve effettuare il login a Google o Spotify: oltre l'85% rinuncia immediatamente.
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-950/50 border border-red-200/80 dark:border-red-900/30 text-xs text-red-700 dark:text-red-300 font-medium flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
              <span>Risultato: perdi fino al 70% delle commissioni e dei follower generati.</span>
            </div>
          </div>

          {/* Card 2: Con SmartJump nell'App Nativa */}
          <div className="p-7 sm:p-8 rounded-3xl bg-gradient-to-b from-emerald-50/70 via-white to-emerald-50/40 dark:from-emerald-950/25 dark:via-slate-900 dark:to-slate-900 border-2 border-emerald-400/80 dark:border-emerald-500/50 space-y-6 shadow-xl shadow-emerald-500/5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 text-xs font-bold uppercase tracking-wider">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                App Ufficiale con SmartJump
              </span>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 fill-current" /> +310% Conversioni
              </span>
            </div>

            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                  ✓
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">Account già attivo e sincronizzato</strong>
                  Il link atterra direttamente nell'app ufficiale (Amazon, Spotify, YouTube). L'utente è già loggato: zero password, zero attese, carrello e cronologia pronti all'uso.
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                  ✓
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">Pagamento istantaneo con Face ID & 1-Click</strong>
                  Acquisto con 1-Click Buy o Apple Pay in 2 secondi netti. Confermando con il riconoscimento facciale, il tasso di chiusura dell'ordine schizza alle stelle.
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                  ✓
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">1 Tocco per Follow, Iscrizione e Like</strong>
                  Un semplice tocco basta per iscriversi al canale YouTube, aggiungere il brano a Spotify o seguire il profilo, attivando l'algoritmo e le notifiche push native.
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300/80 dark:border-emerald-600/40 text-xs text-emerald-800 dark:text-emerald-200 font-semibold flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>Risultato: massimizzi ogni singolo click, trasformando follower passivi in clienti paganti.</span>
            </div>
          </div>
        </div>

        {/* 4 Psychological Pillars Grid */}
        <div className="space-y-4 pt-2">
          <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white text-center">
            I 4 motivi psicologici per cui l'utente conclude l'azione solo nell'app nativa
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 text-center max-w-xl mx-auto">
            La scienza comportamentale dell'acquisto su smartphone: cosa guida le decisioni dei tuoi visitatori.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-4">
            {/* Pillar 1 */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 hover:border-pink-300 dark:hover:border-pink-500/40 transition-all shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-base text-slate-900 dark:text-white">Zero Barriera Password</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Il 68% degli utenti abbandona all'istante quando incontra una schermata di login. Con smartjump non viene mai richiesta alcuna password.
              </p>
            </div>

            {/* Pillar 2 */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 hover:border-pink-300 dark:hover:border-pink-500/40 transition-all shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-pink-100 dark:bg-pink-950/60 text-pink-600 dark:text-pink-400 flex items-center justify-center">
                <Fingerprint className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-base text-slate-900 dark:text-white">Checkout Biometrico</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Face ID e Apple Pay riducono l'attrito decisionale a zero. L'acquisto d'impulso avviene senza dover digitare numeri di carta o codici OTP.
              </p>
            </div>

            {/* Pillar 3 */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 hover:border-pink-300 dark:hover:border-pink-500/40 transition-all shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-base text-slate-900 dark:text-white">Fiducia & Sicurezza</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                I consumatori diffidano dall'inserire dati dentro browser sconosciuti incorporati nei social. L'app ufficiale garantisce massima credibilità.
              </p>
            </div>

            {/* Pillar 4 */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 hover:border-pink-300 dark:hover:border-pink-500/40 transition-all shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-base text-slate-900 dark:text-white">Cookie & Tracciamento</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                I cookie di affiliazione (come Amazon Associates) sopravvivono e tracciano l'acquisto fino a 24 ore, garantendoti il 100% delle provvigioni.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          HOW IT WORKS (3 STEPS UNDER 30 SECONDS - openup.to screenshot style)
         ========================================================================= */}
      <section className="max-w-5xl mx-auto space-y-12 scroll-mt-24">
        {/* Header matching screenshot */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center px-4 py-1.5 rounded-full border border-blue-400/80 bg-blue-50/60 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-xs font-semibold tracking-wide">
            How It Works
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight max-w-3xl mx-auto leading-[1.12]">
            Come funziona il generatore di deep link smartjump?
          </h2>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 font-normal">
            Tre passaggi, meno di 30 secondi.
          </p>
        </div>

        {/* 3 Step Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-7 items-stretch">
          {/* STEP 1: Paste any URL */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-[28px] p-7 sm:p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.25)] relative overflow-hidden min-h-[460px]">
            <div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Incolla qualsiasi URL
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed mt-2">
                Un video YouTube, traccia Spotify, prodotto Amazon, profilo Instagram, video TikTok o album Apple Music.
              </p>
            </div>

            {/* Visual list of URL pills */}
            <div className="space-y-2.5 pt-8">
              {/* Pill 1: my website (faded) */}
              <div className="p-3 rounded-xl bg-sky-50/40 dark:bg-slate-800/30 border border-sky-100/60 dark:border-slate-700/30 flex items-center justify-between opacity-50 select-none">
                <div className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.27 21.42 7.33 24 12 24z"/>
                    <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"/>
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.27 2.58 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
                  </svg>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">my website</span>
                </div>
                <div className="w-4 h-4 rounded-full border border-sky-200 dark:border-sky-800" />
              </div>

              {/* Pill 2: my video (SELECTED ACTIVE BLUE GRADIENT) */}
              <div className="p-3 rounded-xl bg-gradient-to-r from-blue-600 via-blue-600 to-sky-500 text-white shadow-lg shadow-blue-500/25 flex items-center justify-between select-none">
                <div className="flex items-center gap-2.5">
                  <div className="w-5 h-3.5 bg-red-600 rounded-[4px] flex items-center justify-center shrink-0 shadow-sm">
                    <div className="w-0 h-0 border-y-[2.5px] border-y-transparent border-l-[5px] border-l-white ml-0.5" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-white tracking-wide">my video</span>
                </div>
                <div className="w-4 h-4 rounded-full border-2 border-white flex items-center justify-center">
                  <div className="w-2 h-2 rounded-full bg-white" />
                </div>
              </div>

              {/* Pill 3: my product (Amazon) */}
              <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-slate-800/60 border border-sky-100 dark:border-slate-700/60 flex items-center justify-between select-none">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/brands/amazon-symbol.webp"
                    alt="Amazon"
                    className="w-4 h-4 object-contain select-none pointer-events-none"
                    loading="eager"
                  />
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">my product</span>
                </div>
                <div className="w-4 h-4 rounded-full border border-sky-300 dark:border-sky-600" />
              </div>

              {/* Pill 4: my channel (Twitch) */}
              <div className="p-3 rounded-xl bg-sky-50/50 dark:bg-slate-800/40 border border-sky-100/70 dark:border-slate-700/40 flex items-center justify-between select-none">
                <div className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-purple-600 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                  </svg>
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">my channel</span>
                </div>
                <div className="w-4 h-4 rounded-full border border-sky-300 dark:border-sky-600" />
              </div>
            </div>
          </div>

          {/* STEP 2: smartjump detects the app */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-[28px] p-7 sm:p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.25)] relative overflow-hidden min-h-[460px]">
            <div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                smartjump rileva l'app
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed mt-2">
                smartjump riconosce istantaneamente l'app e genera automaticamente il deep link perfetto che funziona senza intoppi su iOS e Android.
              </p>
            </div>

            {/* Radar / Orbital Concentric Rings Illustration */}
            <div className="relative w-full h-64 flex items-center justify-center overflow-hidden">
              {/* Ripple circles */}
              <div className="absolute w-[300px] h-[300px] rounded-full border border-blue-200/50 dark:border-blue-500/15 pointer-events-none" />
              <div className="absolute w-[220px] h-[220px] rounded-full border border-blue-200/60 dark:border-blue-500/20 pointer-events-none" />
              <div className="absolute w-[140px] h-[140px] rounded-full border border-blue-300/70 dark:border-blue-500/30 pointer-events-none" />

              {/* Central smartjump Badge */}
              <div className="relative z-10 w-14 h-14 rounded-full bg-gradient-to-tr from-blue-600 to-sky-500 text-white flex items-center justify-center shadow-lg shadow-blue-500/35 border-2 border-white dark:border-slate-800">
                <span className="font-black text-sm tracking-tighter">sj</span>
              </div>

              {/* Orbiting Satellite 1: YouTube (Top-Left) */}
              <div className="absolute top-4 left-8 sm:left-10 w-12 h-12 rounded-full bg-white dark:bg-slate-800 shadow-md border border-slate-100 dark:border-slate-700/80 flex items-center justify-center z-10 hover:scale-110 transition-transform">
                <div className="w-5 h-3.5 bg-red-600 rounded-[4px] flex items-center justify-center">
                  <div className="w-0 h-0 border-y-[2.5px] border-y-transparent border-l-[5px] border-l-white ml-0.5" />
                </div>
              </div>

              {/* Orbiting Satellite 2: Amazon (Top-Right) */}
              <div className="absolute top-4 right-8 sm:right-10 w-12 h-12 rounded-full bg-white dark:bg-slate-800 shadow-md border border-slate-100 dark:border-slate-700/80 flex items-center justify-center z-10 hover:scale-110 transition-transform">
                <img
                  src="/assets/brands/amazon-symbol.webp"
                  alt="Amazon"
                  className="w-7 h-7 object-contain select-none pointer-events-none"
                  loading="eager"
                />
              </div>

              {/* Orbiting Satellite 3: Google (Bottom-Left) */}
              <div className="absolute bottom-4 left-6 sm:left-8 w-12 h-12 rounded-full bg-white dark:bg-slate-800 shadow-md border border-slate-100 dark:border-slate-700/80 flex items-center justify-center z-10 hover:scale-110 transition-transform">
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.27 21.42 7.33 24 12 24z"/>
                  <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"/>
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.27 2.58 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
                </svg>
              </div>

              {/* Orbiting Satellite 4: Twitch (Bottom-Right) */}
              <div className="absolute bottom-4 right-6 sm:right-8 w-12 h-12 rounded-full bg-white dark:bg-slate-800 shadow-md border border-slate-100 dark:border-slate-700/80 flex items-center justify-center z-10 hover:scale-110 transition-transform">
                <svg className="w-5 h-5 text-purple-600 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                </svg>
              </div>
            </div>
          </div>

          {/* STEP 3: Share the short link */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-[28px] p-7 sm:p-8 flex flex-col justify-between shadow-[0_4px_24px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.25)] relative overflow-hidden min-h-[460px]">
            <div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Condividi il link breve
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed mt-2">
                Nella tua bio, Storie, DM, email, ads o con QR code. Se l'app non è installata, reindirizza in modo intelligente al web.
              </p>
            </div>

            {/* Share bar + Social Grid */}
            <div className="space-y-5 pt-8">
              {/* Short link bar */}
              <div className="p-1.5 bg-sky-50/80 dark:bg-slate-800/80 border border-sky-100 dark:border-slate-700 rounded-2xl flex items-center justify-between shadow-sm">
                <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white pl-3 tracking-tight">
                  smartjump.it/<span className="text-blue-600 dark:text-blue-400 font-bold">mylink</span>
                </span>
                <button
                  type="button"
                  onClick={currentUser ? onOpenCreateModal : onOpenAuth}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  Share
                </button>
              </div>

              {/* 8 Social Media Icons Grid */}
              <div className="grid grid-cols-4 gap-3 pt-1">
                {/* 1. Instagram with hand click cursor */}
                <div className="relative flex items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#fd1d1d] via-[#e1306c] to-[#833ab4] flex items-center justify-center text-white shadow-md shadow-pink-500/20">
                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                    </svg>
                  </div>
                  {/* Cursor Pointer hand SVG */}
                  <div className="absolute -bottom-1 -right-1 pointer-events-none drop-shadow-md z-20">
                    <svg className="w-5 h-5 text-slate-800 dark:text-white" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M10.5 2a1.5 1.5 0 0 0-1.5 1.5v9.17l-1.93-.8a1.5 1.5 0 0 0-1.84.58l-.68 1.13a1.5 1.5 0 0 0 .28 1.83l5.08 4.79c.75.7 1.74 1.1 2.76 1.1h5.83a4.5 4.5 0 0 0 4.5-4.5v-6.5a1.5 1.5 0 0 0-1.5-1.5h-.05a1.5 1.5 0 0 0-1.45-1.12h-.05a1.5 1.5 0 0 0-1.45-1.13h-1.5a1.5 1.5 0 0 0-1.5 1.5v-7A1.5 1.5 0 0 0 10.5 2z"/>
                    </svg>
                  </div>
                </div>

                {/* 2. LinkedIn */}
                <div className="flex items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-[#0077B5] flex items-center justify-center text-white shadow-md shadow-blue-600/20 font-black text-sm">
                    in
                  </div>
                </div>

                {/* 3. X (Twitter) */}
                <div className="flex items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-black dark:bg-white text-white dark:text-black flex items-center justify-center shadow-md">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                  </div>
                </div>

                {/* 4. Twitch */}
                <div className="flex items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-[#9146FF] flex items-center justify-center text-white shadow-md shadow-purple-600/20">
                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                      <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                    </svg>
                  </div>
                </div>

                {/* 5. YouTube */}
                <div className="flex items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-[#FF0000] flex items-center justify-center text-white shadow-md shadow-red-600/20">
                    <div className="w-0 h-0 border-y-[4px] border-y-transparent border-l-[8px] border-l-white ml-0.5" />
                  </div>
                </div>

                {/* 6. TikTok */}
                <div className="flex items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-black flex items-center justify-center text-white shadow-md">
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
                    </svg>
                  </div>
                </div>

                {/* 7. Reddit */}
                <div className="flex items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-[#FF4500] flex items-center justify-center text-white shadow-md shadow-orange-500/20">
                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                      <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.197-2.512-.73a.326.326 0 0 0-.232-.095z"/>
                    </svg>
                  </div>
                </div>

                {/* 8. Facebook */}
                <div className="flex items-center justify-center">
                  <div className="w-11 h-11 rounded-2xl bg-[#1877F2] flex items-center justify-center text-white shadow-md shadow-blue-500/20 font-black text-lg">
                    f
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom CTA Button: Get Started Now > */}
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={currentUser ? onOpenCreateModal : onOpenAuth}
            className="inline-flex items-center gap-3 px-8 py-4 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-base shadow-xl shadow-blue-500/30 hover:shadow-blue-500/50 hover:scale-[1.03] transition-all cursor-pointer group"
          >
            <span>Inizia Ora Gratis</span>
            <div className="w-6 h-6 rounded-full border border-white/40 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
          </button>
        </div>
      </section>

      {/* =========================================================================
          INTERACTIVE REVENUE LOSS CALCULATOR (openup.to / taap.it style)
         ========================================================================= */}
      <section className="max-w-4xl mx-auto p-6 sm:p-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-8 shadow-sm relative">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-50 dark:bg-pink-950/40 text-pink-700 dark:text-pink-400 text-xs font-semibold">
            <Sliders className="w-3.5 h-3.5" />
            <span>Calcolatore di Vendite & Guadagni Recuperati</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Quanti Soldi Stai Perdendo a Causa del Browser In-App?
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            Sposta i cursori per simulare il traffico dei tuoi link e scoprire quante vendite puoi recuperare ogni mese aprendo l'app nativa.
          </p>
        </div>

        {/* Sliders Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
          {/* Slider 1: Click Mensili */}
          <div className="space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-700 dark:text-slate-300 font-semibold">Click mensili sui tuoi link Instagram:</span>
              <span className="text-pink-600 dark:text-pink-400 font-bold font-mono text-sm">
                {monthlyClicks.toLocaleString()} click / mese
              </span>
            </div>
            <input
              type="range"
              min="500"
              max="50000"
              step="500"
              value={monthlyClicks}
              onChange={(e) => setMonthlyClicks(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-pink-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>500 click</span>
              <span>25.000 click</span>
              <span>50.000 click</span>
            </div>
          </div>

          {/* Slider 2: Valore Medio Ordine */}
          <div className="space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-700 dark:text-slate-300 font-semibold">Valore medio ordine o carrello:</span>
              <span className="text-pink-600 dark:text-pink-400 font-bold font-mono text-sm">
                {avgOrderValue} €
              </span>
            </div>
            <input
              type="range"
              min="10"
              max="150"
              step="5"
              value={avgOrderValue}
              onChange={(e) => setAvgOrderValue(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-pink-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>10 €</span>
              <span>75 €</span>
              <span>150 €</span>
            </div>
          </div>
        </div>

        {/* Results Banner Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 bg-red-50/70 dark:bg-slate-950/80 border border-red-200 dark:border-red-500/30 rounded-2xl space-y-1 text-center">
            <div className="text-xs text-slate-600 dark:text-slate-400">Click persi nel browser in-app (~65%)</div>
            <div className="text-2xl font-black text-red-600 dark:text-red-400 font-mono">
              -{lostClicks.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-500">follower bloccati al login</div>
          </div>

          <div className="p-4 bg-pink-50/70 dark:bg-slate-950/80 border border-pink-200 dark:border-pink-500/30 rounded-2xl space-y-1 text-center">
            <div className="text-xs text-slate-600 dark:text-slate-400">Ordini extra recuperati con l'app</div>
            <div className="text-2xl font-black text-pink-600 dark:text-pink-400 font-mono">
              +{recoveredSales.toLocaleString()} ordini
            </div>
            <div className="text-[10px] text-slate-500">conclusi con 1-Click Buy</div>
          </div>

          <div className="p-4 bg-gradient-to-br from-purple-600 via-pink-600 to-amber-500 text-white border-2 border-pink-400 rounded-2xl space-y-1 text-center shadow-lg shadow-pink-500/20">
            <div className="text-xs text-pink-100 font-semibold">Guadagno stimato recuperato</div>
            <div className="text-2xl font-black text-white font-mono">
              +{recoveredRevenue.toLocaleString()} € <span className="text-xs font-normal text-pink-100">/ mese</span>
            </div>
            <div className="text-[10px] text-pink-100 font-medium">Il servizio si ripaga con 1 solo ordine</div>
          </div>
        </div>

        <div className="pt-2 text-center">
          <button
            onClick={onOpenCreateModal}
            className="px-7 py-3.5 bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:opacity-95 text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-lg shadow-pink-500/25 cursor-pointer inline-flex items-center gap-2"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>Inizia a Recuperare i Tuoi Guadagni Gratis</span>
          </button>
        </div>
      </section>

      {/* =========================================================================
          KEY METRICS / STATS COUNTER BAR
         ========================================================================= */}
      <section className="max-w-5xl mx-auto p-6 sm:p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-black bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 bg-clip-text text-transparent">
              +310%
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">Aumento Conversioni</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">rispetto al browser social</div>
          </div>

          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
              &lt; 200ms
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">Routing Istantaneo</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">server cloud ultra-rapidi</div>
          </div>

          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-black text-pink-600 dark:text-pink-400">
              100%
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">Salvataggio Cookie</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">UTM & commissioni affiliazione</div>
          </div>

          <div className="space-y-1">
            <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
              0€
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white">Inizio Gratuito</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">3 deep link inclusi subito</div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          PRICING SECTION: STRICTLY 2 TIERS (Free vs PRO)
         ========================================================================= */}
      <section className="max-w-4xl mx-auto space-y-10 scroll-mt-24">
        <div className="text-center space-y-4">
          <p className="text-xs font-semibold text-pink-700 dark:text-pink-400">
            Trasparenza Assoluta
          </p>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            Due Soli Piani Semplici. Nessun Costo Nascosto.
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            Inizia gratis con fino a 3 link per sempre, oppure passa a SmartJump Pro pagando in sicurezza con Stripe o PayPal.
          </p>

          {/* Monthly / Annual Billing Switcher */}
          <div className="pt-2 flex justify-center">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  billingCycle === 'monthly'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Mensile · 10 €/mese
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  billingCycle === 'annual'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>Annuale · 100 €/anno</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">(-20 €)</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* FREE TIER */}
          <div className="p-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-6 flex flex-col justify-between shadow-sm">
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">Piano Free</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Ideale per testare il servizio e per piccoli creator</p>
                </div>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Gratis sempre
                </span>
              </div>

              <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
                0 € <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">/ per sempre</span>
              </div>

              <ul className="space-y-3 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                  <span><strong className="text-slate-900 dark:text-white">Fino a 3 deep link attivi</strong> contemporaneamente</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                  <span>Bypass automatico del browser in-app (Instagram, TikTok, FB)</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                  <span>Smart Redirect iOS Universal Links & Android Intent</span>
                </li>
                <li className="flex items-center gap-2.5 text-slate-400 dark:text-slate-500">
                  <span className="w-4 h-4 text-slate-300 dark:text-slate-600 font-bold shrink-0">✕</span>
                  <span>Statistiche & Analytics complete (esclusivo PRO)</span>
                </li>
                <li className="flex items-center gap-2.5 text-slate-400 dark:text-slate-500">
                  <span className="w-4 h-4 text-slate-300 dark:text-slate-600 font-bold shrink-0">✕</span>
                  <span>Deep link illimitati (esclusivo PRO)</span>
                </li>
              </ul>
            </div>

            <button
              onClick={onOpenCreateModal}
              className="w-full py-3.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors text-center cursor-pointer"
            >
              Inizia Subito Gratis
            </button>
          </div>

          {/* PRO TIER (Stripe & PayPal Checkout) */}
          <div className="relative p-7 bg-white dark:bg-slate-900 border-2 border-pink-500 rounded-3xl space-y-6 shadow-xl shadow-pink-500/10 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    Piano PRO
                    <Zap className="w-4 h-4 text-pink-500 fill-current" />
                  </h3>
                  <p className="text-xs text-pink-600 dark:text-pink-400 font-medium">Massima potenza senza alcun limite</p>
                </div>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  {billingCycle === 'annual' ? '2 mesi gratis' : 'Disdici quando vuoi'}
                </span>
              </div>

              <div>
                <div className="text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
                  {billingCycle === 'annual' ? '100 €' : '10 €'}{' '}
                  <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-400">
                    {billingCycle === 'annual' ? '/ anno (8,33 €/mese)' : '/ mese'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {billingCycle === 'annual'
                    ? 'Oppure 10 €/mese · Pagamento sicuro con Stripe o PayPal'
                    : 'Oppure 100 €/anno (risparmi 20 €) · Stripe o PayPal'}
                </p>
              </div>

              <ul className="space-y-3 text-xs text-slate-700 dark:text-slate-200 pt-2 border-t border-slate-100 dark:border-slate-800">
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                  <span><strong className="text-slate-900 dark:text-white">Deep Link ILLIMITATI</strong> (nessun blocco di 3 link)</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                  <span><strong className="text-slate-900 dark:text-white">Analytics & Statistiche complete</strong> (dispositivi, social, bypass)</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                  <span>Click, redirect, cartelle, note coupon e QR Code illimitati</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                  <span>Attivazione immediata con <strong>Stripe (Carta / Apple Pay)</strong> o <strong>PayPal</strong></span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />
                  <span>Supporto prioritario e aggiornamenti continui</span>
                </li>
              </ul>
            </div>

            <button
              onClick={() => onOpenUpgrade(billingCycle)}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:opacity-95 text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-pink-500/25 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>
                Passa a PRO — {billingCycle === 'annual' ? '100 €/anno' : '10 €/mese'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================================
          FAQ ACCORDION SECTION (openup.to style)
         ========================================================================= */}
      <section className="max-w-3xl mx-auto space-y-8 scroll-mt-24">
        <div className="text-center space-y-3">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center justify-center gap-2">
            <HelpCircle className="w-6 h-6 text-pink-600 dark:text-pink-400" />
            Domande Frequenti (FAQ)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Tutto ciò che devi sapere sulla tecnologia di DeepDirect e sull'apertura delle app.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={index}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-colors shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 font-semibold text-slate-900 dark:text-white text-sm hover:text-pink-600 dark:hover:text-pink-400 transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/60">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================================
          FINAL HIGH-CONVERSION CTA BANNER (Instagram colors)
         ========================================================================= */}
      <section className="max-w-4xl mx-auto p-8 sm:p-12 bg-gradient-to-r from-purple-700 via-pink-600 to-amber-500 text-white rounded-3xl text-center space-y-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative space-y-4">
          <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
            Pronto a Triplicare le Tue Conversioni da Instagram?
          </h2>
          <p className="text-sm sm:text-base text-pink-100 max-w-xl mx-auto leading-relaxed">
            Unisciti ai creator, affiliati ed e-commerce che utilizzano smartjump per far atterrare i follower direttamente nelle app native.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
            <button
              onClick={onOpenCreateModal}
              className="w-full sm:w-auto px-8 py-4 bg-white hover:bg-slate-100 text-slate-950 font-black text-sm rounded-xl shadow-xl transition-all transform hover:-translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4 fill-current text-pink-600" />
              <span>Inizia Subito Gratis (Fino a 5 Link)</span>
            </button>
            <button
              onClick={currentUser ? onGoToDashboard : onOpenAuth}
              className="w-full sm:w-auto px-6 py-4 bg-slate-950/40 hover:bg-slate-950/60 text-white font-semibold text-sm rounded-xl border border-white/20 transition-colors cursor-pointer"
            >
              {currentUser ? 'Vai alla Tua Dashboard' : 'Accedi al Tuo Account'}
            </button>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
};
