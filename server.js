/**
 * Kindle Dashboard Server - 主服务器
 */

const express = require('express');
const bodyParser = require('body-parser');
const schedule = require('node-schedule');
const path = require('path');

const huangli = require('./huangli');
const weather = require('./weather');
const aiService = require('./ai-service');
const dataStore = require('./data-store');
const crypto = require('crypto');

// API推送密钥（环境变量配置，用于验证推送请求来源）
var PUSH_SECRET = process.env.PUSH_SECRET || 'kindle-dashboard-push-2026';
var KEEP_ALIVE = (process.env.KEEP_ALIVE || 'true') === 'true'; // 防休眠自 ping

// 验证推送请求签名
function verifyPushSignature(req) {
  var signature = req.headers['x-push-signature'] || '';
  var timestamp = req.headers['x-push-timestamp'] || '';
  var expected = crypto.createHash('sha256')
    .update(timestamp + PUSH_SECRET)
    .digest('hex');
  return signature === expected && (Date.now() - parseInt(timestamp)) < 300000; // 5分钟有效
}

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// ==================== 前台显示页面 ====================

/**
 * Kindle显示页面（墨水屏优化）
 */
app.get('/', async (req, res) => {
  try {
    const config = dataStore.loadConfig();
    const dailyData = dataStore.loadDailyData();
    const tokenUsage = dataStore.loadTokenUsage();
    
    // 获取天气
    let weatherData = null;
    if (config.showWeather) {
      weatherData = await weather.getWeather(config.location);
    }
    
    // 获取黄历
    const huangliData = huangli.getFullHuangLi(new Date());
    
    // 渲染页面
    res.send(generateDashboardHTML({
      config,
      weather: weatherData,
      huangli: huangliData,
      daily: dailyData,
      tokenUsage
    }));
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).send('服务器错误：' + error.message);
  }
});

/**
 * Kindle显示页面（简化版，适合自动刷新）
 */
app.get('/display', async (req, res) => {
  try {
    const config = dataStore.loadConfig();
    const dailyData = dataStore.loadDailyData();
    const tokenUsage = dataStore.loadTokenUsage();
    
    let weatherData = null;
    if (config.showWeather) {
      weatherData = await weather.getWeather(config.location);
    }
    
    const huangliData = huangli.getFullHuangLi(new Date());
    
    res.send(generateSimpleDashboardHTML({
      config,
      weather: weatherData,
      huangli: huangliData,
      daily: dailyData,
      tokenUsage
    }));
  } catch (error) {
    console.error('Display error:', error);
    res.status(500).send('服务器错误');
  }
});

// ==================== 后台管理页面 ====================

/**
 * 后台管理首页
 */
app.get('/admin', (req, res) => {
  const config = dataStore.loadConfig();
  const dailyData = dataStore.loadDailyData();
  res.send(generateAdminHTML(config, dailyData));
});

/**
 * 获取配置
 */
app.get('/api/config', (req, res) => {
  const config = dataStore.loadConfig();
  res.json(config);
});

/**
 * 更新配置
 */
app.post('/api/config', (req, res) => {
  const config = dataStore.loadConfig();
  const newConfig = { ...config, ...req.body };
  
  if (dataStore.saveConfig(newConfig)) {
    res.json({ success: true, message: '配置已保存', config: newConfig });
  } else {
    res.json({ success: false, message: '保存失败' });
  }
});

/**
 * 手动生成饮食建议
 */
app.post('/api/generate/diet', async (req, res) => {
  try {
    const config = dataStore.loadConfig();
    const huangliData = huangli.getFullHuangLi(new Date());
    
    const advice = await aiService.generateDietAdvice(huangliData, config.dietPrompt);
    
    // 保存到每日数据
    const dailyData = dataStore.loadDailyData();
    dailyData.dietAdvice = advice;
    dailyData.date = new Date().toISOString().split('T')[0];
    dailyData.lastUpdate = new Date().toISOString();
    dataStore.saveDailyData(dailyData);
    
    res.json({ success: true, advice, message: '饮食建议已生成并保存' });
  } catch (error) {
    res.json({ success: false, message: '生成失败：' + error.message });
  }
});

/**
 * 手动生成穿衣建议
 */
app.post('/api/generate/clothing', async (req, res) => {
  try {
    const config = dataStore.loadConfig();
    const huangliData = huangli.getFullHuangLi(new Date());
    
    const advice = await aiService.generateClothingAdvice(huangliData, config.baziInfo, config.clothingPrompt);
    
    // 保存到每日数据
    const dailyData = dataStore.loadDailyData();
    dailyData.clothingAdvice = advice;
    dailyData.date = new Date().toISOString().split('T')[0];
    dailyData.lastUpdate = new Date().toISOString();
    dataStore.saveDailyData(dailyData);
    
    res.json({ success: true, advice, message: '穿衣建议已生成并保存' });
  } catch (error) {
    res.json({ success: false, message: '生成失败：' + error.message });
  }
});

/**
 * 同时生成所有建议
 */
app.post('/api/generate/all', async (req, res) => {
  try {
    const config = dataStore.loadConfig();
    const huangliData = huangli.getFullHuangLi(new Date());
    
    // 并行生成
    const [dietAdvice, clothingAdvice] = await Promise.all([
      aiService.generateDietAdvice(huangliData, config.dietPrompt),
      aiService.generateClothingAdvice(huangliData, config.baziInfo, config.clothingPrompt)
    ]);
    
    // 保存
    const dailyData = {
      date: new Date().toISOString().split('T')[0],
      dietAdvice,
      clothingAdvice,
      lastUpdate: new Date().toISOString()
    };
    dataStore.saveDailyData(dailyData);
    
    res.json({ 
      success: true, 
      dietAdvice, 
      clothingAdvice, 
      message: '所有建议已生成并保存' 
    });
  } catch (error) {
    res.json({ success: false, message: '生成失败：' + error.message });
  }
});

