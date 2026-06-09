/**
 * 数据存储模块 - 使用JSON文件存储配置和数据
 */

const fs = require('fs');
const path = require('path');

// 数据文件路径
const DATA_DIR = path.join(__dirname, 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const DAILY_DATA_FILE = path.join(DATA_DIR, 'daily.json');
const TOKEN_USAGE_FILE = path.join(DATA_DIR, 'token-usage.json');
const CCUSAGE_FILE = path.join(DATA_DIR, 'ccusage.json');
const CODEX_SESSION_FILE = path.join(DATA_DIR, 'codex-session.json');

// 确保数据目录存在
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// 默认配置
const DEFAULT_CONFIG = {
  // 基础设置
  location: '北京',
  timezone: 'Asia/Shanghai',
  
  // 八字喜忌设置
  baziInfo: '喜木火，忌金水。日主为丙火，生于卯月，木旺火相。',
  
  // AI提示词设置
  dietPrompt: `你是一位结合中医养生和中国传统风俗的健康顾问。请根据当天的黄历信息（天干地支、节气、值神等），结合中医养生理论，给出当天的饮食建议。建议要简洁实用，不超过200字。格式要求：
【今日饮食建议】
1. 推荐食材：（结合节气和五行）
2. 推荐菜式：
3. 注意事项：`,
  
  clothingPrompt: `你是一位精通八字命理和五行学说的生活顾问。请根据用户的八字喜忌和当天的天干地支，给出当天的穿衣颜色、配饰和注意事项建议。建议要简洁实用，不超过200字。格式要求：
【今日穿衣建议】
1. 推荐颜色：（结合五行喜忌）
2. 推荐配饰：
3. 注意事项：`,
  
  // Token监控设置
  codexTokenPath: '', // Codex Token数据路径
  claudeCodeTokenPath: '', // Claude Code Token数据路径
  
  // 显示设置
  refreshInterval: 60, // 自动刷新间隔（分钟）
  showWeather: true,
  showHuangli: true,
  showDiet: true,
  showClothing: true,
  showTokenUsage: true
};

/**
 * 加载配置
 */
function loadConfig() {
  ensureDataDir();
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, 'utf8');
      return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
    }
  } catch (error) {
    console.error('Load config error:', error.message);
  }
  return DEFAULT_CONFIG;
}

/**
 * 保存配置
 */
function saveConfig(config) {
  ensureDataDir();
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Save config error:', error.message);
    return false;
  }
}

/**
 * 加载每日数据
 */
function loadDailyData() {
  ensureDataDir();
  try {
    if (fs.existsSync(DAILY_DATA_FILE)) {
      const data = fs.readFileSync(DAILY_DATA_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Load daily data error:', error.message);
  }
  return {
    date: '',
    dietAdvice: '',
    clothingAdvice: '',
    lastUpdate: ''
  };
}

/**
 * 保存每日数据
 */
function saveDailyData(data) {
  ensureDataDir();
  try {
    fs.writeFileSync(DAILY_DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Save daily data error:', error.message);
    return false;
  }
}

/**
 * 加载Token用量数据
 */
function loadTokenUsage() {
  ensureDataDir();
  try {
    if (fs.existsSync(TOKEN_USAGE_FILE)) {
      const data = fs.readFileSync(TOKEN_USAGE_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Load token usage error:', error.message);
  }
  return {
    codex: { total: 0, today: 0, lastUpdate: '' },
    claudeCode: { total: 0, today: 0, lastUpdate: '' }
  };
}

/**
 * 保存Token用量数据
 */
function saveTokenUsage(data) {
  ensureDataDir();
  try {
    fs.writeFileSync(TOKEN_USAGE_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Save token usage error:', error.message);
    return false;
  }
}

/**
 * 加载 ccusage 数据
 */
function loadCcusageData() {
  ensureDataDir();
  try {
    if (fs.existsSync(CCUSAGE_FILE)) {
      const data = fs.readFileSync(CCUSAGE_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Load ccusage data error:', error.message);
  }
  return { daily: [], totals: {}, lastUpdate: null };
}

/**
 * 保存 ccusage 数据
 */
function saveCcusageData(data) {
  ensureDataDir();
  try {
    data.lastUpdate = new Date().toISOString();
    fs.writeFileSync(CCUSAGE_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Save ccusage data error:', error.message);
    return false;
  }
}

/**
 * 加载 codex session 数据
 */
function loadCodexSessionData() {
  ensureDataDir();
  try {
    if (fs.existsSync(CODEX_SESSION_FILE)) {
      const data = fs.readFileSync(CODEX_SESSION_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Load codex session data error:', error.message);
  }
  return { sessions: [], totals: {}, lastUpdate: null };
}

/**
 * 保存 codex session 数据
 */
function saveCodexSessionData(data) {
  ensureDataDir();
  try {
    data.lastUpdate = new Date().toISOString();
    fs.writeFileSync(CODEX_SESSION_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Save codex session data error:', error.message);
    return false;
  }
}

/**
 * 初始化默认数据（仅在文件不存在时创建，不覆盖已有数据）
 * 适配 Render 临时文件系统：重启后数据目录为空，此函数会恢复默认值
 */
function initializeDefaultData() {
  ensureDataDir();
  
  // 只在文件不存在时写入默认值，避免覆盖用户配置
  if (!fs.existsSync(CONFIG_FILE)) {
    saveConfig(DEFAULT_CONFIG);
    console.log('初始化默认配置');
  }
  
  if (!fs.existsSync(DAILY_DATA_FILE)) {
    saveDailyData({
      date: new Date().toISOString().split('T')[0],
      dietAdvice: '等待生成...',
      clothingAdvice: '等待生成...',
      lastUpdate: new Date().toISOString()
    });
    console.log('初始化默认每日数据');
  }
  
  if (!fs.existsSync(TOKEN_USAGE_FILE)) {
    saveTokenUsage({
      codex: { total: 0, today: 0, lastUpdate: '' },
      claudeCode: { total: 0, today: 0, lastUpdate: '' }
    });
    console.log('初始化默认 Token 用量数据');
  }
}

module.exports = {
  loadConfig,
  saveConfig,
  loadDailyData,
  saveDailyData,
  loadTokenUsage,
  saveTokenUsage,
  loadCcusageData,
  saveCcusageData,
  loadCodexSessionData,
  saveCodexSessionData,
  initializeDefaultData,
  DEFAULT_CONFIG,
  DATA_DIR
};