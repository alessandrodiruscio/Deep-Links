import dotenv from 'dotenv';
dotenv.config();
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import postgres from 'postgres';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { applyUtm, detectPlatform, generateProtocols, normalizeUrl, slugify } from './src/lib/deepLinkEngine';
import { INITIAL_SAMPLE_LINKS } from './src/lib/sampleLinks';
import { DeepLink } from './src/types/deepLink';

const JWT_SECRET = process.env.JWT_SECRET || 'deepdirect_jwt_secret_9482f7192a01';

type BillingInterval = 'monthly' | 'annual';

const PRO_PLANS: Record<
  BillingInterval,
  {
    interval: BillingInterval;
    stripeInterval: 'month' | 'year';
    amountCents: number;
    amountDecimal: string;
    currency: 'eur';
    currencyUpper: 'EUR';
    label: string;
    description: string;
  }
> = {
  monthly: {
    interval: 'monthly',
    stripeInterval: 'month',
    amountCents: 1000,
    amountDecimal: '10.00',
    currency: 'eur',
    currencyUpper: 'EUR',
    label: 'SmartJump Pro — Mensile',
    description: 'Abbonamento mensile SmartJump Pro (10 €/mese)',
  },
  annual: {
    interval: 'annual',
    stripeInterval: 'year',
    amountCents: 10000,
    amountDecimal: '100.00',
    currency: 'eur',
    currencyUpper: 'EUR',
    label: 'SmartJump Pro — Annuale',
    description: 'Abbonamento annuale SmartJump Pro (100 €/anno · risparmi 20 €)',
  },
};

function getPayPalApiBase(): string {
  return (process.env.PAYPAL_MODE || 'live').toLowerCase() === 'sandbox'
    ? 'https://api-m.sandbox.paypal.com'
    : 'https://api-m.paypal.com';
}

function getSafeRequestOrigin(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const proto = protoHeader === 'http' ? 'http' : 'https';
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function verifyStripeWebhookSignature(rawBody: string, signatureHeader: string, secret: string): boolean {
  if (!rawBody || !signatureHeader || !secret) return false;
  const parts = signatureHeader.split(',').map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith('t='));
  const signatures = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!timestampPart || signatures.length === 0) return false;

  const timestamp = Number(timestampPart.slice(2));
  if (!Number.isFinite(timestamp)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestamp) > 300) return false;

  const expected = crypto.createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');

  return signatures.some((sig) => {
    const sigBuf = Buffer.from(sig, 'utf8');
    if (sigBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, sigBuf);
  });
}

async function getPayPalAccessToken(): Promise<string> {
  const clientId = (process.env.PAYPAL_CLIENT_ID || '').trim();
  const clientSecret = (process.env.PAYPAL_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    throw new Error('PayPal non è ancora configurato sul server.');
  }
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await fetch(`${getPayPalApiBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'Errore autenticazione PayPal');
  }
  return data.access_token;
}

// 1. Direct PostgreSQL Auto-Detection (Injected by Vercel Marketplace Supabase)
const POSTGRES_URL =
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.POSTGRES_URL ||
  process.env.DATABASE_URL ||
  process.env.SUPABASE_DB_URL ||
  '';

let sqlClient: ReturnType<typeof postgres> | null = null;
if (POSTGRES_URL) {
  try {
    sqlClient = postgres(POSTGRES_URL, {
      ssl: 'require',
      max: 3,
      idle_timeout: 20,
      connect_timeout: 5,
    });
  } catch (err) {
    console.warn('Failed to initialize postgres client in server.ts:', err);
  }
}

// 2. Hostinger MySQL Auto-Detection
const MYSQL_URL = process.env.MYSQL_URL || process.env.DATABASE_URL_MYSQL || '';
const MYSQL_HOST = process.env.MYSQL_HOST || process.env.HOSTINGER_DB_HOST || 'srv861.hstgr.io';
const MYSQL_PORT = Number(process.env.MYSQL_PORT || 3306);
const MYSQL_DATABASE = process.env.MYSQL_DATABASE || process.env.HOSTINGER_DB_NAME || 'u361584540_DeepLinks';
const MYSQL_USER = process.env.MYSQL_USER || process.env.HOSTINGER_DB_USER || 'u361584540_DeepLinks_user';
const MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || process.env.HOSTINGER_DB_PASSWORD || '6p4cQSfEhK3xXCX';

let mysqlPool: mysql.Pool | null = null;
if (MYSQL_URL) {
  try {
    mysqlPool = mysql.createPool({
      uri: MYSQL_URL,
      waitForConnections: true,
      connectionLimit: 4,
      queueLimit: 0,
      connectTimeout: 8000,
    });
  } catch (err) {
    console.warn('Failed to initialize MySQL pool in server.ts from MYSQL_URL:', err);
  }
} else if (MYSQL_HOST && MYSQL_DATABASE && MYSQL_USER) {
  try {
    mysqlPool = mysql.createPool({
      host: MYSQL_HOST,
      port: MYSQL_PORT,
      database: MYSQL_DATABASE,
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      waitForConnections: true,
      connectionLimit: 4,
      queueLimit: 0,
      connectTimeout: 8000,
    });
  } catch (err) {
    console.warn('Failed to initialize MySQL pool in server.ts from Hostinger credentials:', err);
  }
}

let mysqlTableEnsured = false;
async function ensureMySQLTableExists(): Promise<boolean> {
  if (mysqlTableEnsured) return true;
  if (!mysqlPool) return false;
  try {
    await mysqlPool.query(`
      CREATE TABLE IF NOT EXISTS deep_links (
        id VARCHAR(64) PRIMARY KEY,
        slug VARCHAR(128) UNIQUE NOT NULL,
        original_url TEXT NOT NULL,
        platform VARCHAR(32) NOT NULL DEFAULT 'generic',
        target_mode VARCHAR(32) NOT NULL DEFAULT 'smart',
        title VARCHAR(255) NOT NULL DEFAULT '',
        folder VARCHAR(128) DEFAULT '',
        project VARCHAR(128) DEFAULT '',
        description TEXT DEFAULT '',
        image_url TEXT DEFAULT '',
        user_id VARCHAR(64) DEFAULT '',
        clicks INT DEFAULT 0,
        stats JSON DEFAULT NULL,
        data JSON DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure users table exists
    await mysqlPool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) PRIMARY KEY,
        email VARCHAR(191) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        name VARCHAR(128) DEFAULT '',
        plan VARCHAR(32) NOT NULL DEFAULT 'free',
        status VARCHAR(32) NOT NULL DEFAULT 'active',
        max_links INT NOT NULL DEFAULT 3,
        samcart_order_id VARCHAR(128) DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure password_resets table exists
    await mysqlPool.query(`
      CREATE TABLE IF NOT EXISTS password_resets (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL,
        token_hash VARCHAR(128) UNIQUE NOT NULL,
        expires_at DATETIME NOT NULL,
        used_at DATETIME DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_password_resets_user_id (user_id),
        INDEX idx_password_resets_expires_at (expires_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure folders table exists
    await mysqlPool.query(`
      CREATE TABLE IF NOT EXISTS folders (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL DEFAULT '',
        name VARCHAR(128) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_user_folder (user_id, name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure payments ledger table exists
    await mysqlPool.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL DEFAULT '',
        email VARCHAR(191) NOT NULL DEFAULT '',
        provider VARCHAR(32) NOT NULL,
        external_id VARCHAR(191) UNIQUE NOT NULL,
        billing_interval VARCHAR(32) NOT NULL DEFAULT 'monthly',
        amount_cents INT NOT NULL DEFAULT 0,
        currency VARCHAR(16) NOT NULL DEFAULT 'EUR',
        status VARCHAR(32) NOT NULL DEFAULT 'completed',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_payments_user_id (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure user_id column exists in deep_links
    try {
      const [cols]: any = await mysqlPool.query("SHOW COLUMNS FROM deep_links LIKE 'user_id';");
      if (!Array.isArray(cols) || cols.length === 0) {
        await mysqlPool.query("ALTER TABLE deep_links ADD COLUMN user_id VARCHAR(64) DEFAULT '';");
      }
    } catch {}

    // Ensure billing columns exist on users
    const userBillingCols: Array<[string, string]> = [
      ['billing_provider', "VARCHAR(32) DEFAULT ''"],
      ['billing_interval', "VARCHAR(32) DEFAULT ''"],
      ['stripe_customer_id', "VARCHAR(128) DEFAULT ''"],
      ['stripe_subscription_id', "VARCHAR(128) DEFAULT ''"],
      ['paypal_order_id', "VARCHAR(128) DEFAULT ''"],
    ];
    for (const [colName, colDef] of userBillingCols) {
      try {
        const [cols]: any = await mysqlPool.query(`SHOW COLUMNS FROM users LIKE '${colName}';`);
        if (!Array.isArray(cols) || cols.length === 0) {
          await mysqlPool.query(`ALTER TABLE users ADD COLUMN ${colName} ${colDef};`);
        }
      } catch {}
    }

    mysqlTableEnsured = true;
    return true;
  } catch (err) {
    console.warn('ensureMySQLTableExists in server.ts error:', err);
    throw err;
  }
}

async function getAuthUser(req: Request): Promise<any | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.split(' ')[1];
  if (!token) return null;
  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);
    if (!decoded || !decoded.userId) return null;

    if (mysqlPool) {
      await ensureMySQLTableExists();
      const [rows]: any = await mysqlPool.query(
        'SELECT id, email, name, plan, status, max_links, created_at FROM users WHERE id = ? LIMIT 1',
        [decoded.userId]
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const row = rows[0];
        return {
          ...row,
          max_links: row.plan === 'pro' ? 999999 : Math.min(Number(row.max_links || 3), 3),
        };
      }
    }
    return {
      id: decoded.userId,
      email: decoded.email,
      name: decoded.name || '',
      plan: decoded.plan || 'free',
      status: 'active',
      max_links: decoded.plan === 'pro' ? 999999 : 3,
    };
  } catch (err) {
    return null;
  }
}

const resetRateLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkResetRateLimit(key: string, maxRequests = 5, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = resetRateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    resetRateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

function escapeHtmlBasic(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hasEmailProviderConfigured(): boolean {
  const hasResend = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim());
  const hasSmtp = Boolean(
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  );
  return hasResend || hasSmtp;
}

function getSafeBaseUrl(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/i.test(configured)) {
    return configured;
  }
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
  const safeHost = /^[a-zA-Z0-9.-]+(:\d+)?$/.test(rawHost) ? rawHost : 'localhost:3000';
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim().toLowerCase();
  const safeProto = rawProto === 'http' ? 'http' : 'https';
  return `${safeProto}://${safeHost}`;
}

async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
  resetToken: string;
}): Promise<boolean> {
  const fromAddress = (process.env.EMAIL_FROM || process.env.SMTP_USER || 'SmartJump <onboarding@resend.dev>').trim();
  const safeName = escapeHtmlBasic(params.name || 'Utente');
  const safeUrl = escapeHtmlBasic(params.resetUrl);
  const safeToken = escapeHtmlBasic(params.resetToken);

  const subject = 'Reimposta la tua password - SmartJump';
  const textBody = `Ciao ${params.name || 'Utente'},\n\nAbbiamo ricevuto una richiesta per reimpostare la password del tuo account SmartJump.\n\nApri questo link entro 30 minuti per scegliere una nuova password:\n${params.resetUrl}\n\nIn alternativa, puoi inserire questo codice nella schermata di recupero password:\n${params.resetToken}\n\nSe non hai richiesto tu il reset, puoi ignorare questa email.`;
  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <h2 style="margin: 0 0 12px; font-size: 20px;">Reimposta la tua password</h2>
      <p style="margin: 0 0 16px; color: #475569; font-size: 14px; line-height: 1.6;">
        Ciao ${safeName}, abbiamo ricevuto una richiesta per reimpostare la password del tuo account SmartJump.
      </p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-weight: 600; font-size: 14px;">
          Imposta Nuova Password
        </a>
      </p>
      <p style="margin: 0 0 8px; color: #64748b; font-size: 12px;">
        Oppure copia e incolla questo codice di reset nella schermata di accesso (valido 30 minuti):
      </p>
      <p style="background: #f1f5f9; padding: 10px 14px; border-radius: 8px; font-family: monospace; font-size: 12px; word-break: break-all; color: #0f172a;">
        ${safeToken}
      </p>
      <p style="margin: 20px 0 0; color: #94a3b8; font-size: 12px;">
        Se non hai richiesto tu questa operazione, ignora semplicemente questa email.
      </p>
    </div>
  `;

  if (process.env.RESEND_API_KEY?.trim()) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Resend error (${response.status}): ${errText}`);
    }
    return true;
  }

  if (process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()) {
    const port = Number(process.env.SMTP_PORT || 465);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST.trim(),
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER.trim(),
        pass: process.env.SMTP_PASS.trim(),
      },
    });
    await transporter.sendMail({
      from: fromAddress,
      to: params.to,
      subject,
      text: textBody,
      html: htmlBody,
    });
    return true;
  }

  return false;
}

