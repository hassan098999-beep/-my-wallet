import { formatCurrency } from './index';
import {
  BuiltFinancialReport,
  escapeHtml,
  GeneratedExportFile,
  sanitizeHexColor,
} from './reportExport';

const PAGE_WIDTH_PX = 794; // A4 portrait at 96 DPI
const PAGE_HEIGHT_PX = 1123;
const PAGE_PAD_TOP = 32;
const PAGE_PAD_BOTTOM = 52;
const CONTENT_MAX_HEIGHT = PAGE_HEIGHT_PX - PAGE_PAD_TOP - PAGE_PAD_BOTTOM;

const EXPENSE_CHUNK_SIZE = 20;
const INCOME_CHUNK_SIZE = 22;
const CATEGORY_CHUNK_SIZE = 12;

function ltrNum(text: string): string {
  return `<span dir="ltr" class="num">${escapeHtml(text)}</span>`;
}

function fmtMoney(amount: number, currency: string): string {
  return ltrNum(formatCurrency(amount, currency));
}

function fmtPct(value: number | null, showSign = false): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const rounded = Math.round(value * 10) / 10;
  const sign = showSign && rounded > 0 ? '+' : '';
  return ltrNum(`${sign}${rounded}%`);
}

function chunkArray<T>(items: T[], size: number): T[][] {
  if (items.length === 0) return [];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function getBaseStyles(): string {
  return `
    * {
      box-sizing: border-box;
      letter-spacing: 0 !important;
      word-spacing: normal !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: ${PAGE_WIDTH_PX}px;
      background: #ffffff;
      color: #0f172a;
      font-family: "Tajawal", "Segoe UI", Tahoma, Arial, sans-serif;
      direction: rtl;
      text-align: right;
      line-height: 1.45;
    }
    .num {
      display: inline-block;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
      direction: ltr;
    }
    .pdf-page {
      width: ${PAGE_WIDTH_PX}px;
      height: ${PAGE_HEIGHT_PX}px;
      padding: ${PAGE_PAD_TOP}px 36px ${PAGE_PAD_BOTTOM}px 36px;
      background: #ffffff;
      position: relative;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
    }
    .pdf-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .pdf-footer {
      position: absolute;
      left: 36px;
      right: 36px;
      bottom: 18px;
      height: 24px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      color: #64748b;
      font-weight: 500;
    }
    .pdf-block {
      margin-bottom: 16px;
      width: 100%;
    }
    .pdf-block:last-child {
      margin-bottom: 0;
    }
    .hero {
      background: linear-gradient(135deg, #0f172a 0%, #064e3b 62%, #059669 100%);
      color: #ffffff;
      border-radius: 16px;
      padding: 22px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .hero-brand {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      background: rgba(255, 255, 255, 0.16);
      color: #d1fae5;
      padding: 3px 10px;
      border-radius: 999px;
      margin-bottom: 6px;
    }
    .hero-title {
      font-size: 21px;
      font-weight: 900;
      margin: 0 0 4px 0;
      color: #ffffff;
      line-height: 1.3;
    }
    .hero-sub {
      font-size: 12px;
      font-weight: 500;
      color: #cbd5e1;
      margin: 0;
    }
    .hero-meta {
      background: rgba(15, 23, 42, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 12px;
      padding: 10px 14px;
      font-size: 11px;
      color: #e2e8f0;
      min-width: 195px;
      text-align: right;
    }
    .hero-meta-row {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 4px;
    }
    .hero-meta-row:last-child {
      margin-bottom: 0;
    }
    .hero-meta-label {
      color: #94a3b8;
      font-weight: 500;
    }
    .hero-meta-val {
      color: #ffffff;
      font-weight: 700;
    }
    .continuation-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 10px;
      margin-bottom: 14px;
      border-bottom: 2px solid #059669;
      font-size: 11px;
      color: #475569;
      font-weight: 700;
    }
    .section-title {
      font-size: 14px;
      font-weight: 900;
      color: #0f172a;
      margin: 0 0 10px 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-right: 10px;
      border-right: 4px solid #059669;
    }
    .section-note {
      font-size: 10px;
      font-weight: 700;
      color: #64748b;
    }
    .kpi-grid {
      display: flex;
      gap: 10px;
      width: 100%;
    }
    .kpi-card {
      flex: 1;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 12px 13px;
      background: #f8fafc;
    }
    .kpi-label {
      font-size: 10px;
      font-weight: 700;
      color: #64748b;
      margin-bottom: 4px;
    }
    .kpi-value {
      font-size: 15px;
      font-weight: 900;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .kpi-sub {
      font-size: 10px;
      font-weight: 700;
      color: #475569;
    }
    .c-emerald { color: #059669; }
    .c-rose { color: #e11d48; }
    .c-indigo { color: #4f46e5; }
    .c-amber { color: #d97706; }
    .c-slate { color: #475569; }
    .panel {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 16px;
      background: #ffffff;
    }
    .stack-bar {
      width: 100%;
      height: 12px;
      border-radius: 999px;
      background: #f1f5f9;
      overflow: hidden;
      display: flex;
      margin: 10px 0 12px 0;
    }
    .stack-legend {
      display: flex;
      justify-content: space-between;
      gap: 10px;
    }
    .legend-item {
      flex: 1;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 8px 10px;
      font-size: 11px;
    }
    .dot {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-left: 6px;
      vertical-align: middle;
    }
    .budget-bar-bg {
      width: 100%;
      height: 8px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
    }
    .budget-bar-fill {
      height: 100%;
      border-radius: 999px;
    }
    .chart-box {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 16px 12px 16px;
      background: #ffffff;
    }
    .chart-bars {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 8px;
      height: 125px;
      padding: 10px 6px 0 6px;
      border-bottom: 1px solid #cbd5e1;
      background: repeating-linear-gradient(
        to top,
        transparent 0px,
        transparent 29px,
        #f1f5f9 29px,
        #f1f5f9 30px
      );
    }
    .chart-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      height: 100%;
      justify-content: flex-end;
    }
    .chart-pair {
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 3px;
      height: 100%;
      width: 100%;
    }
    .bar-seg {
      width: 11px;
      border-radius: 3px 3px 0 0;
      min-height: 2px;
    }
    .chart-labels {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 6px 0 6px;
    }
    .chart-lbl {
      flex: 1;
      text-align: center;
      font-size: 9px;
      font-weight: 700;
      color: #475569;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    th {
      background: #f1f5f9;
      color: #334155;
      font-weight: 900;
      padding: 7px 8px;
      border-bottom: 2px solid #cbd5e1;
      text-align: right;
      font-size: 10px;
      white-space: nowrap;
    }
    td {
      padding: 6.5px 8px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
      font-weight: 500;
      vertical-align: middle;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
    }
    tr.total-row td {
      background: #ecfdf5 !important;
      color: #064e3b;
      font-weight: 900;
      border-top: 2px solid #10b981;
      border-bottom: none;
    }
    .badge {
      display: inline-block;
      font-size: 9px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .b-safe { background: #dcfce7; color: #166534; }
    .b-warn { background: #fef3c7; color: #92400e; }
    .b-over { background: #ffe4e6; color: #9f1239; }
    .b-none { background: #f1f5f9; color: #475569; }
    .b-save { background: #d1fae5; color: #065f46; }
    .health-grid {
      display: flex;
      gap: 12px;
      align-items: stretch;
    }
    .health-score-box {
      width: 150px;
      flex-shrink: 0;
      background: #0f172a;
      color: #ffffff;
      border-radius: 12px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .health-pillars {
      flex: 1;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .pillar-card {
      width: calc(50% - 4px);
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 9px 11px;
      background: #f8fafc;
    }
    .empty-box {
      border: 1px dashed #cbd5e1;
      background: #f8fafc;
      border-radius: 12px;
      padding: 22px;
      text-align: center;
      color: #64748b;
      font-size: 12px;
      font-weight: 700;
    }
    .alert-strip {
      background: #fffbeb;
      border: 1px solid #fcd34d;
      border-radius: 12px;
      padding: 10px 14px;
      font-size: 11px;
      color: #78350f;
    }
    @media print {
      @page {
        size: A4 portrait;
        margin: 0;
      }
      html, body {
        width: ${PAGE_WIDTH_PX}px;
        background: #ffffff;
      }
    }
  `;
}

function buildReportBlocks(report: BuiltFinancialReport): string[] {
  const { kpis, currency, options, byType } = report;
  const blocks: string[] = [];

  // 1. Hero Header
  blocks.push(`
    <div class="pdf-block" data-hero="1">
      <div class="hero">
        <div style="flex:1; min-width:0;">
          <span class="hero-brand">مصاريفي • تقرير مالي</span>
          <h1 class="hero-title">${escapeHtml(report.title)}</h1>
          <p class="hero-sub">${escapeHtml(report.subtitle)}</p>
        </div>
        <div class="hero-meta">
          <div class="hero-meta-row">
            <span class="hero-meta-label">الفترة:</span>
            <span class="hero-meta-val">${escapeHtml(report.periodLabel)}</span>
          </div>
          <div class="hero-meta-row">
            <span class="hero-meta-label">النطاق:</span>
            <span class="hero-meta-val">${ltrNum(report.rangeLabel)}</span>
          </div>
          <div class="hero-meta-row">
            <span class="hero-meta-label">التصدير:</span>
            <span class="hero-meta-val">${ltrNum(report.generatedAtLabel)}</span>
          </div>
          ${
            report.userName
              ? `<div class="hero-meta-row">
                  <span class="hero-meta-label">المستخدم:</span>
                  <span class="hero-meta-val">${escapeHtml(report.userName)}</span>
                </div>`
              : ''
          }
        </div>
      </div>
    </div>
  `);

  // 2. KPI Summary & 50/30/20
  if (options.includeSummary) {
    const netClass = kpis.netSavings >= 0 ? 'c-indigo' : 'c-rose';
    const fourthCard =
      options.includeBudget && kpis.budgetLimit > 0
        ? `
          <div class="kpi-card">
            <div class="kpi-label">استهلاك الميزانية</div>
            <div class="kpi-value ${(kpis.budgetUtilizationPct || 0) >= 100 ? 'c-rose' : (kpis.budgetUtilizationPct || 0) >= 80 ? 'c-amber' : 'c-emerald'}">
              ${fmtPct(kpis.budgetUtilizationPct)}
            </div>
            <div class="kpi-sub">السقف: ${fmtMoney(kpis.budgetLimit, currency)}</div>
          </div>
        `
        : `
          <div class="kpi-card">
            <div class="kpi-label">معدل الادخار</div>
            <div class="kpi-value ${(kpis.savingsRate || 0) >= 20 ? 'c-emerald' : 'c-amber'}">
              ${fmtPct(kpis.savingsRate)}
            </div>
            <div class="kpi-sub">الادخار المخصص: ${fmtMoney(kpis.totalDedicatedSavings, currency)}</div>
          </div>
        `;

    blocks.push(`
      <div class="pdf-block">
        <div class="section-title">
          <span>ملخص الأداء المالي</span>
          <span class="section-note">متوسط الصرف اليومي: ${fmtMoney(kpis.dailyAverageExpense, currency)}</span>
        </div>
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">إجمالي الدخل</div>
            <div class="kpi-value c-emerald">${fmtMoney(kpis.totalIncome, currency)}</div>
            <div class="kpi-sub">${ltrNum(String(kpis.incomeCount))} عملية${kpis.incomeDiffPct !== null ? ` • ${fmtPct(kpis.incomeDiffPct, true)}` : ''}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">إجمالي المصاريف</div>
            <div class="kpi-value c-rose">${fmtMoney(kpis.totalExpense, currency)}</div>
            <div class="kpi-sub">${ltrNum(String(kpis.expenseCount))} عملية${kpis.expenseDiffPct !== null ? ` • ${fmtPct(kpis.expenseDiffPct, true)}` : ''}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">صافي الرصيد</div>
            <div class="kpi-value ${netClass}">${fmtMoney(kpis.netSavings, currency)}</div>
            <div class="kpi-sub">${kpis.netSavings >= 0 ? 'فائض إيجابي' : 'عجز في الفترة'}</div>
          </div>
          ${fourthCard}
        </div>
      </div>
    `);

    // 50/30/20 distribution
    if (byType.need + byType.want + byType.saving > 0) {
      blocks.push(`
        <div class="pdf-block">
          <div class="panel">
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:900; color:#0f172a;">
              <span>توزيع الإنفاق وفق قاعدة 50 / 30 / 20</span>
              <span style="font-size:10px; color:#64748b; font-weight:700;">الادخار المخصص: ${fmtMoney(kpis.totalDedicatedSavings, currency)}</span>
            </div>
            <div class="stack-bar">
              <div style="width:${byType.needPct}%; background:#3b82f6;"></div>
              <div style="width:${byType.wantPct}%; background:#f59e0b;"></div>
              <div style="width:${byType.savingPct}%; background:#10b981;"></div>
            </div>
            <div class="stack-legend">
              <div class="legend-item">
                <div><span class="dot" style="background:#3b82f6;"></span><strong>الاحتياجات</strong> (المرجع 50%)</div>
                <div style="margin-top:4px; font-weight:900; color:#1e3a8a;">${fmtMoney(byType.need, currency)} • ${fmtPct(byType.needPct)}</div>
              </div>
              <div class="legend-item">
                <div><span class="dot" style="background:#f59e0b;"></span><strong>الرغبات</strong> (المرجع 30%)</div>
                <div style="margin-top:4px; font-weight:900; color:#92400e;">${fmtMoney(byType.want, currency)} • ${fmtPct(byType.wantPct)}</div>
              </div>
              <div class="legend-item">
                <div><span class="dot" style="background:#10b981;"></span><strong>الادخار</strong> (المرجع 20%)</div>
                <div style="margin-top:4px; font-weight:900; color:#065f46;">${fmtMoney(byType.saving, currency)} • ${fmtPct(byType.savingPct)}</div>
              </div>
            </div>
          </div>
        </div>
      `);
    }

    // Active budget threshold alerts strip
    if (options.includeBudget && report.alerts.length > 0) {
      const itemsHtml = report.alerts
        .slice(0, 6)
        .map((a) => {
          const isOver = a.severity === 'exceeded';
          return `<span style="display:inline-block; margin:4px 0 0 6px; padding:3px 8px; border-radius:999px; font-size:10px; font-weight:700; background:${isOver ? '#ffe4e6' : '#fef3c7'}; color:${isOver ? '#9f1239' : '#92400e'}; border:1px solid ${isOver ? '#fda4af' : '#fcd34d'};">${escapeHtml(a.categoryName)}: ${ltrNum(`${Math.round(a.percentage)}%`)}</span>`;
        })
        .join('');
      blocks.push(`
        <div class="pdf-block">
          <div class="alert-strip">
            <div style="font-weight:900; margin-bottom:2px;">تنبيهات سقف الميزانية (${ltrNum(String(report.alerts.length))})</div>
            <div>${itemsHtml}</div>
          </div>
        </div>
      `);
    }
  }

  // Empty period notice
  if (!report.hasAnyActivity) {
    blocks.push(`
      <div class="pdf-block">
        <div class="empty-box">لا توجد عمليات دخل أو مصاريف مسجلة خلال الفترة المختارة (${escapeHtml(report.rangeLabel)}).</div>
      </div>
    `);
  }

  // 3. Monthly Trend Bar Chart (Pure CSS bars for pixel-perfect html2canvas rendering)
  if (options.includeMonthlyTrend && report.monthlySeries.length > 0) {
    const maxVal = Math.max(
      1,
      ...report.monthlySeries.map((m) => Math.max(m.income, m.expense, m.dedicatedSavings))
    );
    const barW = report.monthlySeries.length > 8 ? 6 : 12;

    const colsHtml = report.monthlySeries
      .map((m) => {
        const incH = Math.round((m.income / maxVal) * 100);
        const expH = Math.round((m.expense / maxVal) * 100);
        const savH = Math.round((m.dedicatedSavings / maxVal) * 100);
        return `
          <div class="chart-col">
            <div class="chart-pair">
              <div class="bar-seg" style="width:${barW}px; height:${incH}%; background:#10b981;"></div>
              <div class="bar-seg" style="width:${barW}px; height:${expH}%; background:#f43f5e;"></div>
              <div class="bar-seg" style="width:${barW}px; height:${savH}%; background:#6366f1;"></div>
            </div>
          </div>
        `;
      })
      .join('');

    const labelsHtml = report.monthlySeries
      .map((m) => `<div class="chart-lbl">${escapeHtml(m.shortLabel)}</div>`)
      .join('');

    const trendRowsHtml = report.monthlySeries
      .map(
        (m) => `
          <tr>
            <td><strong>${escapeHtml(m.fullLabel)}</strong></td>
            <td class="c-emerald">${fmtMoney(m.income, currency)}</td>
            <td class="c-rose">${fmtMoney(m.expense, currency)}</td>
            <td>${fmtMoney(m.dedicatedSavings, currency)}</td>
            <td style="font-weight:700; color:${m.netSavings >= 0 ? '#059669' : '#e11d48'};">${fmtMoney(m.netSavings, currency)}</td>
            <td>${fmtPct(m.savingsRate)}</td>
          </tr>
        `
      )
      .join('');

    blocks.push(`
      <div class="pdf-block">
        <div class="section-title">
          <span>التحليل والمقارنة الشهرية</span>
          <span class="section-note">
            <span class="dot" style="background:#10b981;"></span>الدخل
            <span class="dot" style="background:#f43f5e; margin-right:10px;"></span>المصاريف
            <span class="dot" style="background:#6366f1; margin-right:10px;"></span>الادخار
          </span>
        </div>
        <div class="chart-box" style="margin-bottom:10px;">
          <div class="chart-bars">${colsHtml}</div>
          <div class="chart-labels">${labelsHtml}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>الشهر</th>
              <th>الدخل</th>
              <th>المصاريف</th>
              <th>الادخار المخصص</th>
              <th>صافي الرصيد</th>
              <th>معدل الادخار</th>
            </tr>
          </thead>
          <tbody>${trendRowsHtml}</tbody>
        </table>
      </div>
    `);
  }

  // 4. Categories & Budget Breakdown (chunked cleanly)
  if ((options.includeCategories || options.includeBudget) && report.categories.length > 0) {
    const showBudgetCols = options.includeBudget;
    const chunks = chunkArray(report.categories, CATEGORY_CHUNK_SIZE);
    const totalCatLimit = report.categories.reduce((s, c) => s + (c.budgetLimit || 0), 0);

    chunks.forEach((chunk, chunkIdx) => {
      const isLast = chunkIdx === chunks.length - 1;
      const rowsHtml = chunk
        .map((c) => {
          const pctBar =
            c.utilizationPct !== null
              ? Math.min(100, Math.max(0, c.utilizationPct))
              : Math.min(100, Math.max(0, c.percent));
          const barColor =
            c.status === 'exceeded'
              ? '#e11d48'
              : c.status === 'warning'
              ? '#f59e0b'
              : sanitizeHexColor(c.color, '#10b981');
          const badgeClass =
            c.status === 'exceeded'
              ? 'b-over'
              : c.status === 'warning'
              ? 'b-warn'
              : c.status === 'safe'
              ? 'b-safe'
              : 'b-none';

          return `
            <tr>
              <td>
                <span class="dot" style="background:${sanitizeHexColor(c.color, '#64748b')};"></span>
                <strong>${escapeHtml(c.name)}</strong>
              </td>
              <td>${ltrNum(String(c.count))}</td>
              <td><strong>${fmtMoney(c.value, currency)}</strong></td>
              <td style="width:92px;">
                <div style="font-size:9px; font-weight:700; color:#475569; margin-bottom:2px;">${fmtPct(c.percent)}</div>
                <div class="budget-bar-bg"><div class="budget-bar-fill" style="width:${pctBar}%; background:${barColor};"></div></div>
              </td>
              ${
                showBudgetCols
                  ? `
                    <td>${c.budgetLimit > 0 ? fmtMoney(c.budgetLimit, currency) : '—'}</td>
                    <td style="color:${c.remaining !== null && c.remaining < 0 ? '#e11d48' : '#059669'}; font-weight:700;">
                      ${c.remaining !== null ? fmtMoney(c.remaining, currency) : '—'}
                    </td>
                    <td><span class="badge ${badgeClass}">${escapeHtml(c.statusLabel)}</span></td>
                  `
                  : ''
              }
            </tr>
          `;
        })
        .join('');

      const totalRowHtml = isLast
        ? `
          <tr class="total-row">
            <td>الإجمالي</td>
            <td>${ltrNum(String(report.categories.reduce((s, c) => s + c.count, 0)))}</td>
            <td>${fmtMoney(kpis.totalExpense, currency)}</td>
            <td>${kpis.totalExpense > 0 ? ltrNum('100%') : '—'}</td>
            ${
              showBudgetCols
                ? `
                  <td>${totalCatLimit > 0 ? fmtMoney(totalCatLimit, currency) : '—'}</td>
                  <td>${totalCatLimit > 0 ? fmtMoney(totalCatLimit - kpis.totalExpense, currency) : '—'}</td>
                  <td></td>
                `
                : ''
            }
          </tr>
        `
        : '';

      blocks.push(`
        <div class="pdf-block">
          <div class="section-title">
            <span>توزيع المصاريف حسب الفئة${chunks.length > 1 ? ` (${chunkIdx + 1}/${chunks.length})` : ''}</span>
            <span class="section-note">${ltrNum(String(report.categories.length))} فئة</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>الفئة</th>
                <th>العدد</th>
                <th>المصروف</th>
                <th>الحصة</th>
                ${showBudgetCols ? '<th>السقف</th><th>المتبقي</th><th>الحالة</th>' : ''}
              </tr>
            </thead>
            <tbody>${rowsHtml}${totalRowHtml}</tbody>
          </table>
        </div>
      `);
    });
  }

  // 5. Financial Health Score
  if (options.includeHealthScore && report.healthReport) {
    const h = report.healthReport;
    const pillars = [
      h.pillars.savingsRate,
      h.pillars.budgetDiscipline,
      h.pillars.emergencyRunway,
      h.pillars.needsVsWants,
    ];
    const pillarsHtml = pillars
      .map((p) => {
        const col =
          p.status === 'excellent'
            ? '#10b981'
            : p.status === 'good'
            ? '#3b82f6'
            : p.status === 'warning'
            ? '#f59e0b'
            : '#e11d48';
        const pct = Math.min(100, Math.max(0, Math.round(p.percentage)));
        return `
          <div class="pillar-card">
            <div style="display:flex; justify-content:space-between; font-size:10px; font-weight:700; margin-bottom:4px;">
              <span>${escapeHtml(p.title)}</span>
              <span style="color:${col};">${ltrNum(`${p.score}/${p.maxScore}`)}</span>
            </div>
            <div class="budget-bar-bg"><div class="budget-bar-fill" style="width:${pct}%; background:${col};"></div></div>
            <div style="font-size:9px; color:#64748b; margin-top:4px;">${escapeHtml(p.displayValue)}</div>
          </div>
        `;
      })
      .join('');

    blocks.push(`
      <div class="pdf-block">
        <div class="section-title">
          <span>مؤشر الصحة المالية</span>
          <span class="section-note">التقييم: ${escapeHtml(h.grade)}</span>
        </div>
        <div class="health-grid">
          <div class="health-score-box">
            <div style="font-size:10px; color:#94a3b8; font-weight:700;">النتيجة الإجمالية</div>
            <div style="font-size:32px; font-weight:900; color:#34d399; line-height:1.15; margin:4px 0;">${ltrNum(String(Math.round(h.score)))}</div>
            <div style="font-size:11px; font-weight:700; color:#ffffff;">${escapeHtml(h.grade)}</div>
          </div>
          <div class="health-pillars">${pillarsHtml}</div>
        </div>
      </div>
    `);
  }

  // 6. Savings Goals
  if (options.includeGoals && report.goals.length > 0) {
    const rowsHtml = report.goals
      .slice(0, 12)
      .map(
        (g) => `
          <tr>
            <td><strong>${escapeHtml(g.name)}</strong></td>
            <td>${fmtMoney(g.current, currency)}</td>
            <td>${fmtMoney(g.target, currency)}</td>
            <td>${fmtMoney(g.remaining, currency)}</td>
            <td style="width:95px;">
              <div style="font-size:9px; font-weight:700; color:#065f46; margin-bottom:2px;">${ltrNum(`${g.percent}%`)}</div>
              <div class="budget-bar-bg"><div class="budget-bar-fill" style="width:${g.percent}%; background:${sanitizeHexColor(g.color, '#10b981')};"></div></div>
            </td>
            <td><span class="badge ${g.isCompleted ? 'b-safe' : 'b-none'}">${g.isCompleted ? 'مكتمل' : 'قيد التقدم'}</span></td>
          </tr>
        `
      )
      .join('');

    blocks.push(`
      <div class="pdf-block">
        <div class="section-title">
          <span>أهداف الادخار والتقدم</span>
          <span class="section-note">${ltrNum(String(report.goals.length))} هدف</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>الهدف</th>
              <th>المدخر</th>
              <th>المستهدف</th>
              <th>المتبقي</th>
              <th>الإنجاز</th>
              <th>الحالة</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `);
  }

  // 7. Detailed Expenses Log (chunked so rows never split across pages)
  if (options.includeTransactions && report.expenseRows.length > 0) {
    const chunks = chunkArray(report.expenseRows, EXPENSE_CHUNK_SIZE);
    const totalAllExp = report.expenseRows.reduce((s, r) => s + r.amount, 0);

    chunks.forEach((chunk, idx) => {
      const isLast = idx === chunks.length - 1;
      const rowsHtml = chunk
        .map(
          (r) => `
            <tr>
              <td style="white-space:nowrap;">${ltrNum(r.dateFormatted)}</td>
              <td>
                <span class="dot" style="background:${r.categoryColor};"></span>
                ${escapeHtml(r.categoryName)}
              </td>
              <td style="max-width:210px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(r.note)}</td>
              <td>${escapeHtml(r.accountName)}</td>
              <td>${escapeHtml(r.paymentLabel)}</td>
              <td style="font-weight:700; color:${r.isSaving ? '#059669' : '#0f172a'}; white-space:nowrap;">
                ${fmtMoney(r.amount, currency)}
                ${r.isSaving ? ' <span class="badge b-save">ادخار</span>' : ''}
              </td>
            </tr>
          `
        )
        .join('');

      const totalRow = isLast
        ? `
          <tr class="total-row">
            <td colspan="5">إجمالي سجل المصاريف (${ltrNum(String(report.expenseRows.length))} عملية)</td>
            <td>${fmtMoney(totalAllExp, currency)}</td>
          </tr>
        `
        : '';

      blocks.push(`
        <div class="pdf-block">
          <div class="section-title">
            <span>سجل المصاريف التفصيلي${chunks.length > 1 ? ` (${idx + 1}/${chunks.length})` : ''}</span>
            <span class="section-note">${ltrNum(String(report.expenseRows.length))} عملية</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>الفئة</th>
                <th>البيان</th>
                <th>الحساب</th>
                <th>الدفع</th>
                <th>المبلغ</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}${totalRow}</tbody>
          </table>
        </div>
      `);
    });
  }

  // 8. Income Log (chunked)
  if (options.includeIncome && report.incomeRows.length > 0) {
    const chunks = chunkArray(report.incomeRows, INCOME_CHUNK_SIZE);
    chunks.forEach((chunk, idx) => {
      const isLast = idx === chunks.length - 1;
      const rowsHtml = chunk
        .map(
          (r) => `
            <tr>
              <td style="white-space:nowrap;">${ltrNum(r.dateFormatted)}</td>
              <td><strong>${escapeHtml(r.source)}</strong></td>
              <td>${escapeHtml(r.accountName)}</td>
              <td class="c-emerald" style="font-weight:700; white-space:nowrap;">${fmtMoney(r.amount, currency)}</td>
            </tr>
          `
        )
        .join('');
      const totalRow = isLast
        ? `
          <tr class="total-row">
            <td colspan="3">إجمالي سجل الدخل (${ltrNum(String(report.incomeRows.length))} عملية)</td>
            <td>${fmtMoney(kpis.totalIncome, currency)}</td>
          </tr>
        `
        : '';

      blocks.push(`
        <div class="pdf-block">
          <div class="section-title">
            <span>سجل الدخل${chunks.length > 1 ? ` (${idx + 1}/${chunks.length})` : ''}</span>
            <span class="section-note">${ltrNum(String(report.incomeRows.length))} عملية</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>المصدر</th>
                <th>الحساب</th>
                <th>المبلغ</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}${totalRow}</tbody>
          </table>
        </div>
      `);
    });
  }

  return blocks;
}

function buildFullHtmlDocument(report: BuiltFinancialReport, blocks: string[]): string {
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(report.title)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;900&display=swap" rel="stylesheet" />
    <style>${getBaseStyles()}</style>
  </head>
  <body>
    <div id="staging" style="width:${PAGE_WIDTH_PX - 72}px; margin:0 auto;">
      ${blocks.join('\n')}
    </div>
    <div id="pages"></div>
  </body>
</html>`;
}

function waitForIframeLoad(iframe: HTMLIFrameElement, timeoutMs = 4000): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    iframe.addEventListener(
      'load',
      () => {
        window.clearTimeout(timer);
        finish();
      },
      { once: true }
    );
  });
}

async function waitForFonts(doc: Document): Promise<void> {
  try {
    if (doc.fonts && doc.fonts.ready) {
      await Promise.race([doc.fonts.ready, new Promise((r) => window.setTimeout(r, 2500))]);
    }
  } catch {
    // Proceed with system Arabic font fallback
  }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

function paginateIntoA4Pages(doc: Document, report: BuiltFinancialReport): HTMLElement[] {
  const staging = doc.getElementById('staging');
  const pagesRoot = doc.getElementById('pages');
  if (!staging || !pagesRoot) return [];

  const blockEls = Array.from(staging.children) as HTMLElement[];
  const pages: HTMLElement[] = [];

  const createPage = (isFirst: boolean): { page: HTMLElement; available: number } => {
    const page = doc.createElement('div');
    page.className = 'pdf-page';
    let available = CONTENT_MAX_HEIGHT;
    if (!isFirst) {
      const bar = doc.createElement('div');
      bar.className = 'continuation-bar';
      bar.innerHTML = `<span>${escapeHtml(report.title)}</span><span>${escapeHtml(report.periodLabel)}</span>`;
      page.appendChild(bar);
      available -= 38;
    }
    pagesRoot.appendChild(page);
    pages.push(page);
    return { page, available };
  };

  let current = createPage(true);
  let usedHeight = 0;

  for (const block of blockEls) {
    const rect = block.getBoundingClientRect();
    const blockHeight = Math.ceil(rect.height) + 16;

    if (usedHeight > 0 && usedHeight + blockHeight > current.available) {
      current = createPage(false);
      usedHeight = 0;
    }

    current.page.appendChild(block);
    usedHeight += blockHeight;
  }

  staging.remove();

  const totalPages = pages.length;
  pages.forEach((page, idx) => {
    const footer = doc.createElement('div');
    footer.className = 'pdf-footer';
    footer.innerHTML = `
      <span>تم إنشاء التقرير بواسطة مصاريفي • ${ltrNum(report.generatedAtLabel)}</span>
      <span>صفحة ${ltrNum(String(idx + 1))} من ${ltrNum(String(totalPages))}</span>
    `;
    page.appendChild(footer);
  });

  return pages;
}

function createHiddenIframe(): HTMLIFrameElement {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-14000px';
  iframe.style.top = '0';
  iframe.style.width = `${PAGE_WIDTH_PX}px`;
  iframe.style.height = `${PAGE_HEIGHT_PX}px`;
  iframe.style.border = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.background = '#ffffff';
  document.body.appendChild(iframe);
  return iframe;
}

export async function generateReportPdf(
  report: BuiltFinancialReport
): Promise<GeneratedExportFile & { pageCount: number }> {
  const [{ jsPDF }, html2canvasMod] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ]);
  const html2canvas = html2canvasMod.default;

  const blocks = buildReportBlocks(report);
  const html = buildFullHtmlDocument(report, blocks);
  const iframe = createHiddenIframe();

  try {
    const loadPromise = waitForIframeLoad(iframe);
    iframe.srcdoc = html;
    await loadPromise;

    const doc = iframe.contentDocument;
    if (!doc) {
      throw new Error('تعذر تهيئة مستند الطباعة');
    }

    await waitForFonts(doc);
    const pages = paginateIntoA4Pages(doc, report);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();

    for (let i = 0; i < pages.length; i++) {
      const pageEl = pages[i];
      const canvas = await html2canvas(pageEl, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        width: PAGE_WIDTH_PX,
        height: PAGE_HEIGHT_PX,
        windowWidth: PAGE_WIDTH_PX,
        windowHeight: PAGE_HEIGHT_PX,
        logging: false,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.92);
      if (i > 0) {
        pdf.addPage('a4', 'portrait');
      }
      pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
    }

    const safeSlug = report.fileSlug.replace(/[^a-zA-Z0-9_-]/g, '-');
    const filename = `masarifi-report-${safeSlug}.pdf`;
    const blob = pdf.output('blob');
    const file = new File([blob], filename, { type: 'application/pdf' });
    return { blob, filename, file, pageCount: pages.length };
  } finally {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  }
}

export async function printReportPdf(report: BuiltFinancialReport): Promise<void> {
  const blocks = buildReportBlocks(report);
  const html = buildFullHtmlDocument(report, blocks);
  const iframe = createHiddenIframe();

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  try {
    const loadPromise = waitForIframeLoad(iframe);
    iframe.srcdoc = html;
    await loadPromise;

    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      cleanup();
      throw new Error('تعذر فتح نافذة الطباعة');
    }

    await waitForFonts(doc);
    paginateIntoA4Pages(doc, report);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    win.addEventListener('afterprint', cleanup, { once: true });
    win.focus();
    win.print();
    // Safety cleanup if afterprint never fires (e.g., certain mobile browsers)
    window.setTimeout(cleanup, 60_000);
  } catch (err) {
    cleanup();
    throw err;
  }
}
