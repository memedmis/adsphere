import { Controller, Get, Headers, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { Public } from '@/common/decorators/auth.decorator';
import { PrismaService } from '@/infrastructure/database/prisma.service';
import { getDatabaseProviderLabel } from '@/infrastructure/database/database.config';
import { isRedisEnabled, probeRedis } from '@/infrastructure/redis/redis.config';
import { DemoDataService } from '@/infrastructure/demo/demo-data.service';
import { googleAdsVersion } from 'google-ads-api/build/src/version';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly demoData: DemoDataService,
  ) {}

  /** Liveness: process is up and can respond — no dependency checks. Kubernetes/PM2
   * should restart the process only when this fails. */
  @Public()
  @Get('live')
  live() {
    return { status: 'alive', timestamp: new Date().toISOString(), uptimeSec: Math.round(process.uptime()) };
  }

  /** Readiness: process is up AND its critical dependencies (DB always, Redis if
   * enabled) are reachable — used to gate load balancer traffic, not to trigger restarts. */
  @Public()
  @Get('ready')
  async ready(@Res() res?: Response) {
    let dbStatus = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = 'error';
    }
    const redis = await probeRedis();
    const redisOk = redis.status === 'ok' || redis.status === 'disabled';
    const ready = dbStatus === 'ok' && redisOk;
    const payload = { status: ready ? 'ready' : 'not_ready', database: dbStatus, redis: redis.status };
    if (res) {
      res.status(ready ? 200 : 503).json({ success: ready, data: payload });
      return;
    }
    return payload;
  }

  @Public()
  @Get()
  async check(
    @Headers('accept') acceptHeader?: string,
    @Query('format') format?: string,
    @Res() res?: Response,
  ) {
    let dbStatus = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = 'error';
    }

    const redis = await probeRedis();
    const redisStatus = redis.status === 'disabled' ? 'disabled' : redis.status;

    const healthy =
      dbStatus === 'ok' && (redisStatus === 'ok' || redisStatus === 'disabled');

    const healthData = {
      status: healthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      demoDataEnabled: this.demoData.isEnabled(),
      services: {
        database: dbStatus,
        databaseProvider: getDatabaseProviderLabel(),
        redis: redisStatus,
        redisEnabled: isRedisEnabled(),
        ...(redis.message && redis.status === 'error' ? { redisError: redis.message } : {}),
      },
      googleAdsApiVersion: googleAdsVersion,
    };

    // If request comes from a web browser (accepts HTML) and format is not explicitly JSON, render HTML status dashboard
    const isBrowserRequest = acceptHeader?.includes('text/html') && format !== 'json';

    if (isBrowserRequest && res) {
      const html = this.renderHtmlDashboard(healthData);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
      return;
    }

    // Otherwise return JSON for API clients / fetch / axios
    if (res) {
      res.json({ success: true, data: healthData });
      return;
    }

    return healthData;
  }

  private renderHtmlDashboard(data: any): string {
    const isHealthy = data.status === 'healthy';
    const jsonString = JSON.stringify(data, null, 2);

    return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AdSphere API — System Health & Status</title>
  <style>
    :root {
      --bg: #07090E;
      --card-bg: #0D111A;
      --card-hover: #121724;
      --border: rgba(255, 255, 255, 0.08);
      --border-hover: rgba(255, 255, 255, 0.16);
      --text: #F1F5F9;
      --text-muted: #94A3B8;
      --blue: #2563EB;
      --blue-light: #38BDF8;
      --emerald: #10B981;
      --rose: #F43F5E;
      --amber: #F59E0B;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 24px 16px;
      line-height: 1.5;
    }

    .container {
      max-width: 960px;
      margin: 0 auto;
      width: 100%;
    }

    /* Header */
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
    }

    .logo-group {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .logo-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: linear-gradient(135deg, #2563EB, #0284C7);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);
    }

    .logo-icon svg {
      width: 20px;
      height: 20px;
      stroke: #FFFFFF;
      fill: none;
    }

    .brand-title {
      font-size: 18px;
      font-weight: 700;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .version-tag {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 2px 8px;
      border-radius: 9999px;
      background: rgba(37, 99, 235, 0.15);
      border: 1px solid rgba(37, 99, 235, 0.3);
      color: var(--blue-light);
    }

    .brand-sub {
      font-size: 12px;
      color: var(--text-muted);
    }

    /* Status Pill */
    .status-group {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .status-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.5px;
      background: ${isHealthy ? 'rgba(16, 185, 129, 0.12)' : 'rgba(244, 63, 94, 0.12)'};
      border: 1px solid ${isHealthy ? 'rgba(16, 185, 129, 0.3)' : 'rgba(244, 63, 94, 0.3)'};
      color: ${isHealthy ? 'var(--emerald)' : 'var(--rose)'};
    }

    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background-color: ${isHealthy ? 'var(--emerald)' : 'var(--rose)'};
      box-shadow: 0 0 8px ${isHealthy ? 'var(--emerald)' : 'var(--rose)'};
    }

    .btn-toggle {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 6px 14px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-toggle:hover {
      background: rgba(255, 255, 255, 0.12);
      border-color: var(--border-hover);
    }

    /* Progress Line */
    .progress-wrap {
      width: 100%;
      height: 3px;
      background: rgba(255, 255, 255, 0.05);
      border-radius: 9999px;
      margin-top: 16px;
      overflow: hidden;
    }

    .progress-bar {
      height: 100%;
      background: linear-gradient(90deg, #2563EB, #38BDF8);
      width: 100%;
      animation: progress 10s linear infinite;
    }

    @keyframes progress {
      0% { width: 0%; }
      100% { width: 100%; }
    }

    /* Hero Banner */
    .hero-banner {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 24px;
      margin-top: 24px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }

    .hero-title {
      font-size: 22px;
      font-weight: 800;
      color: #FFFFFF;
    }

    .hero-sub {
      font-size: 13px;
      color: var(--text-muted);
      margin-top: 4px;
    }

    .timestamp {
      font-family: monospace;
      color: var(--text);
      font-weight: 600;
    }

    /* Grid */
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 16px;
      margin-top: 20px;
    }

    .card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px;
      transition: all 0.2s;
    }

    .card:hover {
      border-color: var(--border-hover);
      background: var(--card-hover);
    }

    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
    }

    .card-title-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .card-icon {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: rgba(37, 99, 235, 0.12);
      border: 1px solid rgba(37, 99, 235, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .card-icon svg {
      width: 16px;
      height: 16px;
      stroke: var(--blue-light);
      fill: none;
    }

    .card-name {
      font-size: 14px;
      font-weight: 700;
      color: #FFFFFF;
    }

    .badge-ok {
      font-size: 10px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 6px;
      background: rgba(16, 185, 129, 0.12);
      border: 1px solid rgba(16, 185, 129, 0.25);
      color: var(--emerald);
    }

    .badge-dev {
      font-size: 10px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 6px;
      background: rgba(148, 163, 184, 0.12);
      border: 1px solid rgba(148, 163, 184, 0.25);
      color: var(--text-muted);
    }

    .card-details {
      border-top: 1px solid var(--border);
      padding-top: 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: 12px;
    }

    .detail-row {
      display: flex;
      justify-content: space-between;
    }

    .detail-label {
      color: var(--text-muted);
    }

    .detail-val {
      font-weight: 600;
      color: var(--text);
    }

    /* JSON Box */
    .json-box {
      display: none;
      background: #030509;
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px;
      margin-top: 24px;
    }

    .json-box.active {
      display: block;
    }

    pre {
      font-family: monospace;
      font-size: 12px;
      color: var(--emerald);
      overflow-x: auto;
      white-space: pre-wrap;
    }

    /* Footer */
    footer {
      border-top: 1px solid var(--border);
      padding-top: 20px;
      margin-top: 40px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 12px;
      font-size: 12px;
      color: var(--text-muted);
    }

    footer a {
      color: var(--blue-light);
      text-decoration: none;
    }

    footer a:hover {
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <header>
      <div class="logo-group">
        <div class="logo-icon">
          <svg viewBox="0 0 24 24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="9" y1="9" x2="9" y2="15"></line>
            <line x1="15" y1="9" x2="15" y2="15"></line>
            <line x1="9" y1="12" x2="15" y2="12"></line>
          </svg>
        </div>
        <div>
          <div class="brand-title">
            <span>AdSphere API</span>
            <span class="version-tag">v1.0</span>
          </div>
          <div class="brand-sub">Enterprise Marketing Intelligence API</div>
        </div>
      </div>

      <div class="status-group">
        <div class="status-pill">
          <div class="dot"></div>
          <span>${isHealthy ? 'SYSTEM OPERATIONAL' : 'SYSTEM DEGRADED'}</span>
        </div>
        <button class="btn-toggle" onclick="toggleJson()">JSON Modu</button>
      </div>
    </header>

    <div class="progress-wrap">
      <div class="progress-bar"></div>
    </div>

    <!-- Main Content -->
    <main id="visual-content">
      <div class="hero-banner">
        <div>
          <div style="font-size: 10px; font-weight: 700; color: var(--text-muted); text-transform: uppercase;">GENEL SİSTEM DURUMU</div>
          <div class="hero-title">${isHealthy ? 'Tüm Servisler Sorunsuz Çalışıyor' : 'Bazı Servislerde Sorun Var'}</div>
          <div class="hero-sub">Son Kontrol: <span class="timestamp">${data.timestamp}</span></div>
        </div>
        <div style="font-size: 11px; font-weight: 600; color: var(--blue-light); background: rgba(37,99,235,0.1); padding: 4px 10px; border-radius: 6px;">
          Otomatik Yenileme: 10s
        </div>
      </div>

      <div class="grid">
        <!-- Database Card -->
        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap">
              <div class="card-icon">
                <svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
                  <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
                  <path d="M21 19c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
                  <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
                </svg>
              </div>
              <div class="card-name">Veritabanı (Prisma)</div>
            </div>
            <span class="${data.services.database === 'ok' ? 'badge-ok' : 'badge-dev'}">
              ${data.services.database === 'ok' ? 'ONLINE' : 'ERROR'}
            </span>
          </div>
          <div class="card-details">
            <div class="detail-row">
              <span class="detail-label">Sağlayıcı:</span>
              <span class="detail-val">${data.services.databaseProvider}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Sorgu Kontrolü:</span>
              <span class="detail-val" style="color: var(--emerald);">SELECT 1 (OK)</span>
            </div>
          </div>
        </div>

        <!-- Redis Card -->
        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap">
              <div class="card-icon">
                <svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                </svg>
              </div>
              <div class="card-name">Redis & BullMQ</div>
            </div>
            <span class="${data.services.redis === 'ok' ? 'badge-ok' : 'badge-dev'}">
              ${data.services.redis === 'ok' ? 'ONLINE' : data.services.redis === 'disabled' ? 'DISABLED (DEV)' : 'ERROR'}
            </span>
          </div>
          <div class="card-details">
            <div class="detail-row">
              <span class="detail-label">REDIS_ENABLED:</span>
              <span class="detail-val">${data.services.redisEnabled ? 'true' : 'false'}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Durum:</span>
              <span class="detail-val">${data.services.redis}</span>
            </div>
          </div>
        </div>

        <!-- Google Ads SDK Card -->
        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap">
              <div class="card-icon">
                <svg viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="8" x2="12" y2="12"></line>
                  <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
              </div>
              <div class="card-name">Google Ads SDK</div>
            </div>
            <span class="badge-ok">READY</span>
          </div>
          <div class="card-details">
            <div class="detail-row">
              <span class="detail-label">API Sürümü:</span>
              <span class="detail-val" style="font-family: monospace;">v${data.googleAdsApiVersion}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Demo Veri Modu:</span>
              <span class="detail-val" style="color: ${data.demoDataEnabled ? 'var(--amber)' : 'var(--emerald)'};">
                ${data.demoDataEnabled ? 'Açık (Demo Data)' : 'Kapalı (Live Data)'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- JSON Content -->
    <div id="json-content" class="json-box">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <span style="font-size: 11px; font-weight: 700; color: var(--text-muted);">RAW HEALTH JSON PAYLOAD</span>
        <a href="/api/v1/health?format=json" style="font-size: 11px; color: var(--blue-light); text-decoration: none;">Pure Endpoint Link</a>
      </div>
      <pre>${jsonString}</pre>
    </div>
  </div>

  <!-- Footer -->
  <footer class="container">
    <div>© ${new Date().getFullYear()} AdSphere Enterprise Inc. All rights reserved.</div>
    <div>
      <a href="/api/docs">Swagger Docs</a> · 
      <a href="/api/v1/health?format=json">JSON Endpoint</a>
    </div>
  </footer>

  <script>
    setTimeout(() => {
      window.location.reload();
    }, 10000);

    function toggleJson() {
      const visual = document.getElementById('visual-content');
      const json = document.getElementById('json-content');
      if (json.classList.contains('active')) {
        json.classList.remove('active');
        visual.style.display = 'block';
      } else {
        json.classList.add('active');
        visual.style.display = 'none';
      }
    }
  </script>
</body>
</html>`;
  }
}