// 3. Supabase REST SDK Auto-detection
const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  process.env.SUPABASE_REST_URL ||
  '';
const SUPABASE_KEY =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  '';

const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null;

let tableEnsured = false;
async function ensureTableExists(): Promise<boolean> {
  if (tableEnsured) return true;
  if (!sqlClient) return false;
  try {
    await sqlClient`
      CREATE TABLE IF NOT EXISTS public.deep_links (
        slug TEXT PRIMARY KEY,
        id TEXT,
        original_url TEXT NOT NULL,
        platform TEXT DEFAULT 'generic',
        target_mode TEXT DEFAULT 'smart',
        title TEXT,
        folder TEXT,
        description TEXT,
        image_url TEXT,
        clicks BIGINT DEFAULT 0,
        stats JSONB DEFAULT '{"iosClicks":0,"androidClicks":0,"desktopClicks":0,"inAppBreaks":{"instagram":0,"tiktok":0,"facebook":0,"whatsapp":0,"other":0},"appOpens":0,"browserEscapes":0}'::jsonb,
        data JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `;
    try {
      await sqlClient`ALTER TABLE public.deep_links ENABLE ROW LEVEL SECURITY;`;
      await sqlClient`DROP POLICY IF EXISTS "Public access to deep_links" ON public.deep_links;`;
      await sqlClient`CREATE POLICY "Public access to deep_links" ON public.deep_links FOR ALL USING (true) WITH CHECK (true);`;
    } catch {}
    tableEnsured = true;
    return true;
  } catch (err) {
    console.warn('Auto table creation failed:', err);
    return false;
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'links.json');

// Ensure data directory and file exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const SAMPLE_SLUGS = new Set([
  'mio-ecommerce',
  'amazon-tech',
  'canale-youtube',
  'playlist-focus',
  'youtube-ejn0',
  'test-link',
  'test-curl',
  'hostinger-test',
  'test-link-edit',
]);

function loadLinks(): DeepLink[] {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed.filter((l: any) => !SAMPLE_SLUGS.has((l?.slug || '').toLowerCase()));
      }
    }
  } catch (err) {
    console.error('Error loading links data:', err);
  }
  // Default to empty array - only user links
  saveLinks([]);
  return [];
}

function saveLinks(links: DeepLink[]): void {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(links, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving links data:', err);
  }
}

let linksCache: DeepLink[] = loadLinks();

interface NormalizedLinkStats {
  iosClicks: number;
  androidClicks: number;
  desktopClicks: number;
  inAppBreaks: {
    instagram: number;
    tiktok: number;
    facebook: number;
    whatsapp: number;
    other: number;
  };
  appOpens: number;
  browserEscapes: number;
}

function createEmptyStats(): NormalizedLinkStats {
  return {
    iosClicks: 0,
    androidClicks: 0,
    desktopClicks: 0,
    inAppBreaks: { instagram: 0, tiktok: 0, facebook: 0, whatsapp: 0, other: 0 },
    appOpens: 0,
    browserEscapes: 0,
  };
}

function normalizeLinkStats(raw: any): NormalizedLinkStats {
  let obj = raw;
  if (typeof obj === 'string') {
    try {
      obj = JSON.parse(obj);
    } catch {
      obj = null;
    }
  }
  if (!obj || typeof obj !== 'object') {
    return createEmptyStats();
  }
  const breaks = obj.inAppBreaks && typeof obj.inAppBreaks === 'object' ? obj.inAppBreaks : {};
  return {
    iosClicks: Number(obj.iosClicks || 0),
    androidClicks: Number(obj.androidClicks || 0),
    desktopClicks: Number(obj.desktopClicks || 0),
    inAppBreaks: {
      instagram: Number(breaks.instagram || 0),
      tiktok: Number(breaks.tiktok || 0),
      facebook: Number(breaks.facebook || 0),
      whatsapp: Number(breaks.whatsapp || 0),
      other: Number(breaks.other || 0),
    },
    appOpens: Number(obj.appOpens || 0),
    browserEscapes: Number(obj.browserEscapes || 0),
  };
}

function mergeLinkStats(a: any, b: any): NormalizedLinkStats {
  const sA = normalizeLinkStats(a);
  const sB = normalizeLinkStats(b);
  return {
    iosClicks: Math.max(sA.iosClicks, sB.iosClicks),
    androidClicks: Math.max(sA.androidClicks, sB.androidClicks),
    desktopClicks: Math.max(sA.desktopClicks, sB.desktopClicks),
    inAppBreaks: {
      instagram: Math.max(sA.inAppBreaks.instagram, sB.inAppBreaks.instagram),
      tiktok: Math.max(sA.inAppBreaks.tiktok, sB.inAppBreaks.tiktok),
      facebook: Math.max(sA.inAppBreaks.facebook, sB.inAppBreaks.facebook),
      whatsapp: Math.max(sA.inAppBreaks.whatsapp, sB.inAppBreaks.whatsapp),
      other: Math.max(sA.inAppBreaks.other, sB.inAppBreaks.other),
    },
    appOpens: Math.max(sA.appOpens, sB.appOpens),
    browserEscapes: Math.max(sA.browserEscapes, sB.browserEscapes),
  };
}

function hydrateMySQLRow(r: any): DeepLink {
  let parsedData = r.data;
  if (typeof parsedData === 'string') {
    try {
      parsedData = JSON.parse(parsedData);
    } catch {
      parsedData = null;
    }
  }
  const mergedStats = mergeLinkStats(r.stats, parsedData?.stats);
  const clicks = typeof r.clicks === 'number' ? r.clicks : Number(r.clicks || parsedData?.clicks || 0);

  if (parsedData && typeof parsedData === 'object') {
    return {
      ...parsedData,
      id: r.id || parsedData.id || `link_${r.slug}`,
      slug: r.slug || parsedData.slug,
      userId: r.user_id || parsedData.userId || '',
      clicks,
      stats: mergedStats,
    };
  }
  return {
    id: r.id || `link_${r.slug}`,
    slug: r.slug,
    originalUrl: r.original_url || r.originalUrl || '',
    platform: r.platform || detectPlatform(r.original_url || ''),
    targetMode: r.target_mode || 'smart',
    title: r.title || 'Deep Link',
    folder: r.folder || r.project || '',
    project: r.folder || r.project || '',
    notes: '',
    description: r.description || '',
    imageUrl: r.image_url || '',
    userId: r.user_id || '',
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || new Date().toISOString(),
    clicks,
    stats: mergedStats,
  };
}

interface ClickAnalyticsDelta {
  os: 'ios' | 'android' | 'desktop';
  source: 'instagram' | 'tiktok' | 'facebook' | 'whatsapp' | 'other' | null;
  action: 'app_open' | 'browser_escape' | 'desktop_redirect';
}

function applyClickDelta(stats: NormalizedLinkStats, delta: ClickAnalyticsDelta): NormalizedLinkStats {
  const next = normalizeLinkStats(stats);
  if (delta.os === 'ios') next.iosClicks += 1;
  else if (delta.os === 'android') next.androidClicks += 1;
  else next.desktopClicks += 1;

  if (delta.source) {
    next.inAppBreaks[delta.source] += 1;
  }

  if (delta.action === 'app_open') {
    next.appOpens += 1;
  } else if (delta.action === 'browser_escape') {
    next.browserEscapes += 1;
  }
  return next;
}

