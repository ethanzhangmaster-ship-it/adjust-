
import { DataBlockConfig } from './types';

export const DEFAULT_BLOCKS: DataBlockConfig[] = [
  {
    id: 'block_basic',
    name: "基础数据",
    grouping: ["date"],
    filter: "",
    label_column: "说明",
    label_value_fixed: "All" 
  },
  {
    id: 'block_weekly_summary',
    name: "周汇总报表",
    grouping: ["date"],
    filter: "",
    label_column: "周",
    label_value_fixed: "Weekly"
  },
  {
    id: 'block_monthly_summary',
    name: "月汇总报表",
    grouping: ["date"],
    filter: "",
    label_column: "月",
    label_value_fixed: "Monthly"
  },
  {
    id: 'block_roi',
    name: "ROI (总)",
    grouping: ["date"],
    filter: "",
    label_column: "说明",
    label_value_fixed: "ROI"
  },
  {
    id: 'block_roi_country',
    name: "ROI (分国家)",
    grouping: ["date", "country"],
    filter: "",
    label_column: "Country",
    label_value_fixed: "ROI Country"
  },
  {
    id: 'block_roi_network',
    name: "ROI (分合作伙伴)",
    grouping: ["date", "network"],
    filter: "",
    label_column: "Partner",
    label_value_fixed: "ROI Partner"
  },
  {
    id: 'block_retention',
    name: "留存数据",
    grouping: ["date"],
    filter: "",
    label_column: "说明",
    label_value_fixed: "Retention"
  },
  {
    id: 'block_retention_country',
    name: "留存 (分国家)",
    grouping: ["date", "country"],
    filter: "",
    label_column: "Country",
    label_value_fixed: "Retention Country"
  },
  {
    id: 'block_retention_network',
    name: "留存 (分合作伙伴)",
    grouping: ["date", "network"],
    filter: "",
    label_column: "Partner",
    label_value_fixed: "Retention Partner"
  },
  {
    id: 'block_spend_daily',
    name: "每日支出 (分合作伙伴)",
    grouping: ["date", "network", "store_type"],
    filter: "",
    label_column: "Spend Daily",
    label_value_fixed: "Spend Daily"
  },
  {
    id: 'block_spend_details',
    name: "支出明细 (分活动)",
    grouping: ["date", "network", "adgroup", "campaign"],
    filter: "",
    label_column: "Spend",
    label_value_fixed: "Spend Details"
  }
];

export const PERIOD_SUMMARY_HEADERS = [
  '周期', '总消耗($)', '总收入($)', '内购收入', '广告收入', '总利润($)', 'ROI', '安装数', 'CPI'
];

export const BASIC_TABLE_HEADERS = [
  '日期', '应用名称', '消耗($)', '总收入', '新增用户', 'CPI', '首日ROI (D0)', 
  '新增ARPU', '新增首日付费成本', '新增首日付费数', '付费ARPPU', '首日收入 (Cohort D0)', '新增付费率', '1日留存'
];

export const ROI_TABLE_HEADERS = [
  '日期', '应用名称', '商店', '消耗($)', 
  'ROI D0', 'ROI D1', 'ROI D2', 'ROI D3', 'ROI D4', 'ROI D5', 'ROI D6', 
  'ROI D13', 'ROI D20'
];

export const ROI_COUNTRY_TABLE_HEADERS = [
  '日期', '应用名称', '商店', '国家', '消耗($)', 
  'ROI D0', 'ROI D1', 'ROI D2', 'ROI D3', 'ROI D4', 'ROI D5', 'ROI D6', 
  'ROI D13', 'ROI D20'
];

export const ROI_NETWORK_TABLE_HEADERS = [
  '日期', '应用名称', '商店', '合作伙伴', '消耗($)', 
  'ROI D0', 'ROI D1', 'ROI D2', 'ROI D3', 'ROI D4', 'ROI D5', 'ROI D6', 
  'ROI D13', 'ROI D20'
];

export const RETENTION_TABLE_HEADERS = [
  '日期', '应用名称', '新增用户',
  '1日留存', '2日留存', '3日留存', '4日留存', '5日留存', '6日留存', '7日留存',
  '14日留存', '20日留存'
];

export const RETENTION_COUNTRY_TABLE_HEADERS = [
  '日期', '应用名称', '国家', '新增用户',
  '1日留存', '2日留存', '3日留存', '4日留存', '5日留存', '6日留存', '7日留存',
  '14日留存', '20日留存'
];

export const RETENTION_NETWORK_TABLE_HEADERS = [
  '日期', '应用名称', '合作伙伴', '新增用户',
  '1日留存', '2日留存', '3日留存', '4日留存', '5日留存', '6日留存', '7日留存',
  '14日留存', '20日留存'
];

export const SPEND_DETAILS_TABLE_HEADERS = [
  '日期', '应用名称', '合作伙伴', '广告组 (Adgroup)', '推广活动', '消耗($)', '新增用户', 'CPI'
];

export const SPEND_DAILY_TABLE_HEADERS = [
  '日期', '应用名称', '合作伙伴', '商店', '消耗($)', '新增用户', 'CPI'
];
