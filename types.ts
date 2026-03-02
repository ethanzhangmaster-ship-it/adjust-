
export interface DataBlockConfig {
  id: string;
  name: string;
  grouping: string[];
  filter: string;
  label_column: string;
  label_value_source?: string;
  label_value_fixed?: string;
}

export interface ProcessedRow {
  id: string;
  appName?: string; 
  storeType: string; 
  network: string; 
  country?: string; 
  sourceAccountId?: string; 
  campaignName?: string;    
  version: string; 
  dateStr: string; 
  cost: number; 
  totalRevenue: number; 
  adRevenue: number;    
  iapRevenue: number;   
  cohortRevenue: number; 
  installs: number; 
  cpa: number; 
  roi: number; 
  arpu: number; 
  userPayCost: number; 
  paidInstalls: number; 
  paidArppu: number; 
  payRate: number; 
  retention1: number; 
  retention2?: number;
  retention3?: number;
  retention4?: number;
  retention5?: number;
  retention6?: number;
  roiD4?: number;
  roiD5?: number;
  roiD6?: number;
  roiD1?: number;
  roiD2?: number;
  roiD3?: number;
  roiD13?: number; 
  roiD20?: number; 
  retention7?: number;
  retention14?: number;
  retention20?: number;
}

export interface ValidationResult {
  status: 'success' | 'warning' | 'error';
  messages: string[];
}

export interface FeishuDestination {
  token: string;
  sheetId: string;
  sheetName: string;
  lastUsed: string;
}

export interface AppConfig {
  adjust_api: {
    user_token: string;
    use_proxy?: boolean;
  };
  feishu_config: {
    app_id: string;
    app_secret: string;
    spreadsheet_token: string;
    sheet_id: string;
    enabled: boolean;
    last_sync_time?: string;
    selected_apps?: string[];
    selected_blocks?: string[];
    recent_destinations?: FeishuDestination[];
  };
  data_blocks: DataBlockConfig[];
  kpis: string[];
}