async function recordClickAnalyticsInDB(
  slug: string,
  delta: ClickAnalyticsDelta
): Promise<{ clicks: number; stats: NormalizedLinkStats } | null> {
  const cleanSlug = slug.trim().toLowerCase();
  const alternateSlug = cleanSlug.includes('-')
    ? cleanSlug.replace(/-/g, '_')
    : cleanSlug.includes('_')
    ? cleanSlug.replace(/_/g, '-')
    : '';

  if (mysqlPool) {
    try {
      await ensureMySQLTableExists();
      const [rows]: any = await mysqlPool.query(
        'SELECT id, slug, clicks, stats, data FROM deep_links WHERE LOWER(slug) = ? OR LOWER(slug) = ? LIMIT 1',
        [cleanSlug, alternateSlug || cleanSlug]
      );
      if (Array.isArray(rows) && rows.length > 0) {
        const row = rows[0];
        let parsedData = row.data;
        if (typeof parsedData === 'string') {
          try {
            parsedData = JSON.parse(parsedData);
          } catch {
            parsedData = null;
          }
        }
        const currentStats = mergeLinkStats(row.stats, parsedData?.stats);
        const nextStats = applyClickDelta(currentStats, delta);
        const nextClicks = Number(row.clicks || 0) + 1;
        const nextData =
          parsedData && typeof parsedData === 'object'
            ? { ...parsedData, clicks: nextClicks, stats: nextStats }
            : null;

        if (nextData) {
          await mysqlPool.query(
            'UPDATE deep_links SET clicks = clicks + 1, stats = ?, data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [JSON.stringify(nextStats), JSON.stringify(nextData), row.id]
          );
        } else {
          await mysqlPool.query(
            'UPDATE deep_links SET clicks = clicks + 1, stats = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [JSON.stringify(nextStats), row.id]
          );
        }
        return { clicks: nextClicks, stats: nextStats };
      }
    } catch (err) {
      console.warn('MySQL recordClickAnalyticsInDB error:', err);
    }
  } else if (sqlClient) {
    try {
      await ensureTableExists();
      const rows = await sqlClient`
        SELECT slug, clicks, stats, data FROM public.deep_links
        WHERE LOWER(slug) = ${cleanSlug} OR LOWER(slug) = ${alternateSlug || cleanSlug}
        LIMIT 1;
      `;
      if (rows && rows.length > 0) {
        const row: any = rows[0];
        const currentStats = mergeLinkStats(row.stats, row.data?.stats);
        const nextStats = applyClickDelta(currentStats, delta);
        const nextClicks = Number(row.clicks || 0) + 1;
        const nextData =
          row.data && typeof row.data === 'object'
            ? { ...row.data, clicks: nextClicks, stats: nextStats }
            : row.data;
        await sqlClient`
          UPDATE public.deep_links
          SET clicks = clicks + 1,
              stats = ${JSON.stringify(nextStats)}::jsonb,
              data = ${JSON.stringify(nextData)}::jsonb,
              updated_at = NOW()
          WHERE slug = ${row.slug};
        `;
        return { clicks: nextClicks, stats: nextStats };
      }
    } catch (err) {
      console.warn('Postgres recordClickAnalyticsInDB error:', err);
    }
  } else if (supabase) {
    try {
      const { data } = await supabase
        .from('deep_links')
        .select('slug, clicks, stats, data')
        .ilike('slug', cleanSlug)
        .maybeSingle();
      if (data) {
        const currentStats = mergeLinkStats(data.stats, data.data?.stats);
        const nextStats = applyClickDelta(currentStats, delta);
        const nextClicks = Number(data.clicks || 0) + 1;
        const nextData =
          data.data && typeof data.data === 'object'
            ? { ...data.data, clicks: nextClicks, stats: nextStats }
            : data.data;
        await supabase
          .from('deep_links')
          .update({ clicks: nextClicks, stats: nextStats, data: nextData })
          .eq('slug', data.slug);
        return { clicks: nextClicks, stats: nextStats };
      }
    } catch (err) {
      console.warn('Supabase recordClickAnalyticsInDB error:', err);
    }
  }

  return null;
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(
    express.json({
      verify: (req: any, _res, buf) => {
        if (req.originalUrl?.includes('/api/webhooks/stripe')) {
          req.rawBody = buf.toString('utf8');
        }
      },
    })
  );
  app.use(express.static(path.resolve(__dirname, 'public')));

  // -------------------------------------------------------------
  // API Endpoints
  // -------------------------------------------------------------

  // Database status check
  // Database status check
  app.get('/api/database-status', async (req: Request, res: Response) => {
    // 1. Hostinger MySQL
    if (mysqlPool) {
      try {
        const tableReady = await ensureMySQLTableExists();
        return res.json({
          hasDatabase: true,
          hasMySQL: true,
          hasSupabase: false,
          hasPostgres: false,
          tableReady,
          message: tableReady
            ? 'Database Hostinger MySQL connesso e tabella deep_links attiva! I link sono salvati in modo permanente.'
            : 'Connessione a Hostinger MySQL stabilita. Configurazione tabella in corso...',
        });
      } catch (err: any) {
        return res.json({
          hasDatabase: true,
          hasMySQL: true,
          hasSupabase: false,
          hasPostgres: false,
          tableReady: false,
          error: err.message,
          message: 'Errore connessione Hostinger MySQL: verifica che Remote MySQL sia abilitato su Hostinger.',
        });
      }
    }

    if (!sqlClient && !supabase) {
      return res.json({
        hasDatabase: false,
        hasMySQL: false,
        hasSupabase: false,
        hasPostgres: false,
        tableReady: false,
        message: 'Nessun database configurato.',
      });
    }

    if (sqlClient) {
      try {
        const tableReady = await ensureTableExists();
        return res.json({
          hasDatabase: true,
          hasMySQL: false,
          hasSupabase: true,
          hasPostgres: true,
          tableReady,
          message: tableReady
            ? 'Database Supabase/PostgreSQL connesso e tabella deep_links attiva! I link sono salvati in modo permanente.'
            : 'Connessione al database stabilita. Configurazione tabella in corso...',
        });
      } catch (err: any) {
        console.warn('Database status check postgres error in server.ts:', err);
      }
    }

    try {
      const { data, error } = await supabase!.from('deep_links').select('slug').limit(1);
      if (error) {
        return res.json({
          hasDatabase: true,
          hasMySQL: false,
          hasSupabase: true,
          hasPostgres: false,
          tableReady: false,
          error: error.message,
          code: error.code,
          message: 'Supabase collegato! Serve eseguire lo script SQL per creare la tabella deep_links.',
        });
      }
      return res.json({
        hasDatabase: true,
        hasMySQL: false,
        hasSupabase: true,
        hasPostgres: false,
        tableReady: true,
        message: 'Supabase è attivo e la tabella deep_links è pronta per il salvataggio permanente.',
      });
    } catch (err: any) {
      return res.json({
        hasDatabase: true,
        hasMySQL: false,
        hasSupabase: true,
        hasPostgres: false,
        tableReady: false,
        error: err.message,
      });
    }
  });

  // -------------------------------------------------------------
  // AUTHENTICATION ENDPOINTS
  // -------------------------------------------------------------

  // Register new user (default to free plan, max 3 links)
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    const { email, password, name } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email e password sono obbligatori' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    if (password.length < 6) {
      return res.status(400).json({ error: 'La password deve contenere almeno 6 caratteri' });
    }

    try {
      if (mysqlPool) {
        await ensureMySQLTableExists();
        const [existing]: any = await mysqlPool.query(
          'SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1',
          [cleanEmail]
        );
        if (Array.isArray(existing) && existing.length > 0) {
          return res.status(400).json({ error: 'Un account con questa email esiste già. Effettua il login.' });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const newUserId = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        // Check if admin email
        const isOwner = cleanEmail === 'alessandro.diruscio@gmail.com';
        const plan = isOwner ? 'pro' : 'free';
        const maxLinks = isOwner ? 999999 : 3;

        await mysqlPool.query(
          'INSERT INTO users (id, email, password_hash, name, plan, status, max_links) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [newUserId, cleanEmail, passwordHash, name || cleanEmail.split('@')[0], plan, 'active', maxLinks]
        );

        const token = jwt.sign(
          { userId: newUserId, email: cleanEmail, plan, name: name || cleanEmail.split('@')[0] },
          JWT_SECRET,
          { expiresIn: '30d' }
        );

        return res.status(201).json({
          token,
          user: {
            id: newUserId,
            email: cleanEmail,
            name: name || cleanEmail.split('@')[0],
            plan,
            status: 'active',
            maxLinks,
            currentLinkCount: 0,
          },
        });
      }

      // Memory fallback if no MySQL
      const token = jwt.sign({ userId: 'usr_local', email: cleanEmail, plan: 'free' }, JWT_SECRET, {
        expiresIn: '30d',
      });
      return res.status(201).json({
        token,
        user: { id: 'usr_local', email: cleanEmail, name: name || '', plan: 'free', status: 'active', maxLinks: 3 },
      });
    } catch (err: any) {
      console.error('Registration error:', err);
      return res.status(500).json({ error: err.message || 'Errore durante la registrazione' });
    }
  });

  // Login
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email e password sono obbligatori' });
    }
    const cleanEmail = String(email).trim().toLowerCase();

    try {
      if (mysqlPool) {
        await ensureMySQLTableExists();
        const [rows]: any = await mysqlPool.query(
          'SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1',
          [cleanEmail]
        );
        if (!Array.isArray(rows) || rows.length === 0) {
          return res.status(401).json({ error: 'Credenziali non valide. Verifica email e password.' });
        }
        const user = rows[0];
        const match = await bcrypt.compare(password, user.password_hash);
        if (!match) {
          return res.status(401).json({ error: 'Credenziali non valide. Verifica email e password.' });
        }

        // Count user links
        const [countRes]: any = await mysqlPool.query(
          'SELECT COUNT(*) as count FROM deep_links WHERE user_id = ?',
          [user.id]
        );
        const currentLinkCount = countRes[0]?.count || 0;

        const token = jwt.sign(
          { userId: user.id, email: user.email, plan: user.plan, name: user.name },
          JWT_SECRET,
          { expiresIn: '30d' }
        );

        return res.json({
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            plan: user.plan,
            status: user.status,
            maxLinks: user.plan === 'pro' ? 999999 : Math.min(Number(user.max_links || 3), 3),
            currentLinkCount,
          },
        });
      }

      // Memory fallback
      const token = jwt.sign({ userId: 'usr_local', email: cleanEmail, plan: 'pro' }, JWT_SECRET, {
        expiresIn: '30d',
      });
      return res.json({
        token,
        user: { id: 'usr_local', email: cleanEmail, name: 'Alessandro', plan: 'pro', status: 'active', maxLinks: 999999 },
      });
    } catch (err: any) {
      console.error('Login error:', err);
      return res.status(500).json({ error: err.message || 'Errore durante il login' });
    }
  });

  // Get current user profile
  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Non autenticato' });
    }

    let currentLinkCount = 0;
    if (mysqlPool) {
      try {
        const [countRes]: any = await mysqlPool.query(
          'SELECT COUNT(*) as count FROM deep_links WHERE user_id = ?',
          [authUser.id]
        );
        currentLinkCount = countRes[0]?.count || 0;
      } catch {}
    }

    res.json({
      id: authUser.id,
      email: authUser.email,
      name: authUser.name,
      plan: authUser.plan,
      status: authUser.status,
      maxLinks: authUser.plan === 'pro' ? 999999 : Math.min(Number(authUser.max_links || 3), 3),
      currentLinkCount,
      billingProvider: authUser.billing_provider || '',
      billingInterval: authUser.billing_interval || '',
      hasStripeCustomer: Boolean(authUser.stripe_customer_id),
    });
  });

  // Request password reset email
  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    const { email } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!cleanEmail || cleanEmail.length > 191 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Inserisci un indirizzo email valido.' });
    }

    const clientIp = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
    if (!checkResetRateLimit(`forgot:ip:${clientIp}`) || !checkResetRateLimit(`forgot:email:${cleanEmail}`)) {
      return res.status(429).json({ error: 'Troppi tentativi ravvicinati. Attendi qualche minuto e riprova.' });
    }

    if (!mysqlPool) {
      return res.status(503).json({ error: 'Database non disponibile per il recupero password.' });
    }

    if (!hasEmailProviderConfigured()) {
      return res.status(503).json({
        error: 'L\'invio email non è ancora configurato sul server. Se hai già ricevuto un codice di reset, clicca su "Ho già un codice di reset".',
        emailNotConfigured: true,
      });
    }

    try {
      await ensureMySQLTableExists();
      const [rows]: any = await mysqlPool.query(
        'SELECT id, email, name FROM users WHERE LOWER(email) = ? LIMIT 1',
        [cleanEmail]
      );

      if (Array.isArray(rows) && rows.length > 0) {
        const user = rows[0];
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const resetId = `rst_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

        await mysqlPool.query(
          'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
          [user.id]
        );

        await mysqlPool.query(
          'INSERT INTO password_resets (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))',
          [resetId, user.id, tokenHash]
        );

        const baseUrl = getSafeBaseUrl(req);
        const resetUrl = `${baseUrl}/?resetToken=${encodeURIComponent(rawToken)}`;

        await sendPasswordResetEmail({
          to: user.email,
          name: user.name || user.email.split('@')[0],
          resetUrl,
          resetToken: rawToken,
        });
      }

      return res.json({
        success: true,
        message: 'Se esiste un account associato a questa email, abbiamo inviato un link per reimpostare la password.',
      });
    } catch (err: any) {
      console.error('Forgot password error:', err);
      return res.status(500).json({ error: 'Impossibile inviare l\'email di recupero. Verifica la configurazione email e riprova.' });
    }
  });

  // Complete password reset using single-use token
  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    const { token, newPassword } = req.body || {};
    const cleanToken = typeof token === 'string' ? token.trim() : '';
    const cleanPassword = typeof newPassword === 'string' ? newPassword : '';

    if (!cleanToken || cleanToken.length < 16 || cleanToken.length > 256) {
      return res.status(400).json({ error: 'Codice o link di reset non valido.' });
    }
    if (cleanPassword.length < 6 || cleanPassword.length > 128) {
      return res.status(400).json({ error: 'La nuova password deve contenere tra 6 e 128 caratteri.' });
    }

    const clientIp = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
    if (!checkResetRateLimit(`reset:ip:${clientIp}`, 10)) {
      return res.status(429).json({ error: 'Troppi tentativi ravvicinati. Attendi qualche minuto e riprova.' });
    }

    if (!mysqlPool) {
      return res.status(503).json({ error: 'Database non disponibile.' });
    }

    try {
      await ensureMySQLTableExists();
      const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');

      const [rows]: any = await mysqlPool.query(
        `SELECT pr.id AS reset_id, u.id, u.email, u.name, u.plan, u.status, u.max_links
         FROM password_resets pr
         JOIN users u ON u.id = pr.user_id
         WHERE pr.token_hash = ? AND pr.used_at IS NULL AND pr.expires_at > NOW()
         LIMIT 1`,
        [tokenHash]
      );

      if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(400).json({ error: 'Il link o codice di reset non è valido oppure è scaduto.' });
      }

      const record = rows[0];

      // Atomically mark token as used before updating password to prevent replay
      const [claimRes]: any = await mysqlPool.query(
        'UPDATE password_resets SET used_at = NOW() WHERE id = ? AND used_at IS NULL',
        [record.reset_id]
      );
      if (!claimRes || claimRes.affectedRows !== 1) {
        return res.status(400).json({ error: 'Questo codice di reset è già stato utilizzato.' });
      }

      const passwordHash = await bcrypt.hash(cleanPassword, 10);
      await mysqlPool.query(
        'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [passwordHash, record.id]
      );

      // Invalidate any other pending reset tokens for this user
      await mysqlPool.query(
        'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
        [record.id]
      );

      const [countRes]: any = await mysqlPool.query(
        'SELECT COUNT(*) as count FROM deep_links WHERE user_id = ?',
        [record.id]
      );
      const currentLinkCount = countRes[0]?.count || 0;

      const authJwt = jwt.sign(
        { userId: record.id, email: record.email, plan: record.plan, name: record.name },
        JWT_SECRET,
        { expiresIn: '30d' }
      );

      return res.json({
        success: true,
        message: 'Password aggiornata con successo!',
        token: authJwt,
        user: {
          id: record.id,
          email: record.email,
          name: record.name,
          plan: record.plan,
          status: record.status,
          maxLinks: record.plan === 'pro' ? 999999 : Math.min(Number(record.max_links || 3), 3),
          currentLinkCount,
        },
      });
    } catch (err: any) {
      console.error('Reset password error:', err);
      return res.status(500).json({ error: 'Errore durante il salvataggio della nuova password.' });
    }
  });

  // -------------------------------------------------------------
  // STRIPE & PAYPAL BILLING ENDPOINTS (10 EUR/mese · 100 EUR/anno)
  // -------------------------------------------------------------

  const activateProSubscription = async (params: {
    userId?: string;
    email?: string;
    provider: 'stripe' | 'paypal';
    externalId: string;
    interval: BillingInterval;
    amountCents: number;
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
    paypalOrderId?: string;
  }) => {
    if (!mysqlPool) return;
    await ensureMySQLTableExists();

    const cleanEmail = (params.email || '').trim().toLowerCase();
    const cleanUserId = (params.userId || '').trim();

    if (cleanUserId) {
      await mysqlPool.query(
        `UPDATE users
         SET plan = 'pro',
             status = 'active',
             max_links = 999999,
             billing_provider = ?,
             billing_interval = ?,
             stripe_customer_id = COALESCE(NULLIF(?, ''), stripe_customer_id),
             stripe_subscription_id = COALESCE(NULLIF(?, ''), stripe_subscription_id),
             paypal_order_id = COALESCE(NULLIF(?, ''), paypal_order_id),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          params.provider,
          params.interval,
          params.stripeCustomerId || '',
          params.stripeSubscriptionId || '',
          params.paypalOrderId || '',
          cleanUserId,
        ]
      );
    } else if (cleanEmail) {
      await mysqlPool.query(
        `UPDATE users
         SET plan = 'pro',
             status = 'active',
             max_links = 999999,
             billing_provider = ?,
             billing_interval = ?,
             stripe_customer_id = COALESCE(NULLIF(?, ''), stripe_customer_id),
             stripe_subscription_id = COALESCE(NULLIF(?, ''), stripe_subscription_id),
             paypal_order_id = COALESCE(NULLIF(?, ''), paypal_order_id),
             updated_at = CURRENT_TIMESTAMP
         WHERE LOWER(email) = ?`,
        [
          params.provider,
          params.interval,
          params.stripeCustomerId || '',
          params.stripeSubscriptionId || '',
          params.paypalOrderId || '',
          cleanEmail,
        ]
      );
    }

    try {
      const paymentId = `pay_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      await mysqlPool.query(
        `INSERT IGNORE INTO payments (id, user_id, email, provider, external_id, billing_interval, amount_cents, currency, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'EUR', 'completed')`,
        [
          paymentId,
          cleanUserId,
          cleanEmail,
          params.provider,
          params.externalId,
          params.interval,
          params.amountCents,
        ]
      );
    } catch (err) {
      console.warn('Payment ledger insert warning:', err);
    }
  };

  // Public safe billing config (never leaks secrets)
  app.get('/api/billing/config', (_req: Request, res: Response) => {
    const stripeConfigured = Boolean((process.env.STRIPE_SECRET_KEY || '').trim());
    const paypalClientId = (process.env.PAYPAL_CLIENT_ID || '').trim();
    const paypalSecretConfigured = Boolean((process.env.PAYPAL_CLIENT_SECRET || '').trim());
    const paypalConfigured = Boolean(paypalClientId && paypalSecretConfigured);

    res.json({
      currency: 'EUR',
      plans: {
        monthly: { amount: 10, label: 'Mensile', interval: 'monthly' },
        annual: { amount: 100, label: 'Annuale', interval: 'annual', savings: 20 },
      },
      stripeConfigured,
      paypalConfigured,
      paypalClientId: paypalConfigured ? paypalClientId : '',
      paypalMode: (process.env.PAYPAL_MODE || 'live').toLowerCase() === 'sandbox' ? 'sandbox' : 'live',
    });
  });

  // Create Stripe Checkout Session (authenticated, server-enforced price)
  app.post('/api/billing/stripe/checkout-session', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Accedi al tuo account per procedere con il pagamento.' });
    }

    const stripeSecretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
    if (!stripeSecretKey) {
      return res.status(503).json({
        error: 'Stripe non è ancora configurato. Aggiungi STRIPE_SECRET_KEY nelle variabili d’ambiente del server.',
        code: 'STRIPE_NOT_CONFIGURED',
      });
    }

    const intervalRaw = String(req.body?.interval || 'monthly').toLowerCase();
    if (intervalRaw !== 'monthly' && intervalRaw !== 'annual') {
      return res.status(400).json({ error: 'Piano non valido. Scegli mensile (10 €) o annuale (100 €).' });
    }
    const plan = PRO_PLANS[intervalRaw as BillingInterval];
    const origin = getSafeRequestOrigin(req);

    const configuredPriceId =
      plan.interval === 'annual'
        ? (process.env.STRIPE_PRICE_ID_ANNUAL || '').trim()
        : (process.env.STRIPE_PRICE_ID_MONTHLY || '').trim();

    const form = new URLSearchParams();
    form.set('mode', 'subscription');
    form.set('success_url', `${origin}/?checkout=success&provider=stripe&session_id={CHECKOUT_SESSION_ID}`);
    form.set('cancel_url', `${origin}/?checkout=canceled&provider=stripe`);
    form.set('client_reference_id', authUser.id);
    form.set('customer_email', authUser.email);
    form.set('allow_promotion_codes', 'true');
    form.set('metadata[userId]', authUser.id);
    form.set('metadata[email]', authUser.email);
    form.set('metadata[interval]', plan.interval);
    form.set('subscription_data[metadata][userId]', authUser.id);
    form.set('subscription_data[metadata][email]', authUser.email);
    form.set('subscription_data[metadata][interval]', plan.interval);

    if (configuredPriceId) {
      form.set('line_items[0][price]', configuredPriceId);
      form.set('line_items[0][quantity]', '1');
    } else {
      form.set('line_items[0][price_data][currency]', plan.currency);
      form.set('line_items[0][price_data][unit_amount]', String(plan.amountCents));
      form.set('line_items[0][price_data][recurring][interval]', plan.stripeInterval);
      form.set('line_items[0][price_data][product_data][name]', plan.label);
      form.set('line_items[0][price_data][product_data][description]', plan.description);
      form.set('line_items[0][quantity]', '1');
    }

    try {
      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data: any = await stripeRes.json().catch(() => ({}));
      if (!stripeRes.ok || !data.url) {
        return res.status(502).json({
          error: data.error?.message || 'Impossibile creare la sessione di pagamento Stripe.',
        });
      }
      return res.json({ url: data.url, sessionId: data.id });
    } catch (err: any) {
      console.error('Stripe checkout session error:', err);
      return res.status(500).json({ error: 'Errore di connessione con Stripe. Riprova tra poco.' });
    }
  });

  // Verify Stripe Checkout Session upon return and unlock PRO
  app.get('/api/billing/stripe/verify-session', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Autenticazione richiesta' });
    }

    const stripeSecretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
    if (!stripeSecretKey) {
      return res.status(503).json({ error: 'Stripe non configurato sul server.' });
    }

    const sessionId = String(req.query.session_id || '').trim();
    if (!/^cs_(test|live)_[A-Za-z0-9_]+$/.test(sessionId)) {
      return res.status(400).json({ error: 'ID sessione Stripe non valido.' });
    }

    try {
      const stripeRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
        {
          headers: { Authorization: `Bearer ${stripeSecretKey}` },
        }
      );
      const session: any = await stripeRes.json().catch(() => ({}));
      if (!stripeRes.ok || !session.id) {
        return res.status(400).json({ error: 'Impossibile verificare la sessione Stripe.' });
      }

      const sessionEmail = String(session.customer_email || session.customer_details?.email || '').toLowerCase();
      const belongsToUser =
        session.client_reference_id === authUser.id ||
        session.metadata?.userId === authUser.id ||
        (sessionEmail && sessionEmail === String(authUser.email || '').toLowerCase());

      if (!belongsToUser) {
        return res.status(403).json({ error: 'Questa sessione di pagamento non appartiene al tuo account.' });
      }

      if (session.payment_status !== 'paid') {
        return res.status(402).json({ error: 'Il pagamento non risulta ancora completato.', status: session.payment_status });
      }

      const interval: BillingInterval = session.metadata?.interval === 'annual' ? 'annual' : 'monthly';
      const amountCents = Number(session.amount_total || PRO_PLANS[interval].amountCents);

      await activateProSubscription({
        userId: authUser.id,
        email: authUser.email,
        provider: 'stripe',
        externalId: session.id,
        interval,
        amountCents,
        stripeCustomerId: typeof session.customer === 'string' ? session.customer : '',
        stripeSubscriptionId: typeof session.subscription === 'string' ? session.subscription : '',
      });

      return res.json({ success: true, plan: 'pro', interval, provider: 'stripe' });
    } catch (err: any) {
      console.error('Stripe verify-session error:', err);
      return res.status(500).json({ error: 'Errore durante la verifica del pagamento Stripe.' });
    }
  });

  // Stripe Customer Billing Portal (for existing Stripe PRO subscribers)
  app.post('/api/billing/stripe/portal', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Autenticazione richiesta' });
    }
    const stripeSecretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
    if (!stripeSecretKey) {
      return res.status(503).json({ error: 'Stripe non configurato sul server.' });
    }
    const customerId = String(authUser.stripe_customer_id || '').trim();
    if (!customerId) {
      return res.status(400).json({ error: 'Nessun abbonamento Stripe collegato a questo account.' });
    }

    try {
      const origin = getSafeRequestOrigin(req);
      const form = new URLSearchParams();
      form.set('customer', customerId);
      form.set('return_url', `${origin}/`);
      const stripeRes = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data: any = await stripeRes.json().catch(() => ({}));
      if (!stripeRes.ok || !data.url) {
        return res.status(502).json({ error: data.error?.message || 'Impossibile aprire il portale di fatturazione.' });
      }
      return res.json({ url: data.url });
    } catch (err: any) {
      console.error('Stripe billing portal error:', err);
      return res.status(500).json({ error: 'Errore durante apertura portale Stripe.' });
    }
  });

  // Stripe Webhook (HMAC-SHA256 verified)
  app.post('/api/webhooks/stripe', async (req: Request, res: Response) => {
    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      return res.status(503).json({ error: 'STRIPE_WEBHOOK_SECRET non configurato.' });
    }

    const sigHeader = String(req.headers['stripe-signature'] || '');
    const rawBody = (req as any).rawBody || '';
    if (!verifyStripeWebhookSignature(rawBody, sigHeader, webhookSecret)) {
      return res.status(400).json({ error: 'Firma webhook Stripe non valida.' });
    }

    const event = req.body || {};
    const eventType = String(event.type || '');
    const obj = event.data?.object || {};

    try {
      if (eventType === 'checkout.session.completed' && obj.payment_status === 'paid') {
        const interval: BillingInterval = obj.metadata?.interval === 'annual' ? 'annual' : 'monthly';
        await activateProSubscription({
          userId: String(obj.client_reference_id || obj.metadata?.userId || ''),
          email: String(obj.customer_email || obj.customer_details?.email || obj.metadata?.email || ''),
          provider: 'stripe',
          externalId: String(obj.id || `evt_${Date.now()}`),
          interval,
          amountCents: Number(obj.amount_total || PRO_PLANS[interval].amountCents),
          stripeCustomerId: typeof obj.customer === 'string' ? obj.customer : '',
          stripeSubscriptionId: typeof obj.subscription === 'string' ? obj.subscription : '',
        });
      } else if (eventType === 'customer.subscription.deleted' && mysqlPool) {
        const subId = String(obj.id || '');
        const customerId = String(obj.customer || '');
        await ensureMySQLTableExists();
        if (subId) {
          await mysqlPool.query(
            `UPDATE users SET plan = 'free', status = 'canceled', max_links = 3, updated_at = CURRENT_TIMESTAMP
             WHERE stripe_subscription_id = ? OR (stripe_customer_id != '' AND stripe_customer_id = ?)`,
            [subId, customerId]
          );
        }
      }
      return res.json({ received: true });
    } catch (err: any) {
      console.error('Stripe webhook handling error:', err);
      return res.status(500).json({ error: 'Errore gestione evento Stripe.' });
    }
  });

  // Create PayPal Order (authenticated, server-enforced EUR price)
  app.post('/api/billing/paypal/create-order', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Accedi al tuo account per procedere con PayPal.' });
    }

    const intervalRaw = String(req.body?.interval || 'monthly').toLowerCase();
    if (intervalRaw !== 'monthly' && intervalRaw !== 'annual') {
      return res.status(400).json({ error: 'Piano non valido. Scegli mensile (10 €) o annuale (100 €).' });
    }
    const plan = PRO_PLANS[intervalRaw as BillingInterval];

    try {
      const accessToken = await getPayPalAccessToken();
      const origin = getSafeRequestOrigin(req);
      const orderRes = await fetch(`${getPayPalApiBase()}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: plan.interval,
              custom_id: authUser.id,
              description: plan.description,
              amount: {
                currency_code: plan.currencyUpper,
                value: plan.amountDecimal,
              },
            },
          ],
          application_context: {
            brand_name: 'SmartJump',
            locale: 'it-IT',
            landing_page: 'LOGIN',
            user_action: 'PAY_NOW',
            return_url: `${origin}/?checkout=success&provider=paypal`,
            cancel_url: `${origin}/?checkout=canceled&provider=paypal`,
          },
        }),
      });

      const order: any = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok || !order.id) {
        return res.status(502).json({
          error: order.message || 'Impossibile creare l’ordine PayPal.',
        });
      }

      const approveLink = Array.isArray(order.links)
        ? order.links.find((l: any) => l.rel === 'approve')?.href || ''
        : '';

      return res.json({ id: order.id, approveUrl: approveLink });
    } catch (err: any) {
      const notConfigured = String(err?.message || '').includes('non è ancora configurato');
      return res.status(notConfigured ? 503 : 500).json({
        error: err?.message || 'Errore durante la creazione dell’ordine PayPal.',
        code: notConfigured ? 'PAYPAL_NOT_CONFIGURED' : 'PAYPAL_ERROR',
      });
    }
  });

  // Capture & verify PayPal Order on server and unlock PRO
  app.post('/api/billing/paypal/capture-order', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Autenticazione richiesta' });
    }

    const orderId = String(req.body?.orderId || '').trim();
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(orderId)) {
      return res.status(400).json({ error: 'ID ordine PayPal non valido.' });
    }

    try {
      const accessToken = await getPayPalAccessToken();
      const captureRes = await fetch(
        `${getPayPalApiBase()}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data: any = await captureRes.json().catch(() => ({}));
      if (!captureRes.ok || data.status !== 'COMPLETED') {
        return res.status(402).json({
          error: data.message || 'Il pagamento PayPal non è stato completato.',
          status: data.status || 'FAILED',
        });
      }

      const unit = data.purchase_units?.[0];
      const capture = unit?.payments?.captures?.[0];
      const paidCurrency = String(capture?.amount?.currency_code || '').toUpperCase();
      const paidValue = Number(capture?.amount?.value || 0);
      const customId = String(capture?.custom_id || unit?.custom_id || '');

      if (customId && customId !== authUser.id) {
        return res.status(403).json({ error: 'Questo ordine PayPal non appartiene al tuo account.' });
      }
      if (paidCurrency !== 'EUR' || (Math.abs(paidValue - 10) > 0.01 && Math.abs(paidValue - 100) > 0.01)) {
        return res.status(400).json({ error: 'Importo o valuta del pagamento non validi.' });
      }

      const interval: BillingInterval = Math.abs(paidValue - 100) <= 0.01 ? 'annual' : 'monthly';

      await activateProSubscription({
        userId: authUser.id,
        email: authUser.email,
        provider: 'paypal',
        externalId: String(capture?.id || orderId),
        interval,
        amountCents: Math.round(paidValue * 100),
        paypalOrderId: orderId,
      });

      return res.json({ success: true, plan: 'pro', interval, provider: 'paypal' });
    } catch (err: any) {
      console.error('PayPal capture-order error:', err);
      return res.status(500).json({ error: err?.message || 'Errore durante la conferma del pagamento PayPal.' });
    }
  });

  // -------------------------------------------------------------
  // FOLDERS ENDPOINTS (Authenticated standalone folder management)
  // -------------------------------------------------------------

  app.get('/api/folders', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Autenticazione richiesta' });
    }

    if (!mysqlPool) {
      return res.json([]);
    }

    try {
      await ensureMySQLTableExists();
      const isOwner = authUser.email === 'alessandro.diruscio@gmail.com';
      const [rows]: any = isOwner
        ? await mysqlPool.query('SELECT DISTINCT name FROM folders ORDER BY name ASC LIMIT 200')
        : await mysqlPool.query('SELECT name FROM folders WHERE user_id = ? ORDER BY name ASC LIMIT 200', [authUser.id]);

      const names = Array.isArray(rows)
        ? rows.map((r: any) => String(r.name || '').trim()).filter(Boolean)
        : [];
      return res.json(names);
    } catch (err: any) {
      console.error('GET /api/folders error:', err);
      return res.status(500).json({ error: 'Errore nel caricamento delle cartelle' });
    }
  });

  app.post('/api/folders', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Autenticazione richiesta' });
    }

    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!rawName || rawName.length > 80 || rawName.toLowerCase() === 'no project') {
      return res.status(400).json({ error: 'Inserisci un nome cartella valido (max 80 caratteri).' });
    }

    if (!mysqlPool) {
      return res.status(201).json({ name: rawName });
    }

    try {
      await ensureMySQLTableExists();
      const folderId = `fld_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      await mysqlPool.query(
        'INSERT IGNORE INTO folders (id, user_id, name) VALUES (?, ?, ?)',
        [folderId, authUser.id, rawName]
      );
      return res.status(201).json({ id: folderId, name: rawName });
    } catch (err: any) {
      console.error('POST /api/folders error:', err);
      return res.status(500).json({ error: 'Errore durante la creazione della cartella' });
    }
  });

  app.put('/api/folders', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Autenticazione richiesta' });
    }

    const oldName = typeof req.body?.oldName === 'string' ? req.body.oldName.trim() : '';
    const newName = typeof req.body?.newName === 'string' ? req.body.newName.trim() : '';
    if (!oldName || !newName || newName.length > 80 || newName.toLowerCase() === 'no project') {
      return res.status(400).json({ error: 'Nome cartella non valido.' });
    }

    // Update local linksCache
    linksCache = linksCache.map((l) => {
      const f = l.folder || l.project || '';
      if (f.toLowerCase() === oldName.toLowerCase()) {
        return { ...l, folder: newName, project: newName, updatedAt: new Date().toISOString() };
      }
      return l;
    });
    saveLinks(linksCache);

    if (!mysqlPool) {
      return res.json({ success: true, oldName, newName });
    }

    try {
      await ensureMySQLTableExists();
      const isOwner = authUser.email === 'alessandro.diruscio@gmail.com';

      if (isOwner) {
        await mysqlPool.query('DELETE FROM folders WHERE LOWER(name) = ?', [oldName.toLowerCase()]);
      } else {
        await mysqlPool.query('DELETE FROM folders WHERE user_id = ? AND LOWER(name) = ?', [authUser.id, oldName.toLowerCase()]);
      }
      const folderId = `fld_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      await mysqlPool.query('INSERT IGNORE INTO folders (id, user_id, name) VALUES (?, ?, ?)', [folderId, authUser.id, newName]);

      // Update links belonging to this folder (both columns and JSON data)
      const [linkRows]: any = isOwner
        ? await mysqlPool.query('SELECT id, data FROM deep_links WHERE LOWER(folder) = ? OR LOWER(project) = ?', [oldName.toLowerCase(), oldName.toLowerCase()])
        : await mysqlPool.query('SELECT id, data FROM deep_links WHERE user_id = ? AND (LOWER(folder) = ? OR LOWER(project) = ?)', [authUser.id, oldName.toLowerCase(), oldName.toLowerCase()]);

      if (Array.isArray(linkRows)) {
        for (const row of linkRows) {
          let parsed = row.data;
          if (typeof parsed === 'string') {
            try { parsed = JSON.parse(parsed); } catch {}
          }
          const updatedData = parsed && typeof parsed === 'object'
            ? { ...parsed, folder: newName, project: newName, updatedAt: new Date().toISOString() }
            : null;
          if (updatedData) {
            await mysqlPool.query(
              'UPDATE deep_links SET folder = ?, project = ?, data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              [newName, newName, JSON.stringify(updatedData), row.id]
            );
          } else {
            await mysqlPool.query(
              'UPDATE deep_links SET folder = ?, project = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              [newName, newName, row.id]
            );
          }
        }
      }

      return res.json({ success: true, oldName, newName });
    } catch (err: any) {
      console.error('PUT /api/folders error:', err);
      return res.status(500).json({ error: 'Errore durante la rinomina della cartella' });
    }
  });

  app.delete('/api/folders', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Autenticazione richiesta' });
    }

    const rawName = typeof req.query?.name === 'string'
      ? req.query.name.trim()
      : (typeof req.body?.name === 'string' ? req.body.name.trim() : '');
    if (!rawName) {
      return res.status(400).json({ error: 'Nome cartella obbligatorio.' });
    }

    // Clear folder from local linksCache (never delete links)
    linksCache = linksCache.map((l) => {
      const f = l.folder || l.project || '';
      if (f.toLowerCase() === rawName.toLowerCase()) {
        return { ...l, folder: '', project: '', updatedAt: new Date().toISOString() };
      }
      return l;
    });
    saveLinks(linksCache);

    if (!mysqlPool) {
      return res.json({ success: true, name: rawName });
    }

    try {
      await ensureMySQLTableExists();
      const isOwner = authUser.email === 'alessandro.diruscio@gmail.com';

      if (isOwner) {
        await mysqlPool.query('DELETE FROM folders WHERE LOWER(name) = ?', [rawName.toLowerCase()]);
      } else {
        await mysqlPool.query('DELETE FROM folders WHERE user_id = ? AND LOWER(name) = ?', [authUser.id, rawName.toLowerCase()]);
      }

      const [linkRows]: any = isOwner
        ? await mysqlPool.query('SELECT id, data FROM deep_links WHERE LOWER(folder) = ? OR LOWER(project) = ?', [rawName.toLowerCase(), rawName.toLowerCase()])
        : await mysqlPool.query('SELECT id, data FROM deep_links WHERE user_id = ? AND (LOWER(folder) = ? OR LOWER(project) = ?)', [authUser.id, rawName.toLowerCase(), rawName.toLowerCase()]);

      if (Array.isArray(linkRows)) {
        for (const row of linkRows) {
          let parsed = row.data;
          if (typeof parsed === 'string') {
            try { parsed = JSON.parse(parsed); } catch {}
          }
          const updatedData = parsed && typeof parsed === 'object'
            ? { ...parsed, folder: '', project: '', updatedAt: new Date().toISOString() }
            : null;
          if (updatedData) {
            await mysqlPool.query(
              'UPDATE deep_links SET folder = ?, project = ?, data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              ['', '', JSON.stringify(updatedData), row.id]
            );
          } else {
            await mysqlPool.query(
              'UPDATE deep_links SET folder = ?, project = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              ['', '', row.id]
            );
          }
        }
      }

      return res.json({ success: true, name: rawName });
    } catch (err: any) {
      console.error('DELETE /api/folders error:', err);
      return res.status(500).json({ error: 'Errore durante l\'eliminazione della cartella' });
    }
  });

  // -------------------------------------------------------------
  // DEEP LINKS ENDPOINTS
  // -------------------------------------------------------------

  // List all deep links (Filtered by user if authenticated)
  app.get('/api/links', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);

    if (mysqlPool) {
      try {
        await ensureMySQLTableExists();

        let query = 'SELECT * FROM deep_links ORDER BY created_at DESC LIMIT 200';
        let queryParams: any[] = [];

        // If authenticated and not owner/admin: filter strictly by user_id
        if (authUser && authUser.email !== 'alessandro.diruscio@gmail.com') {
          query = 'SELECT * FROM deep_links WHERE user_id = ? ORDER BY created_at DESC LIMIT 200';
          queryParams = [authUser.id];
        }

        const [rows]: any = await mysqlPool.query(query, queryParams);
        if (Array.isArray(rows) && rows.length > 0) {
          const links = rows
            .map((r: any) => hydrateMySQLRow(r))
            .filter((l: any) => l && !SAMPLE_SLUGS.has((l.slug || '').toLowerCase()));
          linksCache = links;
          saveLinks(linksCache);
          return res.json(links);
        }
      } catch (err) {
        console.warn('MySQL get links in server.ts error:', err);
      }
    } else if (sqlClient) {
      try {
        await ensureTableExists();
        const rows = await sqlClient`SELECT * FROM public.deep_links ORDER BY created_at DESC LIMIT 200;`;
        if (rows) {
          const links = rows
            .map((row: any) => row.data)
            .filter((l: any) => l && !SAMPLE_SLUGS.has((l.slug || '').toLowerCase()));
          return res.json(links);
        }
      } catch {}
    } else if (supabase) {
      try {
        const { data, error } = await supabase.from('deep_links').select('*');
        if (!error && Array.isArray(data)) {
          const links = data
            .map((row: any) => row.data)
            .filter((l: any) => l && !SAMPLE_SLUGS.has((l.slug || '').toLowerCase()));
          return res.json(links);
        }
      } catch {}
    }
    res.json(linksCache.filter((l) => !SAMPLE_SLUGS.has((l.slug || '').toLowerCase())));
  });

  // Get single link
  app.get('/api/links/:idOrSlug', (req: Request, res: Response) => {
    const { idOrSlug } = req.params;
    const link = linksCache.find((l) => l.id === idOrSlug || l.slug === idOrSlug);
    if (!link) {
      return res.status(404).json({ error: 'Link non trovato' });
    }
    res.json(link);
  });

  // Bulk sync from localStorage to database
  app.post('/api/links/sync', async (req: Request, res: Response) => {
    const linksToSync = Array.isArray(req.body) ? req.body : (req.body?.links || []);
    const syncedSlugs: string[] = [];

    for (const item of linksToSync) {
      if (!item.slug || !item.originalUrl) continue;
      const cleanSlug = item.slug.trim();
      const norm: DeepLink = {
        id: item.id || `link_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        slug: cleanSlug,
        originalUrl: item.originalUrl.trim(),
        platform: item.platform || detectPlatform(item.originalUrl),
        targetMode: item.targetMode || 'smart',
        title: item.title || 'Deep Link',
        folder: item.folder || item.project || '',
        project: item.folder || item.project || '',
        notes: typeof item.notes === 'string' ? item.notes.trim().slice(0, 500) : '',
        description: item.description || '',
        imageUrl: item.imageUrl || '',
        createdAt: item.createdAt || new Date().toISOString(),
        updatedAt: item.updatedAt || new Date().toISOString(),
        clicks: Number(item.clicks || 0),
        stats: item.stats || {
          iosClicks: 0,
          androidClicks: 0,
          desktopClicks: 0,
          inAppBreaks: { instagram: 0, tiktok: 0, facebook: 0, whatsapp: 0, other: 0 },
          appOpens: 0,
          browserEscapes: 0,
        },
      };

      const idx = linksCache.findIndex((l) => l.slug.toLowerCase() === cleanSlug.toLowerCase());
      if (idx !== -1) {
        linksCache[idx] = { ...linksCache[idx], ...norm };
      } else {
        linksCache.unshift(norm);
      }

      if (mysqlPool) {
        try {
          await ensureMySQLTableExists();
          await mysqlPool.query(
            `INSERT INTO deep_links (
              id, slug, original_url, platform, target_mode, title, folder, project, description, image_url, clicks, stats, data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
              slug = VALUES(slug),
              original_url = VALUES(original_url),
              platform = VALUES(platform),
              target_mode = VALUES(target_mode),
              title = VALUES(title),
              folder = VALUES(folder),
              project = VALUES(project),
              description = VALUES(description),
              image_url = VALUES(image_url),
              data = VALUES(data),
              updated_at = CURRENT_TIMESTAMP`,
            [
              norm.id,
              norm.slug.toLowerCase(),
              norm.originalUrl,
              norm.platform,
              norm.targetMode,
              norm.title,
              norm.folder || norm.project || '',
              norm.folder || norm.project || '',
              norm.description || '',
              norm.imageUrl || '',
              norm.clicks || 0,
              JSON.stringify(norm.stats || {}),
              JSON.stringify(norm),
            ]
          );
        } catch (err) {
          console.warn('Hostinger MySQL sync upsert failed in server.ts:', err);
        }
      }

      if (sqlClient) {
        try {
          await ensureTableExists();
          await sqlClient`
            INSERT INTO public.deep_links (
              slug, id, original_url, platform, target_mode, title, folder, description, image_url, clicks, stats, data, updated_at
            ) VALUES (
              ${norm.slug.toLowerCase()},
              ${norm.id},
              ${norm.originalUrl},
              ${norm.platform},
              ${norm.targetMode},
              ${norm.title},
              ${norm.folder || norm.project || ''},
              ${norm.description || ''},
              ${norm.imageUrl || ''},
              ${norm.clicks},
              ${JSON.stringify(norm.stats)},
              ${JSON.stringify(norm)},
              NOW()
            )
            ON CONFLICT (slug) DO UPDATE SET
              original_url = EXCLUDED.original_url,
              platform = EXCLUDED.platform,
              target_mode = EXCLUDED.target_mode,
              title = EXCLUDED.title,
              folder = EXCLUDED.folder,
              description = EXCLUDED.description,
              image_url = EXCLUDED.image_url,
              data = EXCLUDED.data,
              updated_at = NOW();
          `;
        } catch (err) {
          console.warn('Direct postgres upsert failed in sync:', err);
        }
      } else if (supabase) {
        await supabase.from('deep_links').upsert(
          {
            slug: norm.slug.toLowerCase(),
            id: norm.id,
            original_url: norm.originalUrl,
            platform: norm.platform,
            target_mode: norm.targetMode,
            title: norm.title,
            description: norm.description,
            image_url: norm.imageUrl || '',
            clicks: norm.clicks,
            stats: norm.stats,
            data: norm,
          },
          { onConflict: 'slug' }
        );
      }
      syncedSlugs.push(cleanSlug);
    }
    saveLinks(linksCache);
    res.json({ success: true, count: syncedSlugs.length, slugs: syncedSlugs });
  });

  // Create deep link
  app.post('/api/links', async (req: Request, res: Response) => {
    const { originalUrl, slug: customSlug, targetMode, title, folder, project, notes, description, imageUrl, utm } = req.body;

    if (!originalUrl) {
      return res.status(400).json({ error: 'URL di destinazione obbligatorio' });
    }

    const authUser = await getAuthUser(req);
    const userId = authUser ? authUser.id : '';

    // Enforce Free limit (max 3 links)
    if (authUser && authUser.plan === 'free') {
      const freeLimit = Math.min(Number(authUser.max_links || 3), 3);
      let count = 0;
      if (mysqlPool) {
        try {
          const [c]: any = await mysqlPool.query(
            'SELECT COUNT(*) as count FROM deep_links WHERE user_id = ?',
            [authUser.id]
          );
          count = c[0]?.count || 0;
        } catch {}
      } else {
        count = linksCache.filter((l) => l.userId === authUser.id).length;
      }

      if (count >= freeLimit) {
        return res.status(403).json({
          error: `Hai raggiunto il limite di ${freeLimit} deep link per il Piano Free. Attiva il Piano PRO per link illimitati e statistiche complete!`,
          upgradeRequired: true,
          currentCount: count,
          maxLinks: freeLimit,
        });
      }
    }

    const platform = detectPlatform(originalUrl);
    let finalSlug = slugify(customSlug || title || platform);
    if (!finalSlug) finalSlug = Math.random().toString(36).substring(2, 8);

    // Ensure slug uniqueness
    let counter = 1;
    let uniqueSlug = finalSlug;
    while (linksCache.some((l) => l.slug === uniqueSlug)) {
      uniqueSlug = `${finalSlug}-${counter++}`;
    }

    const newLink: DeepLink = {
      id: `link_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      slug: uniqueSlug,
      originalUrl,
      platform,
      targetMode: targetMode || (platform === 'generic' ? 'system_browser' : 'smart'),
      title: title || `${platform.toUpperCase()} Deep Link`,
      folder: folder || project || '',
      project: folder || project || '',
      notes: typeof notes === 'string' ? notes.trim().slice(0, 500) : '',
      description:
        description ||
        'Link ottimizzato con bypass automatico di WebView e apertura nell’app nativa o browser di sistema.',
      imageUrl: imageUrl || '',
      utm: utm || {},
      userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      clicks: 0,
      stats: {
        iosClicks: 0,
        androidClicks: 0,
        desktopClicks: 0,
        inAppBreaks: {
          instagram: 0,
          tiktok: 0,
          facebook: 0,
          whatsapp: 0,
          other: 0,
        },
        appOpens: 0,
        browserEscapes: 0,
      },
    };

    linksCache.unshift(newLink);
    saveLinks(linksCache);

    if (mysqlPool) {
      try {
        await ensureMySQLTableExists();
        await mysqlPool.query(
          `INSERT INTO deep_links (
            id, slug, original_url, platform, target_mode, title, folder, project, description, image_url, user_id, clicks, stats, data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            slug = VALUES(slug),
            original_url = VALUES(original_url),
            platform = VALUES(platform),
            target_mode = VALUES(target_mode),
            title = VALUES(title),
            folder = VALUES(folder),
            project = VALUES(project),
            description = VALUES(description),
            image_url = VALUES(image_url),
            user_id = VALUES(user_id),
            stats = VALUES(stats),
            data = VALUES(data),
            updated_at = CURRENT_TIMESTAMP`,
          [
            newLink.id,
            newLink.slug.toLowerCase(),
            newLink.originalUrl,
            newLink.platform,
            newLink.targetMode,
            newLink.title,
            newLink.folder || newLink.project || '',
            newLink.folder || newLink.project || '',
            newLink.description || '',
            newLink.imageUrl || '',
            userId,
            0,
            JSON.stringify(newLink.stats || {}),
            JSON.stringify(newLink),
          ]
        );
      } catch (err) {
        console.warn('MySQL insert failed in server.ts:', err);
      }
    }

    if (sqlClient) {
      ensureTableExists().then(() => {
        sqlClient!`
          INSERT INTO public.deep_links (
            slug, id, original_url, platform, target_mode, title, folder, description, image_url, clicks, stats, data, updated_at
          ) VALUES (
            ${newLink.slug.toLowerCase()},
            ${newLink.id},
            ${newLink.originalUrl},
            ${newLink.platform},
            ${newLink.targetMode},
            ${newLink.title},
            ${newLink.folder || newLink.project || ''},
            ${newLink.description || ''},
            ${newLink.imageUrl || ''},
            0,
            ${JSON.stringify(newLink.stats)},
            ${JSON.stringify(newLink)},
            NOW()
          )
          ON CONFLICT (slug) DO UPDATE SET
            original_url = EXCLUDED.original_url,
            platform = EXCLUDED.platform,
            target_mode = EXCLUDED.target_mode,
            title = EXCLUDED.title,
            folder = EXCLUDED.folder,
            description = EXCLUDED.description,
            image_url = EXCLUDED.image_url,
            data = EXCLUDED.data,
            updated_at = NOW();
        `.then(() => {}, (err) => console.warn('Postgres upsert failed:', err));
      });
    }

    if (supabase) {
      supabase
        .from('deep_links')
        .upsert(
          {
            slug: newLink.slug.toLowerCase(),
            id: newLink.id,
            original_url: newLink.originalUrl,
            platform: newLink.platform,
            target_mode: newLink.targetMode,
            title: newLink.title,
            description: newLink.description,
            image_url: newLink.imageUrl || '',
            clicks: 0,
            stats: newLink.stats,
            data: newLink,
          },
          { onConflict: 'slug' }
        )
        .then(
          () => {},
          (err) => console.warn('Supabase dev upsert failed:', err)
        );
    }

    res.status(201).json(newLink);
  });

  // Update deep link
  app.put('/api/links/:id', async (req: Request, res: Response) => {
    const { id } = req.params;
    const { originalUrl, slug, targetMode, title, folder, project, notes, description, imageUrl, utm } = req.body;

    // 1. Look in linksCache first
    let index = linksCache.findIndex((l) => l.id === id || l.slug.toLowerCase() === id.toLowerCase());
    let existing: DeepLink | null = index !== -1 ? linksCache[index] : null;

    // 2. If not found in cache, look in Hostinger MySQL
    if (mysqlPool) {
      try {
        await ensureMySQLTableExists();
        const [rows]: any = await mysqlPool.query(
          'SELECT * FROM deep_links WHERE id = ? OR LOWER(slug) = ? LIMIT 1',
          [id, id.toLowerCase()]
        );
        if (Array.isArray(rows) && rows.length > 0) {
          const dbLink = hydrateMySQLRow(rows[0]);
          if (existing) {
            existing = {
              ...existing,
              clicks: Math.max(Number(existing.clicks || 0), Number(dbLink.clicks || 0)),
              stats: mergeLinkStats(existing.stats, dbLink.stats),
            };
          } else {
            existing = dbLink;
            linksCache.unshift(existing);
            index = 0;
          }
        }
      } catch (err) {
        console.warn('MySQL lookup in PUT /api/links/:id error:', err);
      }
    }

    if (!existing) {
      return res.status(404).json({ error: 'Link non trovato' });
    }

    const cleanSlug = slug ? slugify(slug) : existing.slug;

    // Check slug collision if slug is changing
    if (cleanSlug && cleanSlug.toLowerCase() !== existing.slug.toLowerCase()) {
      const collisionInCache = linksCache.some(
        (l) => l.id !== existing!.id && l.slug.toLowerCase() === cleanSlug.toLowerCase()
      );
      if (collisionInCache) {
        return res.status(400).json({ error: 'Questo slug è già in uso da un altro link' });
      }

      if (mysqlPool) {
        try {
          const [collisionRows]: any = await mysqlPool.query(
            'SELECT id FROM deep_links WHERE LOWER(slug) = ? AND id != ? LIMIT 1',
            [cleanSlug.toLowerCase(), existing.id]
          );
          if (Array.isArray(collisionRows) && collisionRows.length > 0) {
            return res.status(400).json({ error: 'Questo slug è già in uso da un altro link' });
          }
        } catch {}
      }
    }

    const normUrl = originalUrl ? normalizeUrl(originalUrl) : existing.originalUrl;
    const platform = normUrl ? detectPlatform(normUrl) : existing.platform;

    const updated: DeepLink = {
      ...existing,
      originalUrl: normUrl,
      slug: cleanSlug || existing.slug,
      platform,
      targetMode: targetMode || existing.targetMode,
      title: title !== undefined ? title : existing.title,
      folder: folder !== undefined ? folder : (project !== undefined ? project : existing.folder),
      project: folder !== undefined ? folder : (project !== undefined ? project : existing.project),
      notes: notes !== undefined ? String(notes ?? '').trim().slice(0, 500) : (existing.notes || ''),
      description: description !== undefined ? description : existing.description,
      imageUrl: imageUrl !== undefined ? imageUrl : existing.imageUrl,
      utm: utm !== undefined ? utm : existing.utm,
      updatedAt: new Date().toISOString(),
    };

    if (index !== -1) {
      linksCache[index] = updated;
    } else {
      linksCache.unshift(updated);
    }
    saveLinks(linksCache);

    // PERSIST TO HOSTINGER MYSQL
    if (mysqlPool) {
      try {
        await ensureMySQLTableExists();
        await mysqlPool.query(
          `UPDATE deep_links SET
            slug = ?,
            original_url = ?,
            platform = ?,
            target_mode = ?,
            title = ?,
            folder = ?,
            project = ?,
            description = ?,
            image_url = ?,
            stats = ?,
            data = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ? OR LOWER(slug) = ?`,
          [
            updated.slug.toLowerCase(),
            updated.originalUrl,
            updated.platform,
            updated.targetMode,
            updated.title,
            updated.folder || updated.project || '',
            updated.folder || updated.project || '',
            updated.description || '',
            updated.imageUrl || '',
            JSON.stringify(updated.stats || {}),
            JSON.stringify(updated),
            existing.id,
            existing.slug.toLowerCase(),
          ]
        );
      } catch (err) {
        console.warn('MySQL update in PUT /api/links failed:', err);
      }
    }

    // PERSIST TO POSTGRES / SUPABASE IF CONFIGURED
    if (sqlClient) {
      try {
        await ensureTableExists();
        await sqlClient`
          UPDATE public.deep_links SET
            slug = ${updated.slug.toLowerCase()},
            original_url = ${updated.originalUrl},
            platform = ${updated.platform},
            target_mode = ${updated.targetMode},
            title = ${updated.title},
            folder = ${updated.folder || updated.project || ''},
            description = ${updated.description || ''},
            image_url = ${updated.imageUrl || ''},
            data = ${JSON.stringify(updated)},
            updated_at = NOW()
          WHERE id = ${existing.id} OR LOWER(slug) = ${existing.slug.toLowerCase()};
        `;
      } catch (err) {
        console.warn('Postgres update in PUT failed:', err);
      }
    } else if (supabase) {
      await supabase
        .from('deep_links')
        .update({
          slug: updated.slug.toLowerCase(),
          original_url: updated.originalUrl,
          platform: updated.platform,
          target_mode: updated.targetMode,
          title: updated.title,
          folder: updated.folder || updated.project || '',
          description: updated.description,
          image_url: updated.imageUrl,
          data: updated,
          updated_at: new Date().toISOString(),
        })
        .or(`id.eq.${existing.id},slug.eq.${existing.slug.toLowerCase()}`);
    }

    res.json(updated);
  });

  // Delete deep link
  app.delete('/api/links/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const toDelete = linksCache.find((l) => l.id === id || l.slug === id);
    linksCache = linksCache.filter((l) => l.id !== id);
    saveLinks(linksCache);

    if (mysqlPool && toDelete) {
      mysqlPool
        .query('DELETE FROM deep_links WHERE LOWER(slug) = ? OR id = ?', [toDelete.slug.toLowerCase(), id])
        .catch(() => {});
    }

    if (supabase && toDelete) {
      supabase
        .from('deep_links')
        .delete()
        .or(`id.eq.${id},slug.eq.${toDelete.slug.toLowerCase()}`)
        .then(
          () => {},
          () => {}
        );
    }

    res.json({ success: true });
  });

  // Analytics overview (PRO only for authenticated users)
  app.get('/api/analytics/overview', async (req: Request, res: Response) => {
    const authUser = await getAuthUser(req);
    if (authUser && authUser.plan !== 'pro') {
      return res.status(403).json({
        error: 'Le statistiche e le analytics avanzate sono disponibili solo nel Piano PRO.',
        upgradeRequired: true,
      });
    }

    let sourceLinks = linksCache;
    if (mysqlPool) {
      try {
        await ensureMySQLTableExists();
        let query = 'SELECT * FROM deep_links ORDER BY created_at DESC LIMIT 200';
        let queryParams: any[] = [];
        if (authUser && authUser.email !== 'alessandro.diruscio@gmail.com') {
          query = 'SELECT * FROM deep_links WHERE user_id = ? ORDER BY created_at DESC LIMIT 200';
          queryParams = [authUser.id];
        }
        const [rows]: any = await mysqlPool.query(query, queryParams);
        if (Array.isArray(rows)) {
          sourceLinks = rows
            .map((r: any) => hydrateMySQLRow(r))
            .filter((l: any) => l && !SAMPLE_SLUGS.has((l.slug || '').toLowerCase()));
        }
      } catch (err) {
        console.warn('MySQL analytics overview error:', err);
      }
    }

    const totalClicks = sourceLinks.reduce((acc, l) => acc + Number(l.clicks || 0), 0);
    const totalAppOpens = sourceLinks.reduce((acc, l) => acc + Number(l.stats?.appOpens || 0), 0);
    const totalBrowserEscapes = sourceLinks.reduce((acc, l) => acc + Number(l.stats?.browserEscapes || 0), 0);
    const totalIos = sourceLinks.reduce((acc, l) => acc + Number(l.stats?.iosClicks || 0), 0);
    const totalAndroid = sourceLinks.reduce((acc, l) => acc + Number(l.stats?.androidClicks || 0), 0);
    const totalDesktop = sourceLinks.reduce((acc, l) => acc + Number(l.stats?.desktopClicks || 0), 0);

    const inAppSources = {
      instagram: sourceLinks.reduce((acc, l) => acc + Number(l.stats?.inAppBreaks?.instagram || 0), 0),
      tiktok: sourceLinks.reduce((acc, l) => acc + Number(l.stats?.inAppBreaks?.tiktok || 0), 0),
      facebook: sourceLinks.reduce((acc, l) => acc + Number(l.stats?.inAppBreaks?.facebook || 0), 0),
      whatsapp: sourceLinks.reduce((acc, l) => acc + Number(l.stats?.inAppBreaks?.whatsapp || 0), 0),
      other: sourceLinks.reduce((acc, l) => acc + Number(l.stats?.inAppBreaks?.other || 0), 0),
    };

    const mobileClicks = totalIos + totalAndroid;
    const breakoutSuccessRate =
      mobileClicks > 0
        ? Math.min(100, Math.round(((totalAppOpens + totalBrowserEscapes) / mobileClicks) * 100))
        : totalClicks > 0
          ? 0
          : 100;

    res.json({
      totalLinks: sourceLinks.length,
      totalClicks,
      totalAppOpens,
      totalBrowserEscapes,
      breakoutSuccessRate,
      devices: {
        ios: totalIos,
        android: totalAndroid,
        desktop: totalDesktop,
      },
      inAppSources,
    });
  });

  // -------------------------------------------------------------
  // THE DEEP LINK REDIRECTOR / GATEWAY: /l/:slug
  // -------------------------------------------------------------
  app.get('/l/:slug', async (req: Request, res: Response) => {
    const { slug } = req.params;
    let link = linksCache.find((l) => l.slug.toLowerCase() === slug.toLowerCase());

    // 1. If not found in cache, lookup in Hostinger MySQL
    if (!link && mysqlPool) {
      try {
        await ensureMySQLTableExists();
        const [rows]: any = await mysqlPool.query(
          'SELECT * FROM deep_links WHERE LOWER(slug) = ? LIMIT 1',
          [slug.toLowerCase()]
        );
        if (Array.isArray(rows) && rows.length > 0) {
          link = hydrateMySQLRow(rows[0]);
          if (link) linksCache.unshift(link);
        }
      } catch (err) {
        console.warn('MySQL lookup in server.ts /l/:slug error:', err);
      }
    }

    // 1. If not found in cache, lookup in database
    if (!link && sqlClient) {
      try {
        await ensureTableExists();
        const rows = await sqlClient`SELECT * FROM public.deep_links WHERE LOWER(slug) = ${slug.toLowerCase()} LIMIT 1;`;
        if (rows && rows.length > 0) {
          const row = rows[0];
          link = row.data || {
            id: row.id || `link_${row.slug}`,
            slug: row.slug,
            originalUrl: row.original_url,
            platform: row.platform || detectPlatform(row.original_url),
            targetMode: row.target_mode || 'smart',
            title: row.title || 'Deep Link',
            folder: row.folder || '',
            project: row.folder || '',
            description: row.description || '',
            imageUrl: row.image_url || '',
            createdAt: row.created_at || new Date().toISOString(),
            updatedAt: row.updated_at || new Date().toISOString(),
            clicks: Number(row.clicks || 0),
            stats: row.stats || {
              iosClicks: 0,
              androidClicks: 0,
              desktopClicks: 0,
              inAppBreaks: { instagram: 0, tiktok: 0, facebook: 0, whatsapp: 0, other: 0 },
              appOpens: 0,
              browserEscapes: 0,
            },
          };
          if (link) linksCache.unshift(link);
        }
      } catch {}
    } else if (!link && supabase) {
      try {
        const { data } = await supabase.from('deep_links').select('*').ilike('slug', slug.toLowerCase()).maybeSingle();
        if (data) {
          link = data.data || {
            id: data.id || `link_${data.slug}`,
            slug: data.slug,
            originalUrl: data.original_url,
            platform: data.platform || detectPlatform(data.original_url),
            targetMode: data.target_mode || 'smart',
            title: data.title || 'Deep Link',
            folder: data.folder || '',
            project: data.folder || '',
            description: data.description || '',
            imageUrl: data.image_url || '',
            createdAt: data.created_at || new Date().toISOString(),
            updatedAt: data.updated_at || new Date().toISOString(),
            clicks: Number(data.clicks || 0),
            stats: data.stats || {
              iosClicks: 0,
              androidClicks: 0,
              desktopClicks: 0,
              inAppBreaks: { instagram: 0, tiktok: 0, facebook: 0, whatsapp: 0, other: 0 },
              appOpens: 0,
              browserEscapes: 0,
            },
          };
          if (link) linksCache.unshift(link);
        }
      } catch {}
    }

    // Smart hyphen / underscore fallback: if not found, check with alternate separator (- <-> _)
    if (!link && (slug.includes('-') || slug.includes('_'))) {
      const alternateSlug = slug.includes('-') ? slug.replace(/-/g, '_') : slug.replace(/_/g, '-');
      link = linksCache.find((l) => l.slug.toLowerCase() === alternateSlug.toLowerCase());
      if (!link && mysqlPool) {
        try {
          const [rows]: any = await mysqlPool.query(
            'SELECT * FROM deep_links WHERE LOWER(slug) = ? LIMIT 1',
            [alternateSlug.toLowerCase()]
          );
          if (Array.isArray(rows) && rows.length > 0) {
            link = hydrateMySQLRow(rows[0]);
            if (link) linksCache.unshift(link);
          }
        } catch {}
      }
    }

    // 2. Base64 fallback if slug encodes a URL
    if (!link && (slug.startsWith('b_') || slug.startsWith('_'))) {
      try {
        const rawB64 = slug.startsWith('b_') ? slug.slice(2) : slug.slice(1);
        const decodedUrl = Buffer.from(rawB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8');
        if (decodedUrl.startsWith('http://') || decodedUrl.startsWith('https://')) {
          link = {
            id: 'b64',
            slug,
            originalUrl: decodedUrl,
            platform: detectPlatform(decodedUrl),
            targetMode: 'smart',
            title: 'Reindirizzamento...',
            description: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            clicks: 0,
            stats: {
              iosClicks: 0,
              androidClicks: 0,
              desktopClicks: 0,
              inAppBreaks: { instagram: 0, tiktok: 0, facebook: 0, whatsapp: 0, other: 0 },
              appOpens: 0,
              browserEscapes: 0,
            },
          };
        }
      } catch {}
    }

    if (!link) {
      return res.status(404).send(`
        <!DOCTYPE html>
        <html lang="it">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Link non trovato | DeepDirect</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #090d16; color: #f1f5f9; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }
            .card { background: #131b2e; border: 1px solid #1e293b; border-radius: 16px; padding: 32px; max-width: 420px; text-align: center; }
            h1 { font-size: 20px; margin-bottom: 8px; color: #f87171; }
            p { font-size: 14px; color: #94a3b8; margin-bottom: 24px; }
            a { display: inline-block; background: #4f46e5; color: #fff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 500; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>Deep Link non trovato</h1>
            <p>Il link richiesto "<strong>${slug}</strong>" non esiste o è stato rimosso.</p>
            <a href="/">Torna alla Dashboard</a>
          </div>
        </body>
        </html>
      `);
    }

    // Inspect User-Agent & Referer
    const ua = String(req.headers['user-agent'] || '');
    const referer = String(req.headers['referer'] || req.headers['referrer'] || '');
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isAndroid = /Android/i.test(ua);
    const isInstagram = /Instagram/i.test(ua);
    const isTikTok = /TikTok|bytedance|musical_ly|ByteLocale|Trill/i.test(ua);
    const isFacebook = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger/i.test(ua);
    const isWhatsApp = /WhatsApp/i.test(ua);
    const isInApp =
      isInstagram ||
      isTikTok ||
      isFacebook ||
      isWhatsApp ||
      /Line|Twitter|Snapchat|LinkedIn|Telegram|Threads|Barcelona|Pinterest|MicroMessenger|wv\)|WebView/i.test(ua);

    // Determine traffic source (User-Agent first, then Referer fallback)
    let source: ClickAnalyticsDelta['source'] = null;
    if (isInstagram || /instagram\.com/i.test(referer)) source = 'instagram';
    else if (isTikTok || /tiktok\.com/i.test(referer)) source = 'tiktok';
    else if (isFacebook || /facebook\.com|fb\.com|messenger\.com/i.test(referer)) source = 'facebook';
    else if (isWhatsApp || /whatsapp\.com|wa\.me/i.test(referer)) source = 'whatsapp';
    else if (
      isInApp ||
      /t\.co|twitter\.com|x\.com|linkedin\.com|threads\.net|t\.me|pinterest\.|youtube\.com|youtu\.be/i.test(referer)
    ) {
      source = 'other';
    }

    const finalTargetUrl = applyUtm(link.originalUrl, link.utm);
    const protocols = generateProtocols(finalTargetUrl, link.targetMode);
    const isApp = protocols.platform !== 'generic' && link.targetMode !== 'system_browser';

    const delta: ClickAnalyticsDelta = {
      os: isIOS ? 'ios' : isAndroid ? 'android' : 'desktop',
      source,
      action: isIOS || isAndroid ? (isApp ? 'app_open' : 'browser_escape') : 'desktop_redirect',
    };

    // Track analytics in memory and persist atomically to DB
    link.stats = applyClickDelta(normalizeLinkStats(link.stats), delta);
    link.clicks = Number(link.clicks || 0) + 1;

    const dbUpdated = await recordClickAnalyticsInDB(link.slug || slug, delta);
    if (dbUpdated) {
      link.clicks = dbUpdated.clicks;
      link.stats = dbUpdated.stats;
    }
    saveLinks(linksCache);

    // If opened on Desktop browser, OR on standard mobile browser (not in-app) for generic websites: direct redirect
    if (!isIOS && !isAndroid) {
      return res.redirect(finalTargetUrl);
    }
    if (!isInApp && (link.platform === 'generic' || link.targetMode === 'system_browser')) {
      return res.redirect(finalTargetUrl);
    }

    // Prepare Smart Gateway HTML
    const sanitizedTitle = (link.title || 'Reindirizzamento...').replace(/"/g, '&quot;');

    let primaryTarget = protocols.webFallback;
    if (isAndroid) {
      primaryTarget = isApp ? protocols.androidIntent : (protocols.androidBrowserIntent || protocols.androidIntent);
    } else if (isIOS) {
      if (isApp) {
        primaryTarget = protocols.iosScheme;
      } else if (isInstagram) {
        // Break out of Instagram iOS directly into Safari / default system browser
        primaryTarget = `instagram://extbrowser/?url=${encodeURIComponent(protocols.webFallback)}`;
      } else if (isFacebook) {
        // Break out of Facebook iOS directly into default system browser
        primaryTarget = `fb://extbrowser/?url=${encodeURIComponent(protocols.webFallback)}`;
      } else {
        primaryTarget = protocols.webFallback;
      }
    }

    const targetDisplayName = isApp ? protocols.platformName : 'Browser Predefinito';

    const html = `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta http-equiv="refresh" content="0; url=${primaryTarget}">
  <title>Apertura in corso...</title>
  <meta name="robots" content="noindex, nofollow">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #090d16;
      color: #f1f5f9;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 24px 16px;
      text-align: center;
      -webkit-font-smoothing: antialiased;
    }
    .card {
      background: #111827;
      border: 1px solid #1f2937;
      border-radius: 28px;
      padding: 36px 24px;
      max-width: 400px;
      width: 100%;
      box-shadow: 0 25px 50px -12px rgba(0,0,0,0.8);
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .icon-container {
      position: relative;
      width: 72px;
      height: 72px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 22px;
    }
    .pulse-ring {
      position: absolute;
      inset: -6px;
      border-radius: 50%;
      border: 2px solid #6366f1;
      opacity: 0.4;
      animation: pulse 1.6s cubic-bezier(0.24, 0, 0.38, 1) infinite;
    }
    .icon-box {
      width: 100%;
      height: 100%;
      border-radius: 20px;
      background: #1e1b4b;
      border: 1.5px solid rgba(99, 102, 241, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #818cf8;
      box-shadow: 0 10px 25px rgba(99, 102, 241, 0.25);
    }
    @keyframes pulse {
      0% { transform: scale(0.9); opacity: 0.8; }
      100% { transform: scale(1.35); opacity: 0; }
    }
    h2 {
      font-size: 21px;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 6px;
      line-height: 1.3;
    }
    p.desc {
      font-size: 13.5px;
      color: #94a3b8;
      line-height: 1.4;
      margin-bottom: 24px;
      max-width: 320px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .progress-bar {
      width: 100%;
      height: 4px;
      background: #1e293b;
      border-radius: 9999px;
      overflow: hidden;
      margin-bottom: 24px;
    }
    .progress-fill {
      width: 40%;
      height: 100%;
      background: linear-gradient(90deg, #6366f1, #38bdf8);
      border-radius: 9999px;
      animation: progressAnim 1.2s ease-in-out infinite alternate;
    }
    @keyframes progressAnim {
      0% { transform: translateX(-10%); width: 30%; }
      100% { transform: translateX(200%); width: 60%; }
    }
    .btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      padding: 15px 22px;
      border-radius: 14px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      box-sizing: border-box;
      transition: all 0.2s ease;
      background: #4f46e5;
      color: #ffffff;
      box-shadow: 0 6px 20px rgba(79, 70, 229, 0.45);
      border: none;
    }
    .btn:active {
      transform: scale(0.98);
      background: #4338ca;
    }
    .subtext {
      margin-top: 14px;
      font-size: 12px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-container">
      <div class="pulse-ring"></div>
      <div class="icon-box">
        ${
          link.platform === 'youtube'
            ? `<svg width="34" height="34" viewBox="0 0 24 24" fill="#ef4444"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`
            : link.platform === 'amazon'
            ? `<svg width="34" height="34" viewBox="0 0 24 24" fill="#f59e0b"><path d="M13.9 14.1c-1.8 1.4-4.3 2.1-6.6 2.1-3.1 0-5.9-1.2-8-3.2-.2-.2-.2-.5 0-.7.3-.2.6-.2.8 0 1.9 1.8 4.4 2.8 7.2 2.8 2 0 4.2-.6 5.8-1.8.3-.2.7-.1.9.2.2.3.1.7-.1.8zm2.4-1c-.2-.3-.5-.4-.8-.2-.3.2-.4.5-.2.8.4.8.6 1.7.6 2.6 0 .4-.3.7-.7.7s-.7-.3-.7-.7c0-1.2-.3-2.3-.9-3.3-.2-.3-.1-.7.2-.9.3-.2.7-.1.9.2.7 1.2 1.1 2.6 1.1 4 0 .9-.7 1.7-1.7 1.7s-1.7-.7-1.7-1.7c0-.8-.2-1.6-.5-2.3z"/></svg>`
            : link.platform === 'spotify'
            ? `<svg width="34" height="34" viewBox="0 0 24 24" fill="#10b981"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>`
            : `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`
        }
      </div>
    </div>

    <h2>Apertura di ${targetDisplayName}...</h2>
    <p class="desc">${sanitizedTitle}</p>

    <div class="progress-bar">
      <div class="progress-fill"></div>
    </div>

    <a href="${primaryTarget}" id="launchBtn" class="btn">
      Apri Subito &rarr;
    </a>
    <span class="subtext">Reindirizzamento istantaneo automatico...</span>
  </div>

  <script>
    (function() {
      var primary = ${JSON.stringify(primaryTarget)};
      var fallback = ${JSON.stringify(protocols.webFallback)};
      var isApp = ${Boolean(isApp)};
      var ua = navigator.userAgent || '';
      var isIOS = /iPhone|iPad|iPod/i.test(ua);
      var isAndroid = /Android/i.test(ua);
      var isInstagram = /Instagram/i.test(ua);
      var isFacebook = /FBAN|FBAV/i.test(ua);

      // Client-side refinement if User-Agent header was modified or masked
      if (!isApp) {
        if (isIOS && isInstagram) {
          primary = 'instagram://extbrowser/?url=' + encodeURIComponent(fallback);
        } else if (isIOS && isFacebook) {
          primary = 'fb://extbrowser/?url=' + encodeURIComponent(fallback);
        } else if (isAndroid) {
          var clean = fallback.replace(/^https?:\\/\\//, '');
          primary = 'intent://' + clean + '#Intent;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;scheme=https;end;';
        }
      }

      // Update button target
      var btn = document.getElementById('launchBtn');
      if (btn) {
        btn.href = primary;
      }

      // 1. Immediate trigger via replace & href
      try {
        window.location.replace(primary);
      } catch (e) {
        window.location.href = primary;
      }

      // 2. Programmatic click on button
      if (btn && typeof btn.click === 'function') {
        try { btn.click(); } catch (e) {}
      }

      // 3. User interaction listener (instant breakout upon any touch/tap on screen)
      function triggerBreakout() {
        try {
          window.location.href = primary;
        } catch (e) {}
      }
      window.addEventListener('touchstart', triggerBreakout, { passive: true, once: true });
      window.addEventListener('click', triggerBreakout, { once: true });

      // 4. Fallback for native apps if not installed
      if (isApp) {
        setTimeout(function() {
          try {
            window.location.replace(fallback);
          } catch (e) {
            window.location.href = fallback;
          }
        }, 2200);
      }
    })();
  </script>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.send(html);
  });

  // -------------------------------------------------------------
  // Vite Integration (Dev) or Static Serving (Prod)
  // -------------------------------------------------------------
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  // Preload links from MySQL into linksCache on startup
  if (mysqlPool) {
    try {
      await ensureMySQLTableExists();
      const [rows]: any = await mysqlPool.query(
        'SELECT * FROM deep_links ORDER BY created_at DESC LIMIT 300'
      );
      if (Array.isArray(rows) && rows.length > 0) {
        linksCache = rows
          .map((r: any) => hydrateMySQLRow(r))
          .filter((l: any) => l && !SAMPLE_SLUGS.has((l.slug || '').toLowerCase()));
        saveLinks(linksCache);
      }
    } catch (err) {
      console.warn('Initial MySQL load error:', err);
    }
  }

  app.listen(PORT, () => {
    console.log(`DeepDirect Server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
