
import { DataBlockConfig, ProcessedRow, AppConfig, ValidationResult } from '../types';

const BLACKLISTED_APPS = [
  "Mergeland - Merge Dragons and Build dragon home",
  "Merge Legend",
  "Merge Legend Amazon",
  "Test App",
  "Placeholder"
];

const weekdayFormatter = new Intl.DateTimeFormat('zh-CN', {
  weekday: 'long',
  timeZone: 'UTC'
});

// --- CACHE IMPLEMENTATION ---
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes
const memoryCache = new Map<string, { timestamp: number; data: ProcessedRow[] }>();

const getISOWeek = (date: Date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
};

const getMonthKey = (date: Date) => {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
};

const formatDateWithWeekday = (dateStr: string): string => {
  if (!dateStr) return '';
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const dateObj = new Date(Date.UTC(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3])));
    if (!isNaN(dateObj.getTime())) {
       return `${match[1]}-${match[2]}-${match[3]}(${weekdayFormatter.format(dateObj)})`;
    }
  }
  return dateStr;
};

const safeFloat = (val: any): number => {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return parseFloat(val.replace(/,/g, '')) || 0;
  return 0;
};

const ensureTokenFormat = (token: string) => {
  const t = (token || '').trim();
  if (!t) return '';
  return (t.startsWith('Bearer ') || t.startsWith('Token ')) ? t : `Bearer ${t}`;
};

const normalizeStoreName = (rawStore: string): string => {
  if (!rawStore) return 'unknown';
  const s = rawStore.toLowerCase();
  if (s.includes('itunes') || s.includes('ios') || s.includes('apple')) return 'ios';
  if (s.includes('google') || s.includes('android')) return 'android';
  return s;
};

const normalizeNetworkName = (rawName: string): string => {
  if (!rawName) return 'Organic';
  const lower = rawName.toLowerCase().trim();
  if (lower === 'organic') return 'Organic';
  if (lower.includes('google')) return 'Google Ads';
  if (lower.includes('facebook') || lower.includes('meta')) return 'Facebook';
  if (lower.includes('apple') || lower.includes('search ads')) return 'Apple';
  if (lower.includes('applovin')) return 'Applovin';
  if (lower.includes('unity')) return 'Unity Ads';
  return rawName;
};

const PROXY_PROVIDERS = [
  {
    name: 'CorsProxy.io',
    build: (target: string) => `https://corsproxy.io/?${encodeURIComponent(target)}`,
    parse: async (res: Response) => res
  }
];

const fetchWithProxyFallback = async (targetUrl: string, options: RequestInit, useProxy: boolean): Promise<any> => {
  const safeParse = async (res: Response) => {
    const text = await res.text();
    if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
      throw new Error(`PROXY_HTML_FALLBACK: ${text.substring(0, 100)}...`);
    }
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error(`无法解析服务器返回的数据。内容: ${text.substring(0, 100)}...`);
    }
  };

  try {
    const directRes = await fetch(targetUrl, { ...options, cache: 'default' });
    if (directRes.ok) {
      try {
        return await safeParse(directRes);
      } catch (e: any) {
        if (!e.message.includes('PROXY_HTML_FALLBACK')) throw e;
        // If HTML, fall through
      }
    } else if (directRes.status === 401) {
      throw new Error("TOKEN_INVALID");
    } else if (directRes.status >= 400 && directRes.status < 500) {
      const errText = await directRes.text();
      throw new Error(`Adjust API 报错 (${directRes.status}): ${errText}`);
    }
  } catch (e: any) {
    if (e.message === "TOKEN_INVALID") throw new Error("Adjust Token 无效。");
    if (e.message.startsWith('Adjust API 报错')) throw e;
    if (!useProxy) throw new Error("CORS_BLOCKED");
  }

  if (!useProxy) {
     throw new Error("无法直连 Adjust API。请检查网络或开启‘跨域代理’。推荐安装‘Allow CORS’插件并关闭代理。");
  }

  // Try Vite proxy first
  try {
    const proxyUrl = targetUrl.replace('https://automate.adjust.com', '/api/adjust');
    const response = await fetch(proxyUrl, options);
    if (response.ok) {
      try {
        return await safeParse(response);
      } catch (e: any) {
        if (!e.message.includes('PROXY_HTML_FALLBACK')) throw e;
        console.warn('Vite proxy returned HTML fallback, trying external proxies...');
      }
    } else if (response.status >= 400 && response.status < 500 && response.status !== 401) {
      const errText = await response.text();
      throw new Error(`Adjust API 报错 (${response.status}): ${errText}`);
    }
  } catch (e: any) {
    if (e.message && e.message.startsWith('Adjust API 报错')) throw e;
  }

  for (const provider of PROXY_PROVIDERS) {
    try {
      const response = await fetch(provider.build(targetUrl), options);
      if (response.ok) {
        try {
          return await safeParse(response);
        } catch (e: any) {
          if (!e.message.includes('PROXY_HTML_FALLBACK')) throw e;
          console.warn(`Provider ${provider.name} returned HTML, skipping...`);
        }
      } else if (response.status >= 400 && response.status < 500 && response.status !== 401) {
        const errText = await response.text();
        throw new Error(`Adjust API 报错 (${response.status}): ${errText}`);
      }
    } catch (e: any) {
      if (e.message && e.message.startsWith('Adjust API 报错')) throw e;
    }
  }
  
  throw new Error(`连接失败。所有代理节点均失效，请检查网络或稍后重试。`);
};

