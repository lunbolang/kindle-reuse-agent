# Kindle Dashboard 部署指南

---

## 方案一：部署到 Render（推荐免费方案）

### 前提条件
- GitHub 账号
- Render 账号（免费注册：https://render.com，可用 GitHub 登录）

### Render 免费层限制

| 限制项 | 详情 |
|--------|------|
| 内存/CPU | 512MB RAM, 0.1 CPU |
| 实例时长 | 750 小时/月（够跑1个服务） |
| 休眠策略 | **15分钟无流量自动休眠，冷启动约1分钟** |
| 文件系统 | **临时性，休眠/重启后数据全部丢失** |
| 带宽 | 计入工作空间月度额度 |
| 持久化磁盘 | ❌ 不支持（需付费） |
| SSH 访问 | ❌ 不支持 |

---

### 步骤一：推送代码到 GitHub

```bash
cd /path/to/kindle-dashboard

git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/你的用户名/kindle-dashboard.git
git push -u origin main
```

### 步骤二：在 Render 创建 Web Service

1. 登录 https://dashboard.render.com
2. 点击 **New > Web Service**
3. 连接你的 GitHub 仓库
4. 填写配置：

| 配置项 | 值 |
|--------|-----|
| Name | kindle-dashboard |
| Region | Singapore |
| Branch | main |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `node server.js` |
| Plan | Free |

5. 点击 **Create Web Service** 开始部署

### 步骤三：配置环境变量

在 Render Dashboard 中选择你的服务 → **Environment**：

| Key | Value | 说明 |
|-----|-------|------|
| `PUSH_SECRET` | 自定义密钥字符串 | ccusage 数据推送验证 |
| `AI_API_KEY` | 你的 API 密钥 | AI 服务密钥 |
| `AI_BASE_URL` | `https://wishub-x6.ctyun.cn/v1` | AI 接口地址 |
| `AI_MODEL` | `GLM-5` | AI 模型名 |
| `KEEP_ALIVE` | `true` | 启用防休眠自 ping |

> Render 会自动注入 `RENDER=true` 和 `RENDER_EXTERNAL_URL`，代码据此判断运行环境。

### 步骤四：配置 ccusage 定时推送

与 Fly.io 方案相同，参考下方"ccusage 数据推送"章节。

### 步骤五：验证部署

- 前台：`https://kindle-dashboard.onrender.com`
- 管理后台：`https://kindle-dashboard.onrender.com/admin`
- 健康检查：`https://kindle-dashboard.onrender.com/api/health`

---

### Render 适配策略

代码已针对 Render 的限制做了以下适配：

1. **防休眠**：服务启动后自动每10分钟 ping 自身 `/api/health`，保持活跃状态
2. **数据丢失恢复**：`initializeDefaultData()` 仅在文件不存在时写入默认值；启动后自动检测今日建议是否已生成，如未生成则补偿执行
3. **ccusage 数据**：因文件系统临时性，每次休眠恢复后 ccusage 数据为空，需通过本地定时推送脚本重新灌入
4. **健康检查**：`/api/health` 端点供 Render 检测服务状态
5. **不覆盖用户配置**：`initializeDefaultData()` 不再每次覆盖 config.json，避免重启后丢失通过管理后台修改的配置

---

## 方案二：部署到 Fly.io（需要付费）

### 前提条件
- Fly.io 账号（注册：https://fly.io，需信用卡）
- GitHub 账号

---

### 步骤一：安装 Fly.io CLI

```powershell
iwr https://fly.io/install.ps1 -useb | iex
```

---

### 步骤二：登录 Fly.io

```powershell
fly auth login
```

---

### 步骤三：创建 GitHub 仓库

```bash
cd /path/to/kindle-dashboard
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/你的用户名/kindle-dashboard.git
git push -u origin main
```

---

### 步骤四：部署到 Fly.io

```powershell
fly apps create kindle-dashboard
fly volumes create kindle_data --region sin --size 1
fly deploy
```

---

### 步骤五：配置环境变量

```powershell
fly secrets set AI_API_KEY=你的API密钥
fly secrets set AI_BASE_URL=https://wishub-x6.ctyun.cn/v1
fly secrets set AI_MODEL=GLM-5
fly secrets set PUSH_SECRET=你的推送密钥
```

---

### 步骤六：验证部署

- 前台：`https://kindle-dashboard.fly.dev`
- 管理后台：`https://kindle-dashboard.fly.dev/admin`

---

## ccusage 数据推送（通用）

由于云平台无法运行本地 ccusage CLI，采用 **API 推送模式**：

### 手动推送

```bash
# Render
node push-ccusage.js https://kindle-dashboard.onrender.com 你的推送密钥

# Fly.io
node push-ccusage.js https://kindle-dashboard.fly.dev 你的推送密钥

# 本地测试
node push-ccusage.js http://localhost:3000 你的推送密钥
```

### Windows 定时推送（任务计划程序）

```powershell
schtasks /create /tn "KindleDashboard-PushCcusage" /tr "node C:\path\to\kindle-dashboard\push-ccusage.js https://你的服务地址 你的密钥" /sc minute /mo 5
```

### Linux/Mac 定时推送（crontab）

```bash
*/5 * * * * cd /path/to/kindle-dashboard && DASHBOARD_URL=https://你的服务地址 PUSH_SECRET=你的密钥 node push-ccusage.js >> /tmp/ccusage-push.log 2>&1
```

### 数据流

```
本地机器 (ccusage CLI)  →  push-ccusage.js  →  POST /api/ccusage        →  data/ccusage.json
                                                   POST /api/codex-session  →  data/codex-session.json
```

---

## 获取免费域名

### ClouDNS
1. 注册 https://www.cloudns.net
2. 创建免费二级域名
3. 配置 DNS 指向 Render 或 Fly.io 地址

---

## 问题排查

### Render 休眠问题
- 检查 `KEEP_ALIVE=true` 环境变量是否设置
- 查看 Render 日志确认自 ping 是否在运行
- 外部 cron（如 cron-job.org）每 10 分钟访问 `/api/health` 更可靠

### Render 数据丢失
- 属于正常行为，临时文件系统在休眠/重启后清空
- ccusage 数据：通过定时推送脚本恢复
- 每日建议：启动时补偿生成机制自动恢复
- 配置数据：通过管理后台重新设置，或提前通过环境变量注入

### Fly.io 部署失败
```powershell
fly logs --tail
```

### 内存不足（Fly.io）
修改 fly.toml：
```toml
[[vm]]
  size = "shared-cpu-1x"
  memory = "512mb"
```