/**
 * 更新Token用量（手动输入）
 */
app.post('/api/token-usage', (req, res) => {
  const { codex, claudeCode } = req.body;
  
  const tokenUsage = dataStore.loadTokenUsage();
  if (codex) tokenUsage.codex = codex;
  if (claudeCode) tokenUsage.claudeCode = claudeCode;
  tokenUsage.lastUpdate = new Date().toISOString();
  
  dataStore.saveTokenUsage(tokenUsage);
  res.json({ success: true, tokenUsage });
});

/**
 * 获取Token用量
 */
app.get('/api/token-usage', (req, res) => {
  const tokenUsage = dataStore.loadTokenUsage();
  res.json(tokenUsage);
});

/**
 * 测试AI连接（GET方式，使用默认配置）
 */
app.get('/api/test-ai', async (req, res) => {
  const result = await aiService.testConnection();
  res.json(result);
});

/**
 * 测试AI连接（POST方式，使用自定义配置）
 */
app.post('/api/test-ai', async (req, res) => {
  const { apiBaseUrl, apiKey, modelName } = req.body;
  
  // 如果用户提供了自定义配置，使用它进行测试
  if (apiBaseUrl && apiKey && modelName) {
    const result = await aiService.testConnectionWithConfig(apiBaseUrl, apiKey, modelName);
    res.json(result);
  } else {
    // 否则使用默认配置
    const result = await aiService.testConnection();
    res.json(result);
  }
});

/**
 * 获取天气数据
 */
app.get('/api/weather', async (req, res) => {
  const config = dataStore.loadConfig();
  const weatherData = await weather.getWeather(config.location);
  res.json(weatherData);
});

/**
 * 获取黄历数据
 */
app.get('/api/huangli', (req, res) => {
  const huangliData = huangli.getFullHuangLi(new Date());
  res.json(huangliData);
});

/**
 * 获取ccusage每日明细数据（从存储读取）
 */
app.get('/api/ccusage', (req, res) => {
  var data = dataStore.loadCcusageData();
  res.json(data);
});

/**
 * 推送ccusage数据（本地脚本调用）
 */
app.post('/api/ccusage', (req, res) => {
  if (!verifyPushSignature(req)) {
    return res.status(401).json({ success: false, message: '签名验证失败' });
  }
  
  var data = req.body;
  if (!data || (!data.daily && !data.totals)) {
    return res.status(400).json({ success: false, message: '数据格式无效' });
  }
  
  if (dataStore.saveCcusageData(data)) {
    console.log('ccusage数据已通过API推送更新');
    res.json({ success: true, message: 'ccusage数据已更新' });
  } else {
    res.status(500).json({ success: false, message: '数据保存失败' });
  }
});

/**
 * 获取codex session明细数据（从存储读取）
 */
app.get('/api/codex-session', (req, res) => {
  var data = dataStore.loadCodexSessionData();
  res.json(data);
});

/**
 * 推送codex session数据（本地脚本调用）
 */
app.post('/api/codex-session', (req, res) => {
  if (!verifyPushSignature(req)) {
    return res.status(401).json({ success: false, message: '签名验证失败' });
  }
  
  var data = req.body;
  if (!data || (!data.sessions && !data.totals)) {
    return res.status(400).json({ success: false, message: '数据格式无效' });
  }
  
  if (dataStore.saveCodexSessionData(data)) {
    console.log('codex session数据已通过API推送更新');
    res.json({ success: true, message: 'codex session数据已更新' });
  } else {
    res.status(500).json({ success: false, message: '数据保存失败' });
  }
});

// ==================== 健康检查 & 防休眠 ====================

/**
 * 健康检查端点（Render 使用此端点判断服务状态）
 */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    dailyDataDate: dataStore.loadDailyData().date || 'none'
  });
});

/**
 * 防休眠自 ping（Render 免费 15分钟无流量会休眠）
 * 仅在部署到 Render 等会休眠的平台时启用
 */
if (KEEP_ALIVE && process.env.RENDER === 'true') {
  var SELF_URL = process.env.RENDER_EXTERNAL_URL || ('http://localhost:' + PORT);
  setInterval(function() {
    var httpModule = SELF_URL.startsWith('https') ? require('https') : require('http');
    try {
      httpModule.get(SELF_URL + '/api/health', function(res) {
        res.resume(); // 释放连接
      }).on('error', function(err) {
        console.error('Keep-alive ping error:', err.message);
      });
    } catch (e) {
      // 忽略
    }
  }, 10 * 60 * 1000); // 每10分钟 ping 一次
  console.log('防休眠自 ping 已启用，目标: ' + SELF_URL);
}

// ==================== 定时任务 ====================

/**
 * 每天凌晨01点自动生成建议
 */
schedule.scheduleJob('0 1 * * *', async () => {
  console.log('开始自动生成每日建议...');
  try {
    const config = dataStore.loadConfig();
    const huangliData = huangli.getFullHuangLi(new Date());
    
    const [dietAdvice, clothingAdvice] = await Promise.all([
      aiService.generateDietAdvice(huangliData, config.dietPrompt),
      aiService.generateClothingAdvice(huangliData, config.baziInfo, config.clothingPrompt)
    ]);
    
    const dailyData = {
      date: new Date().toISOString().split('T')[0],
      dietAdvice,
      clothingAdvice,
      lastUpdate: new Date().toISOString()
    };
    dataStore.saveDailyData(dailyData);
    
    console.log('每日建议已自动生成完成');
  } catch (error) {
    console.error('自动生成失败:', error.message);
  }
});

/**
 * 启动时补偿检查：如果今天的建议还没生成，立即执行
 * （适用于 Render 休眠恢复、服务重启等场景）
 */
