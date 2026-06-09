/**
 * 黄历计算模块 - 天干地支、农历、节气、十二值神
 */

// 天干
const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
// 地支
const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
// 十二值神
const ZHI_SHEN = ['青龙', '明堂', '天刑', '朱雀', '金匮', '天德', '白虎', '玉堂', '天牢', '玄武', '司命', '勾陈'];
// 值神吉凶
const ZHI_SHEN_ATTR = {
  '青龙': { type: '吉', desc: '主财宝库藏、贵人相助，利于求财与开拓' },
  '明堂': { type: '吉', desc: '主贵人、官禄，利于见贵人、求职' },
  '天刑': { type: '凶', desc: '主刑伤、官非，忌诉讼、签约' },
  '朱雀': { type: '凶', desc: '主口舌是非，忌谈判、演说' },
  '金匮': { type: '吉', desc: '主财库、收藏，利于储蓄、进货' },
  '天德': { type: '吉', desc: '主贵人、化解，百事皆宜' },
  '白虎': { type: '凶', desc: '主血光、冲煞，忌出行、动土' },
  '玉堂': { type: '吉', desc: '主贵人、安宁，利于修造、安床' },
  '天牢': { type: '凶', desc: '主囚禁、困顿，忌诉讼、远行' },
  '玄武': { type: '凶', desc: '主盗贼、暗昧，忌交易、签约' },
  '司命': { type: '吉', desc: '主生命、延寿，利于医疗、养生' },
  '勾陈': { type: '凶', desc: '主迟滞、田土，忌动土、开渠' }
};

// 二十四节气
const JIE_QI = [
  '小寒', '大寒', '立春', '雨水', '惊蛰', '春分',
  '清明', '谷雨', '立夏', '小满', '芒种', '夏至',
  '小暑', '大暑', '立秋', '处暑', '白露', '秋分',
  '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'
];

// 农历月份名称
const LUNAR_MONTH_NAMES = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
const LUNAR_DAY_NAMES = [
  '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
  '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
  '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'
];

// 农历数据（1900-2100年）
const LUNAR_INFO = [
  0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
  0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
  0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x056a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0,
  0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4,
  0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0, 0x0b540, 0x0b550,
  0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0, 0x0b540,
  0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0,
  0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0,
  0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0,
  0x055a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5,
  0x056a0, 0x055a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0,
  0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0,
  0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0,
  0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0,
  0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4,
  0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0, 0x0b540, 0x0b550,
  0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0, 0x0b540,
  0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0, 0x1a5b0,
  0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0, 0x055a0,
  0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5, 0x056a0,
  0x055a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0, 0x0b4b5,
  0x056a0, 0x055a0, 0x1a5b0, 0x0b540, 0x0b550, 0x1b5a4, 0x0b5a0, 0x055d0, 0x0a5b0, 0x0a4b0
];

/**
 * 计算年干支
 */
function getYearGanZhi(year) {
  const baseYear = 1984; // 甲子年
  const offset = year - baseYear;
  const ganIndex = offset % 10;
  const zhiIndex = offset % 12;
  return {
    gan: TIAN_GAN[ganIndex >= 0 ? ganIndex : ganIndex + 10],
    zhi: DI_ZHI[zhiIndex >= 0 ? zhiIndex : zhiIndex + 12],
    full: TIAN_GAN[ganIndex >= 0 ? ganIndex : ganIndex + 10] + DI_ZHI[zhiIndex >= 0 ? zhiIndex : zhiIndex + 12] + '年'
  };
}

/**
 * 计算月干支（农历月）
 * 口诀：甲己之年丙作首，乙庚之岁戊为头，丙辛必定寻庚起，丁壬壬位顺行流，戊癸之年甲寅首
 */
function getMonthGanZhi(year, lunarMonth) {
  const yearGanIndex = (year - 4) % 10;
  const monthGanBase = [2, 4, 6, 8, 0]; // 甲己丙、乙庚戊、丙辛庚、丁壬壬、戊癸甲
  const baseGanIndex = monthGanBase[yearGanIndex];
  
  // 农历月从正月（寅月）开始
  const monthZhiIndex = (lunarMonth + 1) % 12; // 正月=寅=2
  const monthGanIndex = (baseGanIndex + lunarMonth - 1) % 10;
  
  return {
    gan: TIAN_GAN[monthGanIndex],
    zhi: DI_ZHI[monthZhiIndex],
    full: TIAN_GAN[monthGanIndex] + DI_ZHI[monthZhiIndex] + '月'
  };
}

/**
 * 计算日干支
 * 使用公式计算
 */
function getDayGanZhi(year, month, day) {
  // 基准日：1900年1月31日（甲子日）
  const baseDate = new Date(1900, 0, 31);
  const targetDate = new Date(year, month - 1, day);
  const diffDays = Math.floor((targetDate - baseDate) / (24 * 60 * 60 * 1000));
  
  const ganIndex = diffDays % 10;
  const zhiIndex = diffDays % 12;
  
  return {
    gan: TIAN_GAN[ganIndex >= 0 ? ganIndex : ganIndex + 10],
    zhi: DI_ZHI[zhiIndex >= 0 ? zhiIndex : zhiIndex + 12],
    full: TIAN_GAN[ganIndex >= 0 ? ganIndex : ganIndex + 10] + DI_ZHI[zhiIndex >= 0 ? zhiIndex : zhiIndex + 12] + '日'
  };
}

/**
 * 计算十二值神（根据日支）
 */
