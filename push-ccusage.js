/**
 * push-ccusage.js - 本地推送脚本
 * 
 * 在本地机器上运行，执行 ccusage CLI 命令获取数据，
 * 然后将结果推送到远程服务端的 API 端点。
 * 
 * 使用方式：
 *   node push-ccusage.js [服务器地址] [推送密钥]
 * 
 * 示例：
 *   node push-ccusage.js https://kindle-dashboard.fly.dev kindle-dashboard-push-2026
 *   node push-ccusage.js http://localhost:3000 kindle-dashboard-push-2026
 * 
 * 也可以通过环境变量配置：
 *   DASHBOARD_URL=https://kindle-dashboard.fly.dev
 *   PUSH_SECRET=kindle-dashboard-push-2026
 */

const { spawn } = require('child_process');
const https = require('https');
const http = require('http');
const crypto = require('crypto');

// 配置
var DASHBOARD_URL = process.env.DASHBOARD_URL || (process.argv[2] || 'http://localhost:3000');
var PUSH_SECRET = process.env.PUSH_SECRET || (process.argv[3] || 'kindle-dashboard-push-2026');

// 生成推送签名
function generateSignature() {
  var timestamp = String(Date.now());
  var signature = crypto.createHash('sha256')
    .update(timestamp + PUSH_SECRET)
    .digest('hex');
  return { signature: signature, timestamp: timestamp };
}

// 执行 ccusage 命令并获取 JSON 数据
function runCcusage(args) {
  return new Promise(function(resolve, reject) {
    var stdoutData = '';
    var stderrData = '';
    var child = spawn('ccusage', args, { shell: true });
    
    child.stdout.on('data', function(data) {
      stdoutData += data;
    });
    
    child.stderr.on('data', function(data) {
      stderrData += data;
    });
    
    child.on('close', function(code) {
      if (code === 0) {
        try {
          var result = JSON.parse(stdoutData);
          resolve(result);
        } catch (e) {
          reject(new Error('JSON解析失败: ' + e.message + '\n原始输出: ' + stdoutData.slice(0, 500)));
        }
      } else {
        reject(new Error('ccusage命令退出码: ' + code + '\nstderr: ' + stderrData));
      }
    });
    
    child.on('error', function(err) {
      reject(new Error('启动ccusage失败: ' + err.message));
    });
  });
}

// 发送推送请求
function pushData(endpoint, data) {
  return new Promise(function(resolve, reject) {
    var sig = generateSignature();
    var payload = JSON.stringify(data);
    
    var urlObj = new URL(DASHBOARD_URL + endpoint);
    var isHttps = urlObj.protocol === 'https:';
    var client = isHttps ? https : http;
    
    var options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: urlObj.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'X-Push-Signature': sig.signature,
        'X-Push-Timestamp': sig.timestamp
      }
    };
    
    var req = client.request(options, function(res) {
      var body = '';
      res.on('data', function(chunk) { body += chunk; });
      res.on('end', function() {
        try {
          var result = JSON.parse(body);
          resolve(result);
        } catch (e) {
          resolve({ success: false, message: body });
        }
      });
    });
    
    req.on('error', function(err) {
      reject(new Error('推送请求失败: ' + err.message));
    });
    
    req.write(payload);
    req.end();
  });
}

// 主流程
async function main() {
  console.log('=== Kindle Dashboard ccusage 数据推送 ===');
  console.log('目标服务器: ' + DASHBOARD_URL);
  console.log('');
  
  var hasError = false;
  
  // 1. 推送 ccusage daily 数据
  console.log('[1/2] 获取 ccusage daily 数据...');
  try {
    var ccusageData = await runCcusage(['daily', '--json']);
    console.log('  获取成功，daily条目数: ' + (ccusageData.daily ? ccusageData.daily.length : 0));
    
    console.log('[1/2] 推送到服务端 /api/ccusage...');
    var pushResult = await pushData('/api/ccusage', ccusageData);
    if (pushResult.success) {
      console.log('  推送成功: ' + pushResult.message);
    } else {
      console.log('  推送失败: ' + pushResult.message);
      hasError = true;
    }
  } catch (e) {
    console.log('  错误: ' + e.message);
    hasError = true;
  }
  
  console.log('');
  
  // 2. 推送 codex session 数据
  console.log('[2/2] 获取 codex session 数据...');
  try {
    var sessionData = await runCcusage(['codex', 'session', '--json']);
    console.log('  获取成功，session条目数: ' + (sessionData.sessions ? sessionData.sessions.length : 0));
    
    console.log('[2/2] 推送到服务端 /api/codex-session...');
    var pushResult2 = await pushData('/api/codex-session', sessionData);
    if (pushResult2.success) {
      console.log('  推送成功: ' + pushResult2.message);
    } else {
      console.log('  推送失败: ' + pushResult2.message);
      hasError = true;
    }
  } catch (e) {
    console.log('  错误: ' + e.message);
    hasError = true;
  }
  
  console.log('');
  console.log('=== 推送完成 ===');
  
  if (hasError) {
    console.log('部分推送失败，请检查以上错误信息');
    process.exit(1);
  } else {
    console.log('所有数据推送成功');
    process.exit(0);
  }
}

main();