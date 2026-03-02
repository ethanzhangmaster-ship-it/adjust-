
import { ProcessedRow, AppConfig } from '../types';

/**
 * 获取飞书 Tenant Access Token
 */
async function getTenantAccessToken(config: AppConfig) {
  const { app_id, app_secret } = config.feishu_config;
  const useProxy = config.adjust_api.use_proxy;
  
  if (!app_id || !app_secret) throw new Error("缺失 App ID 或 App Secret");

  let url = "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal";
  if (useProxy) {
    url = `https://corsproxy.io/?${encodeURIComponent(url)}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ app_id, app_secret })
  });

  const data = await response.json();
  if (!response.ok || data.code !== 0) {
    throw new Error(`鉴权失败 (${data.code}): ${data.msg || "请检查 App ID 和 Secret"}`);
  }
  return data.tenant_access_token;
}

/**
 * 获取表格下的所有子表 (Sheets)
 */
export async function getSpreadsheetSheets(config: AppConfig, spreadsheetToken: string) {
  const token = await getTenantAccessToken(config);
  const useProxy = config.adjust_api.use_proxy;

  let url = `https://open.feishu.cn/open-apis/sheets/v3/spreadsheets/${spreadsheetToken}/sheets`;
  if (useProxy) {
    url = `https://corsproxy.io/?${encodeURIComponent(url)}`;
  }

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });

  const result = await response.json();
  if (result.code !== 0) {
    throw new Error(result.msg || "获取子表列表失败");
  }
  
  return result.data.sheets.map((s: any) => ({
    title: s.title,
    sheet_id: s.sheet_id
  }));
}

/**
 * 测试飞书连接及表格权限
 */
export async function testFeishuConnection(config: AppConfig) {
  try {
    const token = await getTenantAccessToken(config);
    const { spreadsheet_token } = config.feishu_config;
    const useProxy = config.adjust_api.use_proxy;

    let url = `https://open.feishu.cn/open-apis/sheets/v3/spreadsheets/${spreadsheet_token}`;
    if (useProxy) {
      url = `https://corsproxy.io/?${encodeURIComponent(url)}`;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    const result = await response.json();
    if (result.code !== 0) {
       if (result.code === 1310243) throw new Error("无权限。请在飞书文档右上角点击‘分享’，搜寻并添加该自建应用为成员。");
       throw new Error(result.msg || "无法访问表格");
    }
    return true;
  } catch (e: any) {
    throw e;
  }
}

/**
 * 将数据同步到飞书电子表格
 */
export async function syncToFeishu(config: AppConfig, data: ProcessedRow[], overrideToken?: string, overrideSheetId?: string) {
  if (!config.feishu_config || !config.feishu_config.app_id) {
    throw new Error("请先在设置中完整配置飞书参数");
  }

  const token = await getTenantAccessToken(config);
  const spreadsheet_token = overrideToken || config.feishu_config.spreadsheet_token;
  const sheet_id = overrideSheetId || config.feishu_config.sheet_id;
  const useProxy = config.adjust_api.use_proxy;

  if (!spreadsheet_token || !sheet_id) throw new Error("请选择同步目的地表格及子表");

  // 1. 构建表头
  const header = ["日期/周期", "应用名称", "合作伙伴", "国家", "商店", "消耗($)", "安装", "CPI", "总收入($)", "ROI", "1日留存"];
  
  // 2. 转换数据
  const rows = data.map(r => [
    String(r.dateStr), 
    String(r.appName || '-'), 
    String(r.network || '-'), 
    String(r.country || 'Global'), 
    String(r.storeType || 'all'),
    Number(r.cost.toFixed(2)), 
    Number(r.installs), 
    Number(r.cpa.toFixed(2)),
    Number(r.totalRevenue.toFixed(2)), 
    Number((r.roi * 100).toFixed(2)), 
    Number((r.retention1 * 100).toFixed(2))
  ]);
  
  const values = [header, ...rows];

  // 3. 写入飞书表格
  let url = `https://open.feishu.cn/open-apis/sheets/v3/spreadsheets/${spreadsheet_token}/values/batch_update`;
  if (useProxy) {
    url = `https://corsproxy.io/?${encodeURIComponent(url)}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      data: [
        {
          range: `${sheet_id}!A1:K${values.length}`,
          values: values
        }
      ]
    })
  });

  const result = await response.json();
  if (!response.ok || result.code !== 0) {
    if (result.code === 1310243) {
        throw new Error("同步失败：应用没有该表格的编辑权限。请在飞书文档‘分享’里添加应用为成员。");
    }
    throw new Error(`飞书 API 错误 (${result.code}): ${result.msg}`);
  }
  
  return result;
}