const getMetricsForBlock = (blockId: string): string => {
  if (blockId.includes('roi')) return 'cost,roas_d0,roas_d1,roas_d2,roas_d3,roas_d4,roas_d5,roas_d6,roas_d13,roas_d20';
  if (blockId.includes('retention')) return 'installs,cost,retention_rate_d1,retention_rate_d2,retention_rate_d3,retention_rate_d4,retention_rate_d5,retention_rate_d6,retention_rate_d7,retention_rate_d14,retention_rate_d20';
  return 'cost,installs,all_revenue,ad_revenue,revenue,ecpi_all,roas_d0,all_revenue_total_d0,first_paying_users_d0,retention_rate_d1';
};

const splitDateRange = (start: string, end: string, chunkDays: number = 5): [string, string][] => {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const chunks: [string, string][] = [];
  let currentStart = new Date(startDate);
  
  while (currentStart <= endDate) {
    let currentEnd = new Date(currentStart);
    currentEnd.setDate(currentStart.getDate() + chunkDays - 1);
    if (currentEnd > endDate) currentEnd = new Date(endDate);
    chunks.push([currentStart.toISOString().split('T')[0], currentEnd.toISOString().split('T')[0]]);
    currentStart.setDate(currentStart.getDate() + chunkDays);
  }
  return chunks;
};

/**
 * 核心对齐抓取逻辑
 * 策略：1. 基础包抓取归因指标 (Cost, Installs) 2. 来源包叠加收入指标 (Ad Revenue)
 */
