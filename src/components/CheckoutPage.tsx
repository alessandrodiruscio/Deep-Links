import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  ExternalLink,
  Zap,
  Sparkles,
} from 'lucide-react';
import { UserProfile } from '../types/deepLink';

export type BillingInterval = 'monthly' | 'annual';
export type PaymentMethod = 'stripe' | 'paypal';

interface BillingConfig {
  currency: string;
  stripeConfigured: boolean;
  paypalConfigured: boolean;
  paypalClientId: string;
  paypalMode: 'live' | 'sandbox';
}

export interface CheckoutReturnState {
  status: 'idle' | 'verifying' | 'success' | 'canceled' | 'error';
  provider?: 'stripe' | 'paypal';
  message?: string;
}

interface CheckoutPageProps {
  currentUser: UserProfile | null;
  authToken: string | null;
  initialInterval?: BillingInterval;
  returnState: CheckoutReturnState;
  onClearReturnState: () => void;
  onBack: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onPaymentSuccess: () => Promise<void> | void;
}

const PRO_FEATURES = [
  'Deep Link illimitati (nessun limite di 3 link)',
  'Dashboard Statistiche & Analytics complete (esclusiva PRO)',
  'Click, redirect e visitatori senza alcuna quota',
  'Bypass automatico WebView su Instagram, TikTok, Facebook e WhatsApp',
  'Cartelle personalizzate e note/coupon sempre visibili in lista',
  'QR Code scaricabili ad alta risoluzione per ogni link',
  'Disdetta in qualsiasi momento senza vincoli',
];