function checkAndCompensateDailyAdvice() {
  var today = new Date().toISOString().split('T')[0];
  var dailyData = dataStore.loadDailyData();
  
  if (dailyData.date !== today || !dailyData.dietAdvice || !dailyData.clothingAdvice) {
    console.log('检测到今日建议未生成（日期: ' + (dailyData.date || '无') + '），开始补偿生成...');
    
    (async function() {
      try {
        var config = dataStore.loadConfig();
        var huangliData = huangli.getFullHuangLi(new Date());
        
        var dietAdvice = dailyData.dietAdvice;
        var clothingAdvice = dailyData.clothingAdvice;
        
        // 只重新生成缺失的部分
        var tasks = [];
        if (!dietAdvice) {
          tasks.push(aiService.generateDietAdvice(huangliData, config.dietPrompt).then(function(a) { dietAdvice = a; }));
        }
        if (!clothingAdvice) {
          tasks.push(aiService.generateClothingAdvice(huangliData, config.baziInfo, config.clothingPrompt).then(function(a) { clothingAdvice = a; }));
        }
        
        if (tasks.length > 0) {
          await Promise.all(tasks);
          
          var newData = {
            date: today,
            dietAdvice: dietAdvice,
            clothingAdvice: clothingAdvice,
            lastUpdate: new Date().toISOString()
          };
          dataStore.saveDailyData(newData);
          console.log('补偿生成完成');
        }
      } catch (error) {
        console.error('补偿生成失败:', error.message);
      }
    })();
  } else {
    console.log('今日建议已存在，无需补偿');
  }
}

// ==================== HTML生成函数 ====================

