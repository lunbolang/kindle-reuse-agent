/**
 * AI服务模块 - 调用GLM-5 API生成建议
 */

const axios = require('axios');

// GLM-5 API配置 - 支持环境变量（用于 Fly.io 部署）
const AI_CONFIG = {
  baseUrl: process.env.AI_BASE_URL || 'https://wishub-x6.ctyun.cn/v1',
  apiKey: process.env.AI_API_KEY || '0400d72f0fd043cca6b184b072f14d1e',
  model: process.env.AI_MODEL || 'GLM-5'
};

/**
 * 调用GLM-5 API
 */
async function callGLM5(prompt, systemPrompt = '') {
  try {
    console.log('[AI Service] Calling GLM-5 API...');
    console.log('[AI Service] Prompt:', prompt.substring(0, 100) + '...');
    
    const response = await axios.post(
      `${AI_CONFIG.baseUrl}/chat/completions`,
      {
        model: AI_CONFIG.model,
        messages: [
          { role: 'system', content: systemPrompt || '你是一个智能助手' },
          { role: 'user', content: prompt }
        ],
        max_tokens: 1000,
        temperature: 0.7
      },
      {
        headers: {
          'Authorization': `Bearer ${AI_CONFIG.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    );
    
    console.log('[AI Service] Response status:', response.status);
    console.log('[AI Service] Response data:', JSON.stringify(response.data, null, 2));
    
    // 检查响应结构
    if (!response.data || !response.data.choices || response.data.choices.length === 0) {
      console.error('[AI Service] Invalid response structure');
      throw new Error('API返回无效响应结构');
    }
    
    const content = response.data.choices[0].message?.content;
    
    // 处理null或空响应
    if (content === null || content === undefined || content === 'null' || content.trim() === '') {
      console.error('[AI Service] Empty or null content received');
      throw new Error('API返回空内容，请检查模型配置或稍后重试');
    }
    
    console.log('[AI Service] Content received:', content.substring(0, 50) + '...');
    return content;
  } catch (error) {
    console.error('GLM-5 API error:', error.message);
    if (error.response) {
      console.error('Error response:', JSON.stringify(error.response.data, null, 2));
    }
    throw error;
  }
}

/**
 * 生成每日饮食建议
 */
async function generateDietAdvice(huangli, customPrompt = '') {
  const defaultSystemPrompt = `你是一位结合中医养生和中国传统风俗的健康顾问。请根据当天的黄历信息（天干地支、节气、值神等），结合中医养生理论，给出当天的饮食建议。建议要简洁实用，不超过200字。`;
  
  const defaultPrompt = `今天是${huangli.solarDate}，${huangli.lunarDate}，${huangli.yearGanZhi}${huangli.monthGanZhi}${huangli.dayGanZhi}。
今日值神：${huangli.zhiShen.name}（${huangli.zhiShen.type}，${huangli.zhiShen.desc}）。
${huangli.jieQi.isJieQi ? huangli.jieQi.message : huangli.jieQi.message || ''}

请给出今天适合的饮食建议，包括：
1. 推荐食材（结合节气和五行）
2. 推荐菜式
3. 饮食禁忌或注意事项`;

  const systemPrompt = customPrompt || defaultSystemPrompt;
  const prompt = defaultPrompt;
  
  return await callGLM5(prompt, systemPrompt);
}

/**
 * 生成每日穿衣建议（基于八字喜忌）
 */
async function generateClothingAdvice(huangli, baziInfo, customPrompt = '') {
  const defaultSystemPrompt = `你是一位精通八字命理和五行学说的生活顾问。请根据用户的八字喜忌和当天的天干地支，给出当天的穿衣颜色、配饰和注意事项建议。建议要简洁实用，不超过200字。`;
  
  const defaultPrompt = `今天是${huangli.solarDate}，${huangli.lunarDate}，${huangli.yearGanZhi}${huangli.monthGanZhi}${huangli.dayGanZhi}。
今日值神：${huangli.zhiShen.name}（${huangli.zhiShen.type}）。
${huangli.jieQi.isJieQi ? huangli.jieQi.message : ''}

用户八字喜忌信息：${baziInfo}

请给出今天的建议：
1. 推荐穿衣颜色（结合五行喜忌）
2. 推荐配饰材质或类型
3. 当天的注意事项`;

  const systemPrompt = customPrompt || defaultSystemPrompt;
  const prompt = defaultPrompt;
  
  return await callGLM5(prompt, systemPrompt);
}

/**
 * 测试API连接（带详细日志）
 */
async function testConnection() {
  const logs = [];
  const startTime = Date.now();
  
  logs.push(`[${new Date().toISOString()}] 开始测试 AI API 连接...`);
  logs.push(`[${new Date().toISOString()}] API Base URL: ${AI_CONFIG.baseUrl}`);
  logs.push(`[${new Date().toISOString()}] Model: ${AI_CONFIG.model}`);
  logs.push(`[${new Date().toISOString()}] API Key: ${AI_CONFIG.apiKey.substring(0, 8)}...`);
  
  try {
    logs.push(`[${new Date().toISOString()}] 发送请求...`);
    
    const response = await axios.post(
      `${AI_CONFIG.baseUrl}/chat/completions`,
      {
        model: AI_CONFIG.model,
        messages: [
          { role: 'system', content: '你是一个测试助手' },
          { role: 'user', content: '你好，请回复"连接成功"' }
        ],
        max_tokens: 50,
        temperature: 0.7
      },
      {
        headers: {
          'Authorization': `Bearer ${AI_CONFIG.apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    );
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    logs.push(`[${new Date().toISOString()}] 收到响应 (耗时: ${duration}ms)`);
    logs.push(`[${new Date().toISOString()}] HTTP Status: ${response.status}`);
    logs.push(`[${new Date().toISOString()}] Response ID: ${response.data.id || 'N/A'}`);
    logs.push(`[${new Date().toISOString()}] Model Used: ${response.data.model || AI_CONFIG.model}`);
    
    if (response.data.usage) {
      logs.push(`[${new Date().toISOString()}] Token Usage: prompt=${response.data.usage.prompt_tokens}, completion=${response.data.usage.completion_tokens}, total=${response.data.usage.total_tokens}`);
    }
    
    const content = response.data.choices[0].message.content;
    logs.push(`[${new Date().toISOString()}] AI Response: "${content}"`);
    logs.push(`[${new Date().toISOString()}] ✓ 连接测试成功！`);
    
    return { 
      success: true, 
      message: content,
      logs: logs.join('\n'),
      duration: duration,
      usage: response.data.usage || null
    };
  } catch (error) {
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    logs.push(`[${new Date().toISOString()}] ✗ 请求失败 (耗时: ${duration}ms)`);
    
    if (error.response) {
      logs.push(`[${new Date().toISOString()}] HTTP Status: ${error.response.status}`);
      logs.push(`[${new Date().toISOString()}] Error Data: ${JSON.stringify(error.response.data)}`);
    } else if (error.request) {
      logs.push(`[${new Date().toISOString()}] 无响应 received (可能是网络问题或超时)`);
    } else {
      logs.push(`[${new Date().toISOString()}] Error: ${error.message}`);
    }
    
    logs.push(`[${new Date().toISOString()}] ✗ 连接测试失败！`);
    
    return { 
      success: false, 
      message: error.message,
      logs: logs.join('\n'),
      duration: duration,
      errorDetail: error.response?.data || null
    };
  }
}

/**
 * 测试API连接（使用自定义配置）
 */
async function testConnectionWithConfig(baseUrl, apiKey, model) {
  const logs = [];
  const startTime = Date.now();
  
  logs.push(`[${new Date().toISOString()}] 开始测试 AI API 连接...`);
  logs.push(`[${new Date().toISOString()}] API Base URL: ${baseUrl}`);
  logs.push(`[${new Date().toISOString()}] Model: ${model}`);
  logs.push(`[${new Date().toISOString()}] API Key: ${apiKey.substring(0, 8)}...`);
  
  try {
    logs.push(`[${new Date().toISOString()}] 发送请求...`);
    
    const response = await axios.post(
      `${baseUrl}/chat/completions`,
      {
        model: model,
        messages: [
          { role: 'system', content: '你是一个测试助手' },
          { role: 'user', content: '你好，请回复"连接成功"' }
        ],
        max_tokens: 50,
        temperature: 0.7
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    );
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    logs.push(`[${new Date().toISOString()}] 收到响应 (耗时: ${duration}ms)`);
    logs.push(`[${new Date().toISOString()}] HTTP Status: ${response.status}`);
    logs.push(`[${new Date().toISOString()}] Response ID: ${response.data.id || 'N/A'}`);
    logs.push(`[${new Date().toISOString()}] Model Used: ${response.data.model || model}`);
    
    if (response.data.usage) {
      logs.push(`[${new Date().toISOString()}] Token Usage: prompt=${response.data.usage.prompt_tokens}, completion=${response.data.usage.completion_tokens}, total=${response.data.usage.total_tokens}`);
    }
    
    const content = response.data.choices[0].message.content;
    logs.push(`[${new Date().toISOString()}] AI Response: "${content}"`);
    logs.push(`[${new Date().toISOString()}] ✓ 连接测试成功！`);
    
    return { 
      success: true, 
      message: content,
      logs: logs.join('\n'),
      duration: duration,
      usage: response.data.usage || null
    };
  } catch (error) {
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    logs.push(`[${new Date().toISOString()}] ✗ 请求失败 (耗时: ${duration}ms)`);
    
    if (error.response) {
      logs.push(`[${new Date().toISOString()}] HTTP Status: ${error.response.status}`);
      logs.push(`[${new Date().toISOString()}] Error Data: ${JSON.stringify(error.response.data)}`);
    } else if (error.request) {
      logs.push(`[${new Date().toISOString()}] 无响应 received (可能是网络问题或超时)`);
    } else {
      logs.push(`[${new Date().toISOString()}] Error: ${error.message}`);
    }
    
    logs.push(`[${new Date().toISOString()}] ✗ 连接测试失败！`);
    
    return { 
      success: false, 
      message: error.message,
      logs: logs.join('\n'),
      duration: duration,
      errorDetail: error.response?.data || null
    };
  }
}

module.exports = {
  callGLM5,
  generateDietAdvice,
  generateClothingAdvice,
  testConnection,
  testConnectionWithConfig,
  AI_CONFIG
};