function navigateToExternalCheckout(url: string) {
  if (!/^https:\/\//i.test(url)) return;
  try {
    if (window.top && window.top !== window.self) {
      window.top.location.href = url;
      return;
    }
  } catch {
    // Cross-origin iframe fallback
  }
  window.location.assign(url);
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  currentUser,
  authToken,
  initialInterval = 'annual',
  returnState,
  onClearReturnState,
  onBack,
  onOpenAuth,
  onPaymentSuccess,
}) => {
  const [interval, setInterval] = useState<BillingInterval>(initialInterval);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('stripe');
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paypalSdkReady, setPaypalSdkReady] = useState(false);

  const paypalContainerRef = useRef<HTMLDivElement | null>(null);
  const intervalRef = useRef<BillingInterval>(interval);
  intervalRef.current = interval;

  useEffect(() => {
    setInterval(initialInterval);
  }, [initialInterval]);

  useEffect(() => {
    let active = true;
    fetch('/api/billing/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setConfig(data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load official PayPal JS SDK when PayPal is selected and configured
  useEffect(() => {
    if (
      paymentMethod !== 'paypal' ||
      !config?.paypalConfigured ||
      !config?.paypalClientId ||
      !currentUser
    ) {
      return;
    }

    const win = window as any;
    if (win.paypal?.Buttons) {
      setPaypalSdkReady(true);
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>('script[data-smartjump-paypal="true"]');
    if (existingScript) {
      const onLoad = () => setPaypalSdkReady(true);
      existingScript.addEventListener('load', onLoad);
      return () => existingScript.removeEventListener('load', onLoad);
    }

    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      config.paypalClientId
    )}&currency=EUR&intent=capture&locale=it_IT&components=buttons`;
    script.async = true;
    script.dataset.smartjumpPaypal = 'true';
    script.onload = () => setPaypalSdkReady(true);
    script.onerror = () => setPaypalSdkReady(false);
    document.body.appendChild(script);
  }, [paymentMethod, config?.paypalConfigured, config?.paypalClientId, currentUser]);

  // Render embedded PayPal SDK Buttons when ready
  useEffect(() => {
    const win = window as any;
    if (
      paymentMethod !== 'paypal' ||
      !paypalSdkReady ||
      !win.paypal?.Buttons ||
      !paypalContainerRef.current ||
      !currentUser ||
      !authToken
    ) {
      return;
    }

    const container = paypalContainerRef.current;
    container.replaceChildren();

    let cancelled = false;
    try {
      const buttons = win.paypal.Buttons({
        style: {
          layout: 'vertical',
          color: 'gold',
          shape: 'rect',
          label: 'paypal',
          height: 46,
        },
        createOrder: async () => {
          setError(null);
          const res = await fetch('/api/billing/paypal/create-order', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ interval: intervalRef.current }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.id) {
            throw new Error(data.error || 'Impossibile inizializzare il pagamento PayPal.');
          }
          return data.id;
        },
        onApprove: async (data: { orderID: string }) => {
          setIsProcessing(true);
          setError(null);
          try {
            const res = await fetch('/api/billing/paypal/capture-order', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify({ orderId: data.orderID }),
            });
            const captureData = await res.json().catch(() => ({}));
            if (!res.ok || !captureData.success) {
              throw new Error(captureData.error || 'Errore nella conferma del pagamento PayPal.');
            }
            await onPaymentSuccess();
          } catch (err: any) {
            setError(err?.message || 'Errore durante la conferma del pagamento PayPal.');
          } finally {
            setIsProcessing(false);
          }
        },
        onError: (err: any) => {
          if (!cancelled) {
            setError(err?.message || 'Si è verificato un problema con PayPal. Riprova.');
          }
        },
      });

      if (buttons.isEligible()) {
        buttons.render(container).catch(() => {});
      }
    } catch {
      // Fallback button remains available
    }

    return () => {
      cancelled = true;
      container.replaceChildren();
    };
  }, [paymentMethod, paypalSdkReady, currentUser, authToken, onPaymentSuccess]);

  const isPro = currentUser?.plan === 'pro';
  const isOwner = currentUser?.email?.toLowerCase() === 'alessandro.diruscio@gmail.com';

  const priceAmount = interval === 'annual' ? 100 : 10;
  const formattedTotal = interval === 'annual' ? '100,00 €' : '10,00 €';
  const cadenceLabel = interval === 'annual' ? '/ anno' : '/ mese';
  const planTitle = interval === 'annual' ? 'SmartJump Pro · Annuale' : 'SmartJump Pro · Mensile';

  const handleStripeCheckout = async () => {
    if (!currentUser || !authToken) {
      onOpenAuth('register');
      return;
    }

    setError(null);
    setIsProcessing(true);
    try {
      const res = await fetch('/api/billing/stripe/checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ interval }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error || 'Impossibile avviare il checkout Stripe.');
        return;
      }
      navigateToExternalCheckout(data.url);
    } catch {
      setError('Errore di rete durante il collegamento a Stripe. Riprova tra poco.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePayPalRedirectCheckout = async () => {
    if (!currentUser || !authToken) {
      onOpenAuth('register');
      return;
    }

    setError(null);
    setIsProcessing(true);
    try {
      const res = await fetch('/api/billing/paypal/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ interval }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.approveUrl) {
        setError(data.error || 'Impossibile avviare il pagamento PayPal.');
        return;
      }
      navigateToExternalCheckout(data.approveUrl);
    } catch {
      setError('Errore di rete durante il collegamento a PayPal. Riprova tra poco.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenStripePortal = async () => {
    if (!authToken) return;
    setError(null);
    setIsOpeningPortal(true);
    try {
      const res = await fetch('/api/billing/stripe/portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error || 'Impossibile aprire il portale abbonamenti.');
        return;
      }
      navigateToExternalCheckout(data.url);
    } catch {
      setError('Errore di connessione con il portale Stripe.');
    } finally {
      setIsOpeningPortal(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            onClearReturnState();
            onBack();
          }}
          className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white/90 dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{currentUser ? 'Torna alla dashboard' : 'Torna alla home'}</span>
        </button>

        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Checkout sicuro SSL</span>
        </div>
      </div>

      {/* Return State Banners */}
      {returnState.status === 'verifying' && (
        <div className="p-5 rounded-2xl bg-violet-50/90 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-500/30 flex items-center gap-3 text-sm text-violet-900 dark:text-violet-100">
          <Loader2 className="w-5 h-5 animate-spin text-violet-600 dark:text-violet-400 shrink-0" />
          <div>
            <p className="font-semibold">Verifica del pagamento in corso...</p>
            <p className="text-xs text-violet-700 dark:text-violet-300">
              Stiamo confermando la transazione e sbloccando il tuo piano SmartJump Pro.
            </p>
          </div>
        </div>
      )}

      {returnState.status === 'success' && (
        <div className="p-6 rounded-2xl bg-emerald-50/95 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Benvenuto in SmartJump Pro!
              </h2>
              <p className="text-sm text-emerald-800 dark:text-emerald-200/90 mt-0.5">
                {returnState.message ||
                  'Il pagamento è andato a buon fine e il tuo account è già attivo con link illimitati.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onClearReturnState();
              onBack();
            }}
            className="min-h-[42px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Vai ai tuoi link
          </button>
        </div>
      )}

      {returnState.status === 'canceled' && (
        <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 flex items-center justify-between gap-3 text-sm text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Pagamento annullato. Nessun addebito è stato effettuato: puoi riprovare quando vuoi.</span>
          </div>
          <button
            type="button"
            onClick={onClearReturnState}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Chiudi
          </button>
        </div>
      )}

      {returnState.status === 'error' && returnState.message && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 flex items-center justify-between gap-3 text-sm text-rose-900 dark:text-rose-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{returnState.message}</span>
          </div>
          <button
            type="button"
            onClick={onClearReturnState}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Chiudi
          </button>
        </div>
      )}

      {/* Page Heading */}
      <div className="space-y-2 max-w-2xl">
        <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">
          SmartJump Pro · Nessun costo nascosto
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
          Sblocca link illimitati con SmartJump Pro
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Scegli il piano mensile o risparmia due mesi con l’abbonamento annuale. Paga in sicurezza con Stripe o PayPal.
        </p>
      </div>

      {/* Main 2-Column Checkout Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: Plan Selection & Summary */}
        <section className="lg:col-span-7 bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-7">
          {/* Step 1: Choose Billing Cycle */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              1. Scegli la frequenza di fatturazione
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" role="radiogroup" aria-label="Frequenza piano Pro">
              {/* Monthly Plan */}
              <button
                type="button"
                role="radio"
                aria-checked={interval === 'monthly'}
                onClick={() => {
                  setInterval('monthly');
                  setError(null);
                }}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                  interval === 'monthly'
                    ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-500/15 ring-1 ring-violet-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">Mensile</span>
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                      interval === 'monthly'
                        ? 'border-violet-600 bg-violet-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {interval === 'monthly' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums">
                    10 €
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">/ mese</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Massima flessibilità, disdici quando vuoi.
                </p>
              </button>

              {/* Annual Plan */}
              <button
                type="button"
                role="radio"
                aria-checked={interval === 'annual'}
                onClick={() => {
                  setInterval('annual');
                  setError(null);
                }}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                  interval === 'annual'
                    ? 'border-violet-500 bg-gradient-to-br from-violet-50/80 via-fuchsia-50/40 to-white dark:from-violet-500/20 dark:via-fuchsia-500/10 dark:to-slate-900 ring-1 ring-violet-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">Annuale</span>
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      Risparmi 20 €
                    </span>
                  </div>
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      interval === 'annual'
                        ? 'border-violet-600 bg-violet-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {interval === 'annual' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums">
                    100 €
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">/ anno</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  8,33 €/mese · 2 mesi gratis inclusi
                </p>
              </button>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* What's Included */}
          <div className="space-y-3.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Cosa include SmartJump Pro
            </h2>
            <ul className="space-y-2.5">
              {PRO_FEATURES.map((feat) => (
                <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Order Breakdown */}
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>{planTitle}</span>
              <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-200">
                {interval === 'annual' ? '120,00 €' : '10,00 €'}
              </span>
            </div>

            {interval === 'annual' && (
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                <span>Sconto piano annuale (2 mesi gratis)</span>
                <span className="font-mono tabular-nums font-semibold">-20,00 €</span>
              </div>
            )}

            <div className="pt-3 mt-1 border-t border-slate-200/80 dark:border-slate-800 flex items-baseline justify-between">
              <div>
                <span className="text-base font-bold text-slate-900 dark:text-white">Totale oggi</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">IVA inclusa · Attivazione immediata</span>
              </div>
              <div className="text-right">
                <span className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono tabular-nums">
                  {formattedTotal}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">{cadenceLabel}</span>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Payment Method (Stripe & PayPal) */}
        <section className="lg:col-span-5 bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 sm:p-7 shadow-sm space-y-6 lg:sticky lg:top-24">
          {isPro ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Piano PRO già attivo
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    Il tuo account <strong>{currentUser.email}</strong> ha già accesso completo a tutti i link illimitati e alle funzionalità Pro.
                  </p>
                </div>
              </div>

              {(currentUser.billingProvider || currentUser.billingInterval) && (
                <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span>
                    Piano:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {currentUser.billingInterval === 'annual' ? 'Annuale (100 €/anno)' : 'Mensile (10 €/mese)'}
                    </strong>
                  </span>
                  {currentUser.billingProvider && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">Metodo: {currentUser.billingProvider}</span>
                    </>
                  )}
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="space-y-2.5">
                {currentUser.hasStripeCustomer && (
                  <button
                    type="button"
                    onClick={handleOpenStripePortal}
                    disabled={isOpeningPortal}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isOpeningPortal ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ExternalLink className="w-4 h-4" />
                    )}
                    <span>Gestisci abbonamento e fatture</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onBack}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Torna ai tuoi link
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  2. Scegli il metodo di pagamento
                </h2>
                {currentUser ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Account da attivare: <strong className="text-slate-700 dark:text-slate-200">{currentUser.email}</strong>
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Accedi o crea un account per collegare subito il piano Pro.
                  </p>
                )}
              </div>

              {/* Payment Provider Segmented Selector */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200/80 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('stripe');
                    setError(null);
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    paymentMethod === 'stripe'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <span>Carta / Stripe</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('paypal');
                    setError(null);
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    paymentMethod === 'paypal'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#003087"
                      d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106z"
                    />
                    <path
                      fill="#0070BA"
                      d="M19.045 6.533c-.983 5.05-4.349 6.797-8.647 6.797H8.208c-.524 0-.968.382-1.05.9l-1.12 7.106-.317 2.012a.56.56 0 0 0 .554.648h3.882c.459 0 .85-.334.922-.788l.038-.198.732-4.636.047-.256a.933.933 0 0 1 .922-.788h.58c3.76 0 6.705-1.528 7.565-5.946.36-1.847.174-3.388-.778-4.474a3.71 3.71 0 0 0-1.14-.377z"
                    />
                  </svg>
                  <span>PayPal</span>
                </button>
              </div>

              {/* Error Banner */}
              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Auth gate if user is not logged in */}
              {!currentUser ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Per attivare SmartJump Pro sul tuo profilo, accedi o registrati prima di completare il pagamento. Tornerai subito qui.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Accedi
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('register')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                    >
                      Crea account
                    </button>
                  </div>
                </div>
              ) : paymentMethod === 'stripe' ? (
                /* STRIPE CHECKOUT PANEL */
                <div className="space-y-4">
                  <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed space-y-2">
                    <p>
                      Verrai reindirizzato alla pagina sicura di <strong className="text-slate-900 dark:text-white">Stripe Checkout</strong> per pagare con carta di credito/debito, Apple Pay o Google Pay.
                    </p>
                    <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 pt-1">
                      <span>Visa</span>
                      <span aria-hidden="true">·</span>
                      <span>Mastercard</span>
                      <span aria-hidden="true">·</span>
                      <span>Apple Pay</span>
                      <span aria-hidden="true">·</span>
                      <span>Google Pay</span>
                      <span aria-hidden="true">·</span>
                      <span>Codici promo</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleStripeCheckout}
                    disabled={isProcessing || loadingConfig}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-600 hover:from-violet-500 hover:via-fuchsia-500 hover:to-pink-500 text-white text-sm font-bold shadow-md shadow-fuchsia-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Apertura Stripe...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4 fill-current" />
                        <span>Paga {priceAmount} € con Stripe</span>
                      </>
                    )}
                  </button>

                  {!loadingConfig && config && !config.stripeConfigured && (
                    <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                      <p className="font-semibold">Stripe in attesa di attivazione</p>
                      <p className="text-[11px] leading-relaxed">
                        {isOwner
                          ? 'Aggiungi STRIPE_SECRET_KEY (e opzionalmente STRIPE_WEBHOOK_SECRET) nelle variabili d’ambiente per abilitare i pagamenti reali con carta.'
                          : 'I pagamenti con carta sono in fase di configurazione. Prova PayPal oppure riprova tra poco.'}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                /* PAYPAL CHECKOUT PANEL */
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Completa l’acquisto in pochi secondi usando il tuo saldo <strong className="text-slate-900 dark:text-white">PayPal</strong> o la carta collegata al tuo conto PayPal.
                  </p>

                  {/* Embedded PayPal SDK Smart Buttons when configured */}
                  {config?.paypalConfigured && (
                    <div ref={paypalContainerRef} className="min-h-[48px]" />
                  )}

                  {/* Direct Server-Side PayPal Checkout Button */}
                  <button
                    type="button"
                    onClick={handlePayPalRedirectCheckout}
                    disabled={isProcessing || loadingConfig}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#FFC439] hover:bg-[#f7ba2b] text-[#003087] text-sm font-extrabold shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Apertura PayPal...</span>
                      </>
                    ) : (
                      <span>Paga {priceAmount} € con PayPal</span>
                    )}
                  </button>

                  {!loadingConfig && config && !config.paypalConfigured && (
                    <div className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                      <p className="font-semibold">PayPal in attesa di attivazione</p>
                      <p className="text-[11px] leading-relaxed">
                        {isOwner
                          ? 'Aggiungi PAYPAL_CLIENT_ID e PAYPAL_CLIENT_SECRET (e PAYPAL_MODE=live o sandbox) nelle variabili d’ambiente per abilitare PayPal.'
                          : 'Il pagamento PayPal è in fase di configurazione. Prova con carta tramite Stripe oppure riprova tra poco.'}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Trust Footer */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-[11px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Pagamenti protetti ed elaborati direttamente da Stripe e PayPal.</span>
                </div>
                <p className="pl-6 leading-relaxed">
                  Nessun dato della tua carta viene memorizzato sui nostri server. Attivazione immediata del piano Pro.
                </p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
