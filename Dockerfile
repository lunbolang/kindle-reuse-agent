# Kindle Dashboard Dockerfile for Fly.io
# 注意：ccusage 数据通过 API 推送方式注入，不再依赖本地 CLI

FROM node:18-alpine

# 设置工作目录
WORKDIR /app

# 复制 package.json 和安装依赖
COPY package.json ./
RUN npm install --production

# 复制应用代码
COPY server.js ./
COPY ai-service.js ./
COPY data-store.js ./
COPY huangli.js ./
COPY weather.js ./

# 创建数据目录
RUN mkdir -p /app/data

# 复制初始数据文件（如果存在）
COPY data/ /app/data/

# 设置环境变量
ENV PORT=8080
ENV NODE_ENV=production
# API推送密钥（部署时通过 fly secrets set 配置）
# ENV PUSH_SECRET=your-secret-here

# 暴露端口
EXPOSE 8080

# 启动命令
CMD ["node", "server.js"]