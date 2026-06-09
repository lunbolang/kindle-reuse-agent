/**
 * 天气服务模块 - 使用 wttr.in 和 Open-Meteo API
 */

const axios = require('axios');

// 天气图标映射（墨水屏友好）
const WEATHER_ICONS = {
  '晴': '☀',
  '晴天': '☀',
  'Clear': '☀',
  'Sunny': '☀',
  '多云': '☁',
  'Partly cloudy': '⛅',
  '阴': '☁',
  'Overcast': '☁',
  'Cloudy': '☁',
  '小雨': '🌧',
  'Light rain': '🌧',
  '中雨': '🌧',
  '大雨': '🌧',
  'Heavy rain': '🌧',
  '雨': '🌧',
  'Rain': '🌧',
  '雪': '❄',
  'Snow': '❄',
  '小雪': '❄',
  'Light snow': '❄',
  '雾': '🌫',
  'Fog': '🌫',
  'Mist': '🌫',
  '霾': '🌫',
  '风': '💨',
  'Wind': '💨',
  '雷': '⚡',
  'Thunder': '⚡'
};

/**
 * 使用 wttr.in 获取天气（免费、无需API Key）
 */
async function getWeatherFromWttr(location = 'Beijing') {
  try {
    // wttr.in 支持中文城市名
    const url = `https://wttr.in/${encodeURIComponent(location)}?format=j1&lang=zh`;
    const response = await axios.get(url, { timeout: 10000 });
    
    const data = response.data;
    const current = data.current_condition[0];
    const forecast = data.weather.slice(0, 3); // 近三天
    
    return {
      location: data.nearest_area[0].areaName[0].value || location,
      current: {
        temp: current.temp_C,
        feelsLike: current.FeelsLikeC,
        humidity: current.humidity,
        wind: current.windspeedKmph + ' km/h',
        windDir: current.winddir16Point,
        desc: current.lang_zh ? current.lang_zh[0].value : current.weatherDesc[0].value,
        icon: getWeatherIcon(current.weatherDesc[0].value)
      },
      forecast: forecast.map(day => ({
        date: day.date,
        maxTemp: day.maxtempC,
        minTemp: day.mintempC,
        avgTemp: day.avgtempC,
        desc: day.hourly[4].lang_zh ? day.hourly[4].lang_zh[0].value : day.hourly[4].weatherDesc[0].value,
        icon: getWeatherIcon(day.hourly[4].weatherDesc[0].value),
        humidity: day.hourly[4].humidity,
        sunrise: day.astronomy[0].sunrise,
        sunset: day.astronomy[0].sunset
      }))
    };
  } catch (error) {
    console.error('wttr.in API error:', error.message);
    return null;
  }
}

/**
 * 使用 Open-Meteo 获取天气（免费、无需API Key）
 */
async function getWeatherFromOpenMeteo(lat, lon) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,weathercode&current=temperature_2m,relative_humidity_2m,weathercode,windspeed_10m&timezone=Asia/Shanghai&forecast_days=3`;
    const response = await axios.get(url, { timeout: 10000 });
    
    const data = response.data;
    const weatherCodes = {
      0: '晴',
      1: '多云', 2: '多云', 3: '阴',
      45: '雾', 48: '雾',
      51: '小雨', 53: '小雨', 55: '中雨',
      61: '小雨', 63: '中雨', 65: '大雨',
      71: '小雪', 73: '中雪', 75: '大雪',
      80: '小雨', 81: '中雨', 82: '大雨',
      95: '雷雨', 96: '雷雨', 99: '雷雨'
    };
    
    return {
      location: `${lat}, ${lon}`,
      current: {
        temp: Math.round(data.current.temperature_2m),
        humidity: data.current.relative_humidity_2m,
        wind: Math.round(data.current.windspeed_10m) + ' km/h',
        desc: weatherCodes[data.current.weathercode] || '未知',
        icon: getWeatherIcon(weatherCodes[data.current.weathercode] || '')
      },
      forecast: data.daily.time.map((date, i) => ({
        date: date,
        maxTemp: Math.round(data.daily.temperature_2m_max[i]),
        minTemp: Math.round(data.daily.temperature_2m_min[i]),
        desc: weatherCodes[data.daily.weathercode[i]] || '未知',
        icon: getWeatherIcon(weatherCodes[data.daily.weathercode[i]] || '')
      }))
    };
  } catch (error) {
    console.error('Open-Meteo API error:', error.message);
    return null;
  }
}

/**
 * 获取天气图标
 */
function getWeatherIcon(desc) {
  for (const [key, icon] of Object.entries(WEATHER_ICONS)) {
    if (desc.includes(key)) {
      return icon;
    }
  }
  return '○';
}

/**
 * 获取天气数据（优先wttr.in，备用Open-Meteo）
 */
async function getWeather(location = '北京') {
  // 先尝试 wttr.in
  let weather = await getWeatherFromWttr(location);
  
  if (!weather) {
    // 备用：Open-Meteo（需要经纬度）
    // 北京坐标：39.90, 116.40
    const coords = {
      '北京': { lat: 39.90, lon: 116.40 },
      '上海': { lat: 31.23, lon: 121.47 },
      '广州': { lat: 23.13, lon: 113.26 },
      '深圳': { lat: 22.54, lon: 114.06 },
      '杭州': { lat: 30.27, lon: 120.15 },
      '成都': { lat: 30.57, lon: 104.07 },
      '武汉': { lat: 30.58, lon: 114.30 },
      '西安': { lat: 34.26, lon: 108.94 },
      '南京': { lat: 32.06, lon: 118.80 },
      '重庆': { lat: 29.56, lon: 106.55 }
    };
    
    const coord = coords[location] || coords['北京'];
    weather = await getWeatherFromOpenMeteo(coord.lat, coord.lon);
  }
  
  return weather;
}

module.exports = {
  getWeather,
  getWeatherFromWttr,
  getWeatherFromOpenMeteo,
  WEATHER_ICONS
};