function generateDashboardHTML(data) {
  const { config, weather, huangli, daily, tokenUsage } = data;
  const now = new Date();
  
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Refresh" content="${config.refreshInterval * 60}">
  <title>Kindle Dashboard</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Noto Sans CJK SC', 'SimHei', sans-serif;
      background: #fff;
      color: #000;
      font-size: 24px;
      line-height: 1.6;
      padding: 20px;
    }
    .container { max-width: 800px; margin: 0 auto; }
    
    /* 时间区域 */
    .time-section {
      text-align: center;
      border-bottom: 2px solid #000;
      padding-bottom: 20px;
      margin-bottom: 20px;
    }
    .current-time { font-size: 48px; font-weight: bold; }
    .current-date { font-size: 28px; margin-top: 10px; }
    
    /* 天气区域 */
    .weather-section {
      display: flex;
      justify-content: space-between;
      border-bottom: 2px solid #000;
      padding-bottom: 20px;
      margin-bottom: 20px;
    }
    .weather-current { flex: 1; }
    .weather-forecast { flex: 2; display: flex; gap: 20px; }
    .forecast-day { text-align: center; padding: 10px; border-left: 1px solid #000; }
    .weather-icon { font-size: 36px; }
    .weather-temp { font-size: 24px; }
    
    /* 黄历区域 */
    .huangli-section {
      border-bottom: 2px solid #000;
      padding-bottom: 20px;
      margin-bottom: 20px;
    }
    .huangli-title { font-size: 28px; font-weight: bold; margin-bottom: 15px; }
    .huangli-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .huangli-item { padding: 8px 0; }
    .huangli-label { font-weight: bold; }
    .jieqi-alert {
      background: #000;
      color: #fff;
      padding: 10px;
      margin-top: 10px;
      font-weight: bold;
    }
    
    /* 建议区域 */
    .advice-section {
      border-bottom: 2px solid #000;
      padding-bottom: 20px;
      margin-bottom: 20px;
    }
    .advice-title { font-size: 24px; font-weight: bold; margin-bottom: 10px; }
    .advice-content { font-size: 20px; white-space: pre-wrap; }
    
    /* Token用量区域 */
    .token-section {
      border-bottom: 2px solid #000;
      padding-bottom: 20px;
      margin-bottom: 20px;
    }
    .token-title { font-size: 24px; font-weight: bold; margin-bottom: 15px; }
    .token-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 18px;
    }
    .token-table th, .token-table td {
      border: 1px solid #000;
      padding: 8px;
      text-align: center;
    }
    .token-table th {
      background: #f0f0f0;
      font-weight: bold;
    }
    .token-table td.num {
      text-align: right;
      font-family: monospace;
    }
    .token-today {
      background: #e8e8e8;
      font-weight: bold;
    }
    
    /* 墨水屏优化 */
    @media (prefers-color-scheme: light) {
      body { background: #fff; color: #000; }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- 时间 -->
    <div class="time-section">
      <div class="current-time">${now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</div>
      <div class="current-date">${huangli.solarDate} ${huangli.weekday}</div>
    </div>
    
    <!-- 天气 -->
    ${config.showWeather && weather ? `
    <div class="weather-section">
      <div class="weather-current">
        <div class="weather-icon">${weather.current.icon}</div>
        <div>${weather.current.desc}</div>
        <div class="weather-temp">${weather.current.temp}°C</div>
        <div>湿度 ${weather.current.humidity}%</div>
      </div>
      <div class="weather-forecast">
        ${weather.forecast.map(day => `
          <div class="forecast-day">
            <div>${day.date.slice(5)}</div>
            <div class="weather-icon">${day.icon}</div>
            <div>${day.desc}</div>
            <div class="weather-temp">${day.maxTemp}°/${day.minTemp}°</div>
          </div>
        `).join('')}
      </div>
    </div>
    ` : ''}
    
    <!-- 黄历 -->
    ${config.showHuangli ? `
    <div class="huangli-section">
      <div class="huangli-title">${huangli.lunarDate}</div>
      <div class="huangli-grid">
        <div class="huangli-item"><span class="huangli-label">年柱：</span>${huangli.yearGanZhi}</div>
        <div class="huangli-item"><span class="huangli-label">月柱：</span>${huangli.monthGanZhi}</div>
        <div class="huangli-item"><span class="huangli-label">日柱：</span>${huangli.dayGanZhi}</div>
        <div class="huangli-item"><span class="huangli-label">值神：</span>${huangli.zhiShen.name}（${huangli.zhiShen.type}）</div>
      </div>
      ${huangli.jieQi.isJieQi ? `<div class="jieqi-alert">⚠️ ${huangli.jieQi.message}</div>` : ''}
      ${huangli.jieQi.nextJieQi ? `<div style="margin-top:10px;color:#666;">${huangli.jieQi.message}</div>` : ''}
    </div>
    ` : ''}
    
    <!-- 饮食建议 -->
    ${config.showDiet ? `
    <div class="advice-section">
      <div class="advice-title">今日饮食建议</div>
      <div class="advice-content">${daily.dietAdvice || '等待生成...'}</div>
    </div>
    ` : ''}
    
    <!-- 穿衣建议 -->
    ${config.showClothing ? `
    <div class="advice-section">
      <div class="advice-title">今日穿衣建议</div>
      <div class="advice-content">${daily.clothingAdvice || '等待生成...'}</div>
    </div>
    ` : ''}
    
    <!-- Token用量（Codex每日明细） -->
    ${config.showTokenUsage ? `
    <div class="token-section">
      <div class="token-title">Codex Token用量统计（近一周）</div>
      <div id="tokenTableContainer">加载中...</div>
    </div>
    <script>
      (function() {
        var container = document.getElementById('tokenTableContainer');
        var today = new Date().toISOString().split('T')[0];
        
        fetch('/api/codex-session').then(function(res) {
          return res.json();
        }).then(function(data) {
          if (!data.sessions || data.sessions.length === 0) {
            container.textContent = '暂无数据';
            return;
          }
          
          // 按日期分组统计
          var dailyStats = {};
          for (var i = 0; i < data.sessions.length; i++) {
            var session = data.sessions[i];
            var date = session.directory || session.sessionId.split('/')[0] + '/' + session.sessionId.split('/')[1] + '/' + session.sessionId.split('/')[2];
            if (date.indexOf('/') > -1) {
              date = date.replace('2026/', '').replace('/', '-');
            }
            
            if (!dailyStats[date]) {
              dailyStats[date] = {
                sessions: 0,
                tokens: 0,
                costUSD: 0,
                firstActivity: null,
                lastActivity: null
              };
            }
            
            dailyStats[date].sessions++;
            dailyStats[date].tokens += session.totalTokens || 0;
            dailyStats[date].costUSD += session.costUSD || 0;
            
            // 记录活跃时间范围
            if (session.lastActivity) {
              var activityTime = new Date(session.lastActivity);
              if (!dailyStats[date].firstActivity || activityTime < new Date(dailyStats[date].firstActivity)) {
                dailyStats[date].firstActivity = session.lastActivity;
              }
              if (!dailyStats[date].lastActivity || activityTime > new Date(dailyStats[date].lastActivity)) {
                dailyStats[date].lastActivity = session.lastActivity;
              }
            }
          }
          
          // 计算活跃时长
          function calcDuration(first, last) {
            if (!first || !last) return '-';
            var f = new Date(first);
            var l = new Date(last);
            var diffMs = l - f;
            var hours = Math.floor(diffMs / 3600000);
            var mins = Math.floor((diffMs % 3600000) / 60000);
            if (hours > 0) {
              return hours + 'h ' + mins + 'm';
            }
            return mins + 'm';
          }
          
          // USD转人民币（汇率约7.2）
          function usdToRmb(usd) {
            return (usd * 7.2).toFixed(2);
          }
          
          // 排序并取最近7天
          var dates = Object.keys(dailyStats).sort().slice(-7);
          
          var html = '<table class="token-table">';
          html += '<tr><th>日期</th><th>会话</th><th>指令</th><th>活跃时长</th><th>Token</th><th>费用(¥)</th></tr>';
          
          for (var j = 0; j < dates.length; j++) {
            var d = dates[j];
            var stats = dailyStats[d];
            var isToday = d === today.slice(5) || d === today.slice(5).replace('-', '/');
            var tokenK = Math.round(stats.tokens / 1000);
            var duration = calcDuration(stats.firstActivity, stats.lastActivity);
            var costRmb = usdToRmb(stats.costUSD);
            
            html += '<tr' + (isToday ? ' class="token-today"' : '') + '>';
            html += '<td>' + d + '</td>';
            html += '<td class="num">' + stats.sessions + '</td>';
            html += '<td class="num">' + stats.sessions + '</td>';
            html += '<td>' + duration + '</td>';
            html += '<td class="num">' + tokenK + 'K</td>';
            html += '<td class="num">¥' + costRmb + '</td>';
            html += '</tr>';
          }
          
          // 添加汇总行
          if (data.totals) {
            var totalSessions = data.sessions.length;
            var totalTokenK = Math.round(data.totals.totalTokens / 1000);
            var totalCostRmb = usdToRmb(data.totals.costUSD);
            
            html += '<tr style="font-weight:bold;border-top:2px solid #000;">';
            html += '<td>合计</td>';
            html += '<td class="num">' + totalSessions + '</td>';
            html += '<td class="num">' + totalSessions + '</td>';
            html += '<td>-</td>';
            html += '<td class="num">' + totalTokenK + 'K</td>';
            html += '<td class="num">¥' + totalCostRmb + '</td>';
            html += '</tr>';
          }
          
          html += '</table>';
          container.innerHTML = html;
        }).catch(function(err) {
          container.textContent = '获取数据失败: ' + err.message;
        });
      })();
    </script>
    ` : ''}
    
    <!-- 底部信息 -->
    <div style="text-align:center;color:#666;font-size:16px;margin-top:20px;">
      更新时间：${daily.lastUpdate ? new Date(daily.lastUpdate).toLocaleString('zh-CN') : '未更新'}
    </div>
  </div>
</body>
</html>`;
}

function generateSimpleDashboardHTML(data) {
  // 简化版，适合Kindle自动刷新
  return generateDashboardHTML(data);
}

function generateAdminHTML(config, dailyData) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Kindle Dashboard 管理后台</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Noto Sans CJK SC', 'SimHei', sans-serif;
      background: #f5f5f5;
      color: #333;
      font-size: 16px;
      padding: 20px;
    }
    .container { max-width: 900px; margin: 0 auto; }
    
    .header {
      background: #333;
      color: #fff;
      padding: 20px;
      margin-bottom: 20px;
      border-radius: 8px;
    }
    .header h1 { font-size: 24px; }
    .header-links { margin-top: 10px; }
    .header-links a { color: #fff; margin-right: 20px; }
    
    .section {
      background: #fff;
      padding: 20px;
      margin-bottom: 20px;
      border-radius: 8px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .section-title {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 15px;
      padding-bottom: 10px;
      border-bottom: 1px solid #eee;
    }
    
    .form-group { margin-bottom: 15px; }
    .form-label { display: block; margin-bottom: 5px; font-weight: bold; }
    .form-input {
      width: 100%;
      padding: 10px;
      border: 1px solid #ddd;
      border-radius: 4px;
      font-size: 14px;
    }
    .form-input:focus { border-color: #333; outline: none; }
    
    textarea.form-input { min-height: 150px; font-family: monospace; }
    
    .btn {
      padding: 10px 20px;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      margin-right: 10px;
    }
    .btn-primary { background: #333; color: #fff; }
    .btn-success { background: #28a745; color: #fff; }
    .btn-info { background: #17a2b8; color: #fff; }
    .btn:hover { opacity: 0.9; }
    
    .status-box {
      background: #e9ecef;
      padding: 15px;
      border-radius: 4px;
      margin-top: 15px;
    }
    .status-box.success { background: #d4edda; color: #155724; }
    .status-box.error { background: #f8d7da; color: #721c24; }
    
    .preview-box {
      background: #fff;
      border: 1px solid #ddd;
      padding: 15px;
      margin-top: 15px;
      white-space: pre-wrap;
      font-size: 14px;
      max-height: 300px;
      overflow-y: auto;
    }
    
    .checkbox-group { display: flex; gap: 20px; }
    .checkbox-item { display: flex; align-items: center; gap: 5px; }
    
    .tabs {
      display: flex;
      border-bottom: 1px solid #ddd;
      margin-bottom: 15px;
    }
    .tab {
      padding: 10px 20px;
      cursor: pointer;
      border-bottom: 2px solid transparent;
    }
    .tab.active { border-bottom-color: #333; font-weight: bold; }
    .tab:hover { background: #f5f5f5; }
    
    /* 日志显示框 */
    .log-box {
      background: #1e1e1e;
      color: #d4d4d4;
      border-radius: 8px;
      margin-top: 15px;
      font-family: 'Consolas', 'Monaco', monospace;
    }
    .log-header {
      background: #2d2d2d;
      padding: 10px 15px;
      border-radius: 8px 8px 0 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 14px;
      color: #fff;
    }
    .log-header .success { color: #4ec9b0; }
    .log-header .error { color: #f14c4c; }
    #aiLogContent {
      padding: 15px;
      font-size: 13px;
      line-height: 1.5;
      white-space: pre-wrap;
      word-break: break-all;
      max-height: 400px;
      overflow-y: auto;
      margin: 0;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Kindle Dashboard 管理后台</h1>
      <div class="header-links">
        <a href="/">前台显示</a>
        <a href="/display">简化显示</a>
        <a href="/admin">管理后台</a>
      </div>
    </div>
    
    <!-- 基础设置 -->
    <div class="section">
      <div class="section-title">基础设置</div>
      <div class="form-group">
        <label class="form-label">城市位置</label>
        <input type="text" class="form-input" id="location" value="${config.location}" placeholder="如：北京、上海、广州">
      </div>
      <div class="form-group">
        <label class="form-label">刷新间隔（分钟）</label>
        <input type="number" class="form-input" id="refreshInterval" value="${config.refreshInterval}" min="1" max="120">
      </div>
      <div class="form-group">
        <label class="form-label">显示模块</label>
        <div class="checkbox-group">
          <div class="checkbox-item">
            <input type="checkbox" id="showWeather" ${config.showWeather ? 'checked' : ''}>
            <label>天气</label>
          </div>
          <div class="checkbox-item">
            <input type="checkbox" id="showHuangli" ${config.showHuangli ? 'checked' : ''}>
            <label>黄历</label>
          </div>
          <div class="checkbox-item">
            <input type="checkbox" id="showDiet" ${config.showDiet ? 'checked' : ''}>
            <label>饮食建议</label>
          </div>
          <div class="checkbox-item">
            <input type="checkbox" id="showClothing" ${config.showClothing ? 'checked' : ''}>
            <label>穿衣建议</label>
          </div>
          <div class="checkbox-item">
            <input type="checkbox" id="showTokenUsage" ${config.showTokenUsage ? 'checked' : ''}>
            <label>Token用量</label>
          </div>
        </div>
      </div>
      <button class="btn btn-primary" onclick="saveConfig()">保存设置</button>
      <div id="configStatus" class="status-box" style="display:none;"></div>
    </div>
    
    <!-- 八字喜忌设置 -->
    <div class="section">
      <div class="section-title">八字喜忌设置</div>
      <div class="form-group">
        <label class="form-label">八字喜忌信息</label>
        <textarea class="form-input" id="baziInfo" placeholder="输入您的八字喜忌信息，如：喜木火，忌金水。日主为丙火，生于卯月...">${config.baziInfo}</textarea>
      </div>
      <button class="btn btn-primary" onclick="saveConfig()">保存八字信息</button>
    </div>
    
    <!-- AI服务配置 -->
    <div class="section">
      <div class="section-title">🤖 AI 服务配置</div>
      <div class="form-group">
        <label class="form-label">API Base URL</label>
        <input type="text" class="form-input" id="apiBaseUrl" value="${config.apiBaseUrl || 'https://wishub-x6.ctyun.cn/v1'}" placeholder="https://api.openai.com/v1">
        <small style="color:#666;">支持 OpenAI 兼容接口，如 DeepSeek、Kimi、GLM 等</small>
      </div>
      <div class="form-group">
        <label class="form-label">API Key</label>
        <input type="text" class="form-input" id="apiKey" value="${config.apiKey || '0400d72f0fd043cca6b184b072f14d1e'}" placeholder="sk-...">
      </div>
      <div class="form-group">
        <label class="form-label">模型名称</label>
        <input type="text" class="form-input" id="modelName" value="${config.modelName || 'GLM-5'}" placeholder="gpt-4o-mini">
      </div>
      <div style="margin-top:15px;">
        <button class="btn btn-info" onclick="testAIWithLog()">测试连通性</button>
        <button class="btn btn-primary" onclick="saveAIConfig()">保存配置</button>
      </div>
      <div id="aiTestLog" class="log-box" style="display:block;">
        <div class="log-header">
          <span>API 测试日志</span>
          <span id="aiTestStatus">等待测试...</span>
        </div>
        <pre id="aiLogContent">点击"测试连通性"按钮查看API响应详情</pre>
      </div>
    </div>
    
    <!-- AI提示词设置 -->
    <div class="section">
      <div class="section-title">AI提示词设置</div>
      <div class="tabs">
        <div class="tab active" onclick="switchTab('diet')">饮食建议提示词</div>
        <div class="tab" onclick="switchTab('clothing')">穿衣建议提示词</div>
      </div>
      <div id="dietTab">
        <div class="form-group">
          <label class="form-label">饮食建议生成提示词</label>
          <textarea class="form-input" id="dietPrompt">${config.dietPrompt}</textarea>
        </div>
      </div>
      <div id="clothingTab" style="display:none;">
        <div class="form-group">
          <label class="form-label">穿衣建议生成提示词</label>
          <textarea class="form-input" id="clothingPrompt">${config.clothingPrompt}</textarea>
        </div>
      </div>
      <button class="btn btn-primary" onclick="saveConfig()">保存提示词</button>
    </div>
    
    <!-- 手动生成 -->
    <div class="section">
      <div class="section-title">⚡ 手动生成建议</div>
      <p style="margin-bottom:15px;">点击下方按钮手动生成当天的建议内容，生成后会立即刷新前台显示。</p>
      <button class="btn btn-success" onclick="generateDiet()">生成饮食建议</button>
      <button class="btn btn-success" onclick="generateClothing()">生成穿衣建议</button>
      <button class="btn btn-info" onclick="generateAll()">一键生成全部</button>
      <div id="generateStatus" class="status-box" style="display:none;"></div>
      <div id="dietPreview" class="preview-box" style="display:none;">
        <strong>饮食建议：</strong><br>${dailyData.dietAdvice || '未生成'}
      </div>
      <div id="clothingPreview" class="preview-box" style="display:none;">
        <strong>穿衣建议：</strong><br>${dailyData.clothingAdvice || '未生成'}
      </div>
    </div>
    
    <!-- Codex Token用量统计 -->
    <div class="section">
      <div class="section-title">Codex Token用量统计</div>
      <p style="margin-bottom:15px;">展示近一周的Codex每日明细数据，数据来自ccusage工具。</p>
      <button class="btn btn-info" onclick="refreshCodexStats()">刷新数据</button>
      <div id="codexStatsContainer" style="margin-top:15px;">加载中...</div>
      <div id="codexStatsStatus" class="status-box" style="display:none;"></div>
    </div>
    
    <!-- API测试 -->
    <div class="section">
      <div class="section-title">API测试</div>
      <button class="btn btn-info" onclick="testAI()">测试AI连接</button>
      <button class="btn btn-info" onclick="testWeather()">测试天气API</button>
      <button class="btn btn-info" onclick="testHuangli()">测试黄历计算</button>
      <div id="testResult" class="status-box" style="display:none;"></div>
    </div>
  </div>
  
  <script>
    // 切换标签页
    function switchTab(tab) {
      document.getElementById('dietTab').style.display = tab === 'diet' ? 'block' : 'none';
      document.getElementById('clothingTab').style.display = tab === 'clothing' ? 'block' : 'none';
      var tabs = document.querySelectorAll('.tab');
      for (var i = 0; i < tabs.length; i++) {
        tabs[i].classList.remove('active');
      }
      event.target.classList.add('active');
    }
    
    // 保存AI配置
    async function saveAIConfig() {
      var config = {
        apiBaseUrl: document.getElementById('apiBaseUrl').value,
        apiKey: document.getElementById('apiKey').value,
        modelName: document.getElementById('modelName').value
      };
      
      try {
        var res = await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config)
        });
        var data = await res.json();
        showStatus('configStatus', data.message, data.success);
      } catch (e) {
        showStatus('configStatus', '保存失败：' + e.message, false);
      }
    }
    
    // 保存配置
    async function saveConfig() {
      var config = {
        location: document.getElementById('location').value,
        refreshInterval: parseInt(document.getElementById('refreshInterval').value),
        showWeather: document.getElementById('showWeather').checked,
        showHuangli: document.getElementById('showHuangli').checked,
        showDiet: document.getElementById('showDiet').checked,
        showClothing: document.getElementById('showClothing').checked,
        showTokenUsage: document.getElementById('showTokenUsage').checked,
        baziInfo: document.getElementById('baziInfo').value,
        dietPrompt: document.getElementById('dietPrompt').value,
        clothingPrompt: document.getElementById('clothingPrompt').value
      };
      
      try {
        var res = await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config)
        });
        var data = await res.json();
        showStatus('configStatus', data.message, data.success);
      } catch (e) {
        showStatus('configStatus', '保存失败：' + e.message, false);
      }
    }
    
    // 生成饮食建议
    async function generateDiet() {
      showStatus('generateStatus', '正在生成...', true);
      try {
        var res = await fetch('/api/generate/diet', { method: 'POST' });
        var data = await res.json();
        showStatus('generateStatus', data.message, data.success);
        if (data.success) {
          document.getElementById('dietPreview').style.display = 'block';
          document.getElementById('dietPreview').innerHTML = '<strong>饮食建议：</strong><br>' + data.advice;
        }
      } catch (e) {
        showStatus('generateStatus', '生成失败：' + e.message, false);
      }
    }
    
    // 生成穿衣建议
    async function generateClothing() {
      showStatus('generateStatus', '正在生成...', true);
      try {
        var res = await fetch('/api/generate/clothing', { method: 'POST' });
        var data = await res.json();
        showStatus('generateStatus', data.message, data.success);
        if (data.success) {
          document.getElementById('clothingPreview').style.display = 'block';
          document.getElementById('clothingPreview').innerHTML = '<strong>穿衣建议：</strong><br>' + data.advice;
        }
      } catch (e) {
        showStatus('generateStatus', '生成失败：' + e.message, false);
      }
    }
    
    // 一键生成全部
    async function generateAll() {
      showStatus('generateStatus', '正在生成全部建议...', true);
      try {
        var res = await fetch('/api/generate/all', { method: 'POST' });
        var data = await res.json();
        showStatus('generateStatus', data.message, data.success);
        if (data.success) {
          document.getElementById('dietPreview').style.display = 'block';
          document.getElementById('dietPreview').innerHTML = '<strong>饮食建议：</strong><br>' + data.dietAdvice;
          document.getElementById('clothingPreview').style.display = 'block';
          document.getElementById('clothingPreview').innerHTML = '<strong>穿衣建议：</strong><br>' + data.clothingAdvice;
        }
      } catch (e) {
        showStatus('generateStatus', '生成失败：' + e.message, false);
      }
    }
    
    // 刷新Codex统计数据
    async function refreshCodexStats() {
      var container = document.getElementById('codexStatsContainer');
      var statusBox = document.getElementById('codexStatsStatus');
      
      container.innerHTML = '正在加载...';
      showStatus('codexStatsStatus', '正在获取数据...', true);
      
      try {
        var res = await fetch('/api/codex-session');
        var data = await res.json();
        
        if (!data.sessions || data.sessions.length === 0) {
          container.innerHTML = '暂无数据';
          showStatus('codexStatsStatus', '暂无Codex使用数据', false);
          return;
        }
        
        // 按日期分组统计
        var dailyStats = {};
        for (var i = 0; i < data.sessions.length; i++) {
          var session = data.sessions[i];
          var date = session.directory || '';
          if (date.indexOf('/') > -1) {
            date = date.replace('2026/', '').replace('/', '-');
          }
          
          if (!dailyStats[date]) {
            dailyStats[date] = {
              sessions: 0,
              tokens: 0,
              costUSD: 0,
              firstActivity: null,
              lastActivity: null
            };
          }
          
          dailyStats[date].sessions++;
          dailyStats[date].tokens += session.totalTokens || 0;
          dailyStats[date].costUSD += session.costUSD || 0;
          
          if (session.lastActivity) {
            var activityTime = new Date(session.lastActivity);
            if (!dailyStats[date].firstActivity || activityTime < new Date(dailyStats[date].firstActivity)) {
              dailyStats[date].firstActivity = session.lastActivity;
            }
            if (!dailyStats[date].lastActivity || activityTime > new Date(dailyStats[date].lastActivity)) {
              dailyStats[date].lastActivity = session.lastActivity;
            }
          }
        }
        
        // 计算活跃时长
        function calcDuration(first, last) {
          if (!first || !last) return '-';
          var f = new Date(first);
          var l = new Date(last);
          var diffMs = l - f;
          var hours = Math.floor(diffMs / 3600000);
          var mins = Math.floor((diffMs % 3600000) / 60000);
          if (hours > 0) {
            return hours + 'h ' + mins + 'm';
          }
          return mins + 'm';
        }
        
        // USD转人民币
        function usdToRmb(usd) {
          return (usd * 7.2).toFixed(2);
        }
        
        var dates = Object.keys(dailyStats).sort().slice(-7);
        
        var html = '<table style="width:100%;border-collapse:collapse;font-size:14px;">';
        html += '<tr style="background:#f0f0f0;">';
        html += '<th style="border:1px solid #ddd;padding:8px;">日期</th>';
        html += '<th style="border:1px solid #ddd;padding:8px;">会话</th>';
        html += '<th style="border:1px solid #ddd;padding:8px;">指令</th>';
        html += '<th style="border:1px solid #ddd;padding:8px;">活跃时长</th>';
        html += '<th style="border:1px solid #ddd;padding:8px;">Token</th>';
        html += '<th style="border:1px solid #ddd;padding:8px;">费用(¥)</th>';
        html += '</tr>';
        
        for (var j = 0; j < dates.length; j++) {
          var d = dates[j];
          var stats = dailyStats[d];
          var tokenK = Math.round(stats.tokens / 1000);
          var duration = calcDuration(stats.firstActivity, stats.lastActivity);
          var costRmb = usdToRmb(stats.costUSD);
          
          html += '<tr>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:center;">' + d + '</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:center;">' + stats.sessions + '</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:center;">' + stats.sessions + '</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:center;">' + duration + '</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:right;">' + tokenK + 'K</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:right;">¥' + costRmb + '</td>';
          html += '</tr>';
        }
        
        // 汇总行
        if (data.totals) {
          var totalSessions = data.sessions.length;
          var totalTokenK = Math.round(data.totals.totalTokens / 1000);
          var totalCostRmb = usdToRmb(data.totals.costUSD);
          
          html += '<tr style="font-weight:bold;background:#e8e8e8;">';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:center;">合计</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:center;">' + totalSessions + '</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:center;">' + totalSessions + '</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:center;">-</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:right;">' + totalTokenK + 'K</td>';
          html += '<td style="border:1px solid #ddd;padding:8px;text-align:right;">¥' + totalCostRmb + '</td>';
          html += '</tr>';
        }
        
        html += '</table>';
        container.innerHTML = html;
        showStatus('codexStatsStatus', '数据已更新', true);
      } catch (e) {
        container.innerHTML = '获取数据失败';
        showStatus('codexStatsStatus', '获取失败：' + e.message, false);
      }
    }
    
    // 页面加载时自动刷新Codex统计
    refreshCodexStats();
    
    // 测试AI连接（带详细日志显示）
    async function testAIWithLog() {
      var logContent = document.getElementById('aiLogContent');
      var statusSpan = document.getElementById('aiTestStatus');
      
      logContent.textContent = '正在测试连接...';
      statusSpan.textContent = '测试中...';
      statusSpan.className = '';
      
      try {
        var startTime = Date.now();
        
        // 发送测试请求
        var res = await fetch('/api/test-ai');
        var data = await res.json();
        
        var endTime = Date.now();
        var duration = endTime - startTime;
        
        // 显示详细日志
        if (data.logs) {
          logContent.textContent = data.logs;
        } else {
          logContent.textContent = '响应时间: ' + duration + 'ms\\n';
          logContent.textContent += '状态: ' + (data.success ? '成功' : '失败') + '\\n';
          logContent.textContent += '消息: ' + data.message;
        }
        
        if (data.success) {
          statusSpan.textContent = '成功 (' + duration + 'ms)';
          statusSpan.className = 'success';
          if (data.usage) {
            logContent.textContent += '\\n\\nToken使用:\\n';
            logContent.textContent += '  Prompt: ' + data.usage.prompt_tokens + '\\n';
            logContent.textContent += '  Completion: ' + data.usage.completion_tokens + '\\n';
            logContent.textContent += '  Total: ' + data.usage.total_tokens;
          }
        } else {
          statusSpan.textContent = '失败 (' + duration + 'ms)';
          statusSpan.className = 'error';
          if (data.errorDetail) {
            logContent.textContent += '\\n\\n错误详情:\\n' + JSON.stringify(data.errorDetail, null, 2);
          }
        }
      } catch (e) {
        logContent.textContent = '测试请求失败: ' + e.message;
        statusSpan.textContent = '错误';
        statusSpan.className = 'error';
      }
    }
    
    // 测试AI连接（原有函数）
    async function testAI() {
      showStatus('testResult', '正在测试AI连接...', true);
      try {
        var res = await fetch('/api/test-ai');
        var data = await res.json();
        showStatus('testResult', data.success ? 'AI连接成功：' + data.message : 'AI连接失败：' + data.message, data.success);
      } catch (e) {
        showStatus('testResult', '测试失败：' + e.message, false);
      }
    }
    
    // 测试天气API
    async function testWeather() {
      showStatus('testResult', '正在测试天气API...', true);
      try {
        var res = await fetch('/api/weather');
        var data = await res.json();
        showStatus('testResult', data ? '天气API正常：' + data.location + ' ' + data.current.temp + '°C' : '天气API返回空数据', !!data);
      } catch (e) {
        showStatus('testResult', '天气API失败：' + e.message, false);
      }
    }
    
    // 测试黄历计算
    async function testHuangli() {
      showStatus('testResult', '正在测试黄历计算...', true);
      try {
        var res = await fetch('/api/huangli');
        var data = await res.json();
        showStatus('testResult', '黄历计算正常：' + data.lunarDate + ' ' + data.dayGanZhi, true);
      } catch (e) {
        showStatus('testResult', '黄历测试失败：' + e.message, false);
      }
    }
    
    // 显示状态
    function showStatus(id, message, success) {
      var el = document.getElementById(id);
      el.style.display = 'block';
      el.className = 'status-box ' + (success ? 'success' : 'error');
      el.textContent = message;
    }
  </script>
</body>
</html>`;
}

// ==================== 启动服务器 ====================

// 初始化数据（仅在文件不存在时创建默认值）
dataStore.initializeDefaultData();

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════════╗
║         Kindle Dashboard Server 已启动                    ║
╠══════════════════════════════════════════════════════════╣
║  前台显示: http://localhost:${PORT}                          ║
║  简化显示: http://localhost:${PORT}/display                  ║
║  管理后台: http://localhost:${PORT}/admin                    ║
╠══════════════════════════════════════════════════════════╣
║  定时任务: 每天凌晨01:00自动生成建议                        ║
║  健康检查: http://localhost:${PORT}/api/health               ║
║  部署平台: ${process.env.RENDER ? 'Render' : '本地/Fly.io'}               ║
╚══════════════════════════════════════════════════════════╝
  `);
  
  // 启动后补偿检查：确保今日建议已生成
  // 延迟 5 秒执行，避免与启动流程冲突
  setTimeout(checkAndCompensateDailyAdvice, 5000);
});