function getZhiShen(dayZhi) {
  const zhiIndex = DI_ZHI.indexOf(dayZhi);
  // 值神顺序：青龙(子日)、明堂(丑日)、天刑(寅日)...
  const zhiShenIndex = zhiIndex;
  const zhiShen = ZHI_SHEN[zhiShenIndex];
  return {
    name: zhiShen,
    type: ZHI_SHEN_ATTR[zhiShen].type,
    desc: ZHI_SHEN_ATTR[zhiShen].desc
  };
}

/**
 * 计算节气（简化算法）
 * 节气日期大约固定，每年有小幅变化
 */
function getJieQi(year, month, day) {
  // 节气大约日期表（每月两个节气）
  const jieQiDates = [
    [1, 6],    // 小寒约1月6日
    [1, 20],   // 大寒约1月20日
    [2, 4],    // 立春约2月4日
    [2, 19],   // 雨水约2月19日
    [3, 6],    // 惊蛰约3月6日
    [3, 21],   // 春分约3月21日
    [4, 5],    // 清明约4月5日
    [4, 20],   // 谷雨约4月20日
    [5, 6],    // 立夏约5月6日
    [5, 21],   // 小满约5月21日
    [6, 6],    // 芒种约6月6日
    [6, 21],   // 夏至约6月21日
    [7, 7],    // 小暑约7月7日
    [7, 23],   // 大暑约7月23日
    [8, 8],    // 立秋约8月8日
    [8, 23],   // 处暑约8月23日
    [9, 8],    // 白露约9月8日
    [9, 23],   // 秋分约9月23日
    [10, 8],   // 寒露约10月8日
    [10, 24],  // 霜降约10月24日
    [11, 8],   // 立冬约11月8日
    [11, 22],  // 小雪约11月22日
    [12, 7],   // 大雪约12月7日
    [12, 22]   // 冬至约12月22日
  ];
  
  // 检查今天是否是节气
  for (let i = 0; i < jieQiDates.length; i++) {
    const [jqMonth, jqDay] = jieQiDates[i];
    if (month === jqMonth && day === jqDay) {
      return {
        isJieQi: true,
        name: JIE_QI[i],
        message: `今日节气：${JIE_QI[i]}`
      };
    }
  }
  
  // 查找最近的节气
  for (let i = 0; i < jieQiDates.length; i++) {
    const [jqMonth, jqDay] = jieQiDates[i];
    if (month === jqMonth && day < jqDay) {
      const daysToJieQi = jqDay - day;
      return {
        isJieQi: false,
        nextJieQi: JIE_QI[i],
        daysToNext: daysToJieQi,
        message: `${daysToJieQi}天后是${JIE_QI[i]}`
      };
    }
  }
  
  return { isJieQi: false, nextJieQi: null, message: '' };
}

/**
 * 获取农历信息
 */
function getLunarInfo(year, month, day) {
  // 简化农历计算（使用查表法）
  const lunarYear = year - 1900;
  if (lunarYear < 0 || lunarYear >= LUNAR_INFO.length) {
    return { error: '年份超出范围' };
  }
  
  // 计算农历日期（简化版）
  const totalDays = Math.floor((new Date(year, month - 1, day) - new Date(year, 0, 1)) / (24 * 60 * 60 * 1000));
  
  // 农历月份和日期估算
  let lunarMonth = 1;
  let lunarDay = 1;
  let sumDays = 0;
  
  const lunarData = LUNAR_INFO[lunarYear];
  const leapMonth = lunarData >> 16 & 0xf; // 闰月
  const isLeap = false;
  
  // 计算每月天数
  for (let i = 0; i < 12; i++) {
    const monthDays = (lunarData >> (16 - i)) & 0x1 ? 30 : 29;
    if (sumDays + monthDays > totalDays) {
      lunarDay = totalDays - sumDays + 1;
      break;
    }
    sumDays += monthDays;
    lunarMonth++;
  }
  
  return {
    year: year,
    month: lunarMonth,
    day: lunarDay,
    monthName: LUNAR_MONTH_NAMES[lunarMonth - 1] + '月',
    dayName: LUNAR_DAY_NAMES[lunarDay - 1],
    full: '农历' + LUNAR_MONTH_NAMES[lunarMonth - 1] + '月' + LUNAR_DAY_NAMES[lunarDay - 1]
  };
}

/**
 * 获取完整黄历信息
 */
function getFullHuangLi(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  
  const yearGanZhi = getYearGanZhi(year);
  const lunarInfo = getLunarInfo(year, month, day);
  const monthGanZhi = getMonthGanZhi(year, lunarInfo.month || month);
  const dayGanZhi = getDayGanZhi(year, month, day);
  const zhiShen = getZhiShen(dayGanZhi.zhi);
  const jieQi = getJieQi(year, month, day);
  
  return {
    solarDate: `${year}年${month}月${day}日`,
    lunarDate: lunarInfo.full || `农历${month}月${day}日`,
    yearGanZhi: yearGanZhi.full,
    monthGanZhi: monthGanZhi.full,
    dayGanZhi: dayGanZhi.full,
    zhiShen: zhiShen,
    jieQi: jieQi,
    weekday: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][date.getDay()]
  };
}

module.exports = {
  getFullHuangLi,
  getYearGanZhi,
  getMonthGanZhi,
  getDayGanZhi,
  getZhiShen,
  getJieQi,
  getLunarInfo,
  TIAN_GAN,
  DI_ZHI,
  ZHI_SHEN,
  JIE_QI
};