export const fetchAndProcessData = async (
  config: AppConfig, 
  block: DataBlockConfig, 
  startDate: string, 
  endDate: string, 
  adSources: string[] = [], 
  onProgress?: (percent: number, message: string) => void,
  forceRefresh: boolean = false
): Promise<ProcessedRow[]> => {
  // 1. Check Cache
  const cacheKey = JSON.stringify({
    token: config.adjust_api.user_token,
    blockId: block.id,
    grouping: block.grouping,
    filter: block.filter,
    start: startDate,
    end: endDate,
    sources: [...adSources].sort(),
    proxy: config.adjust_api.use_proxy
  });

  if (!forceRefresh) {
    const cachedEntry = memoryCache.get(cacheKey);
    if (cachedEntry && (Date.now() - cachedEntry.timestamp < CACHE_TTL)) {
      if (onProgress) onProgress(100, "从内存缓存加载数据...");
      return cachedEntry.data;
    }
  }

  const userToken = config.adjust_api.user_token;
  const useProxy = config.adjust_api.use_proxy || false;
  
  const CHUNK_SIZE = useProxy ? 3 : 5; 
  const CONCURRENCY = useProxy ? 1 : 4; 
  const chunks = splitDateRange(startDate, endDate, CHUNK_SIZE);
  
  const isPeriodSummary = block.id.includes('summary');
  const needsAdRevenue = !block.id.includes('spend') && !block.id.includes('retention');
  const metrics = getMetricsForBlock(block.id);
  
  const dims = ['app', 'network', 'store_type'];
  if (block.grouping) block.grouping.forEach(g => { if (g === 'date') dims.push('day'); else if (g && !g.includes('=')) dims.push(g); });
  if (block.id === 'block_spend_details') dims.push('adgroup', 'campaign');
  const finalDims = Array.from(new Set(dims)).join(',');

  const fetchChunk = async (s: string, e: string, adSource?: string) => {
    const params = new URLSearchParams({ date_period: `${s}:${e}`, dimensions: finalDims, metrics, ad_spend_mode: 'network' });
    if (adSource) params.append('ad_revenue_source', adSource);
    const targetUrl = `https://automate.adjust.com/reports-service/report?${params.toString()}`;
    
    for (let i = 0; i < 3; i++) {
      try {
        const data = await fetchWithProxyFallback(targetUrl, {
            method: 'GET',
            headers: { 'Authorization': ensureTokenFormat(userToken), 'Accept': 'application/json' }
        }, useProxy);
        return data.rows || [];
      } catch (err: any) {
        if (err.message && err.message.includes('Adjust API 报错')) throw err;
        if (i === 2) throw err;
        await new Promise(r => setTimeout(r, 500 * (i + 1))); 
      }
    }
    return [];
  };

  const allChunkResults: any[] = [];

  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    const batch = chunks.slice(i, i + CONCURRENCY);
    const progressPercent = Math.round((i / chunks.length) * 100);
    
    if (onProgress) onProgress(progressPercent, `正在精准对齐抓取: ${batch.map(b=>b[0]).join(',')}...`);
    
    const results = await Promise.all(batch.map(async ([s, e]) => {
      // 1. 获取基础数据 (包含正确的消耗、安装数和内购收入)
      const baseData = await fetchChunk(s, e);
      
      // 2. 获取广告收入数据
      let sourceData: Record<string, any[]> = {};
      
      // 如果没有勾选任何来源，针对 P15 应用默认抓取 MAX SDK (由于历史原因)
      const sourcesToFetch = adSources.length > 0 ? adSources : ['applovin_max_sdk'];
      
      if (needsAdRevenue) {
        const sourcePromises = sourcesToFetch.map(async src => ({ src, rows: await fetchChunk(s, e, src) }));
        const res = await Promise.all(sourcePromises);
        res.forEach(item => { sourceData[item.src] = item.rows; });
      }

      return { baseData, sourceData, sourcesToFetch };
    }));
    
    allChunkResults.push(...results);
  }

  if (onProgress) onProgress(95, "正在进行最终的数据聚合与 ROI 校验...");

  const aggregateMap = new Map<string, any>();
  const getRowKey = (r: any) => `${(r.app||'').toLowerCase()}__${(r.network||'').toLowerCase()}__${(r.day||r.date||'')}__${(r.store_type||'').toLowerCase()}__${(r.country||'').toLowerCase()}__${(r.adgroup||'').toLowerCase()}__${(r.campaign||'').toLowerCase()}`;

  allChunkResults.forEach(chunk => {
    const { baseData, sourceData, sourcesToFetch } = chunk;
    
    // 为每个来源建立索引以便快速合并
    const sourceMaps: Record<string, Map<string, any>> = {};
    Object.entries(sourceData).forEach(([src, rows]) => {
       const m = new Map();
       (rows as any[]).forEach(r => m.set(getRowKey(r), r));
       sourceMaps[src] = m;
    });

    baseData.forEach((row: any) => {
      const app = row.app || "Unknown";
      if (BLACKLISTED_APPS.some(b => app.includes(b))) return;
      
      const rowKey = getRowKey(row);
      const date = row.day || row.date || "";
      const dimKey = `${date}_${app}_${row.store_type}_${row.network}_${row.country}_${row.adgroup}_${row.campaign}`;
      
      if (!aggregateMap.has(dimKey)) {
          aggregateMap.set(dimKey, { ...row, cost: 0, installs: 0, revenue: 0, ad_revenue: 0, all_revenue: 0, all_revenue_total_d0: 0, first_paying_users_d0: 0 });
      }
      
      const entry = aggregateMap.get(dimKey);
      
      // 1. 基础指标 (只从 baseData 累加，确保不翻倍)
      entry.cost += safeFloat(row.cost);
      entry.installs += safeFloat(row.installs);
      entry.revenue += safeFloat(row.revenue); // 基础内购收入
      entry.first_paying_users_d0 += safeFloat(row.first_paying_users_d0);

      // 2. 广告收入叠加 (根据选中的来源进行精准累加)
      let summedAdRevenue = 0;
      let summedAllRevD0 = 0;
      
      // 如果用户没有选来源且不是 P15，默认用 baseData 自己的广告收入
      if (adSources.length === 0 && !app.toLowerCase().includes('p15')) {
          summedAdRevenue = safeFloat(row.ad_revenue);
          summedAllRevD0 = safeFloat(row.all_revenue_total_d0);
      } else {
          // 否则，从选中的来源中合并
          sourcesToFetch.forEach(src => {
             const srcRow = sourceMaps[src]?.get(rowKey);
             if (srcRow) {
                summedAdRevenue += safeFloat(srcRow.ad_revenue);
                summedAllRevD0 += safeFloat(srcRow.all_revenue_total_d0);
             }
          });
      }
      
      entry.ad_revenue += summedAdRevenue;
      entry.all_revenue_total_d0 += summedAllRevD0;
      // 重新计算总收入 = 本行内购 + 累加后的广告收入
      entry.all_revenue = entry.revenue + entry.ad_revenue;
    });
  });

  if (onProgress) onProgress(100, "同步完成，数据已对齐！");

  const finalData = Array.from(aggregateMap.values()).map((row, idx) => {
    const installs = row.installs;
    const cost = row.cost;
    const totalRev = row.all_revenue;
    const dStr = row.day || row.date || "";

    return {
      id: `${block.id}-${idx}`,
      appName: row.app,
      storeType: normalizeStoreName(row.store_type),
      network: normalizeNetworkName(row.network),
      country: row.country || "Global",
      sourceAccountId: row.adgroup || '-',
      campaignName: row.campaign || 'Unknown',
      version: block.label_value_fixed || "All",
      dateStr: isPeriodSummary ? (block.id === 'block_weekly_summary' ? getISOWeek(new Date(dStr)) : getMonthKey(new Date(dStr))) : formatDateWithWeekday(dStr),
      cost: Number(cost.toFixed(2)),
      totalRevenue: Number(totalRev.toFixed(2)),
      adRevenue: Number(row.ad_revenue.toFixed(2)),
      iapRevenue: Number(row.revenue.toFixed(2)),
      cohortRevenue: Number(row.all_revenue_total_d0.toFixed(2)),
      installs: Math.floor(installs),
      cpa: installs > 0 ? Number((cost / installs).toFixed(2)) : 0,
      roi: cost > 0 ? totalRev / cost : 0,
      arpu: installs > 0 ? Number((totalRev / installs).toFixed(2)) : 0,
      userPayCost: safeFloat(row.first_paying_users_d0) > 0 ? Number((cost / safeFloat(row.first_paying_users_d0)).toFixed(2)) : 0,
      paidInstalls: Math.floor(safeFloat(row.first_paying_users_d0)),
      paidArppu: safeFloat(row.first_paying_users_d0) > 0 ? Number((totalRev / safeFloat(row.first_paying_users_d0)).toFixed(2)) : 0,
      payRate: installs > 0 ? safeFloat(row.first_paying_users_d0) / installs : 0,
      retention1: safeFloat(row.retention_rate_d1),
      retention2: safeFloat(row.retention_rate_d2),
      retention3: safeFloat(row.retention_rate_d3),
      retention4: safeFloat(row.retention_rate_d4),
      retention5: safeFloat(row.retention_rate_d5),
      retention6: safeFloat(row.retention_rate_d6),
      retention7: safeFloat(row.retention_rate_d7),
      retention14: safeFloat(row.retention_rate_d14),
      retention20: safeFloat(row.retention_rate_d20),
      roiD1: safeFloat(row.roas_d1),
      roiD2: safeFloat(row.roas_d2),
      roiD3: safeFloat(row.roas_d3),
      roiD4: safeFloat(row.roas_d4),
      roiD5: safeFloat(row.roas_d5),
      roiD6: safeFloat(row.roas_d6),
      roiD13: safeFloat(row.roas_d13),
      roiD20: safeFloat(row.roas_d20)
    };
  });

  // Save to memory cache
  memoryCache.set(cacheKey, { timestamp: Date.now(), data: finalData });
  return finalData;
};

export const fetchApps = async (userToken: string, useProxy: boolean = false) => {
  const params = new URLSearchParams({ date_period: 'this_month', dimensions: 'app', metrics: 'installs' });
  const targetUrl = `https://automate.adjust.com/reports-service/report?${params.toString()}`;
  const data = await fetchWithProxyFallback(targetUrl, {
    method: 'GET',
    headers: { 'Authorization': ensureTokenFormat(userToken), 'Accept': 'application/json' }
  }, useProxy);
  return (data.rows || []).filter((r: any) => !BLACKLISTED_APPS.some(b => r.app.includes(b))).map((r: any) => ({ name: r.app, token: 'unknown' }));
};

export const validateDataset = (data: ProcessedRow[]): ValidationResult => {
  if (!data || data.length === 0) return { status: 'warning', messages: ['无数据。'] };
  return { status: 'success', messages: [] };
};
