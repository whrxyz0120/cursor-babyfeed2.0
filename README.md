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

## 本地运行

**必须先启动本地服务器**，不能直接双击 `index.html`（否则 PWA / IndexedDB 可能异常）。

在 PowerShell 中执行：

```powershell
cd "d:\吴淑娴学AI\社交App首页-线框图\baby-feed"
python -m http.server 3000
```

保持该窗口**不要关闭**，浏览器访问：

- http://127.0.0.1:3000  
- 或 http://localhost:3000  

（可选）首次生成图标：`node scripts/make-icons.js`

若 3000 端口被占用，可改用其它端口，例如 `python -m http.server 8080`，然后访问 http://127.0.0.1:8080

## GitHub Pages 自动部署（推荐）

1. 将整个仓库（含 `baby-feed` 与 `.github/workflows/deploy-baby-feed.yml`）推送到 GitHub
2. 仓库 **Settings → Pages → Build and deployment**
3. **Source** 选择 **GitHub Actions**（不要选手动 Deploy from branch）
4. 向 `main` 或 `master` 分支推送；工作流会自动把 `baby-feed` 目录发布为网站根目录
5. 部署完成后访问：`https://<用户名>.github.io/<仓库名>/`

若 Pages 显示 404，请确认已在 Settings 里启用 GitHub Actions 作为 Pages 源，并查看 Actions 页是否绿色通过。

### 手动部署（不用 Actions）

**Settings → Pages → Source** 选分支，文件夹选 `/baby-feed`。

## 添加到 iPhone 主屏幕

1. 用 **Safari** 打开已部署的 **HTTPS** 地址
2. 分享 → **添加到主屏幕**
3. 至少在线打开一次后，断网仍可使用

## 演示数据说明

- 按当前日期生成近 7 天的喂奶 / 尿布 / 睡觉记录
- 今天示例：总奶量约 560ml、4 次喂奶等，与线框图接近
- 「清空全部数据」会删除本地全部记录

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
