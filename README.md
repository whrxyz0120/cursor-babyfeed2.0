# 👶 宝宝记录

网页版宝宝喂养记录（喂奶 / 尿布 / 睡觉），纯 HTML + CSS + JavaScript，数据存 **IndexedDB**，支持 **PWA 离线** 与 **添加到 iPhone 主屏幕**。

## 功能

- 首页快捷记录：奶量 60/90/100/120/150、自定义奶量、尿布类型、开始/结束睡觉
- 确认弹窗（时间可点 ✏️ 修改）
- 今天列表分 Tab，可编辑当天记录
- 最近 7 天汇总；昨天及以前仅汇总，点进查看明细（不可编辑）
- 自动清理 7 天以前数据
- **演示数据**：首页底部「导入演示数据」；首次打开且无记录时会提示导入
- **GitHub Actions**：推送后自动发布到 GitHub Pages

## 技术栈

- 无构建、无框架
- IndexedDB + Service Worker + Web App Manifest

## 文件结构

```
baby-feed/
├── index.html
├── manifest.json
├── sw.js
├── css/style.css
├── js/db.js
├── js/seed.js      # 演示数据
├── js/app.js
├── icons/
└── scripts/make-icons.js

.github/workflows/deploy-baby-feed.yml   # 自动部署（在仓库根目录）
```
