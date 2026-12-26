# TCGToolWS

<p align="center">
  <img src="src/assets/pc_and_ph.webp" alt="TCGToolWS Preview" width="600">
</p>

<p align="center">
  <a href="https://vuejs.org/">
    <img src="https://img.shields.io/badge/Vue.js-3.x-4FC08D?style=for-the-badge&logo=vue.js&logoColor=white" alt="Vue 3">
  </a>
  <a href="https://vitejs.dev/">
    <img src="https://img.shields.io/badge/Vite-8.x-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite">
  </a>
  <a href="https://unocss.dev/">
    <img src="https://img.shields.io/badge/UnoCSS-66.x-333333?style=for-the-badge&logo=unocss&logoColor=white" alt="UnoCSS">
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-GPL-blue?style=for-the-badge" alt="License">
  </a>
</p>

<p align="center">
  <strong>专为 Weiss Schwarz (WS) 玩家打造的现代化卡片浏览与卡组管理工具。</strong>
</p>

<p align="center">
  <a href="https://www.uclimax.top">
    <img src="https://img.shields.io/badge/Official_Site-uclimax.top-2ea44f?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Official Site">
  </a>
</p>

## 📖 目录

- [主要功能](#主要功能)
- [系统架构](#系统架构)
- [快速开始](#快速开始)
  - [环境变量配置](#环境变量配置)
  - [安装与运行](#安装与运行)
  - [客户端本地测试 (Tauri / Android)](#客户端本地测试-tauri--android)
  - [卡图修订表维护](#卡图修订表维护)
  - [本地数据库初始化](#本地数据库初始化)
- [开发规范](#开发规范)
- [Credits](#credits)
- [免责声明](#免责声明)
- [隐私政策 (Privacy Policy)](PRIVACY.md)

---

## 主要功能

- 🔍 **全局索引搜索**: 基于 FlexSearch 的毫秒级跨系列关键词检索，支持多种过滤维度。
- 🃏 **卡组管理**: 卡组版本管理、导入 DeckLog、生成分享链接等。
- 📄 **多格式导出**: 支持将卡组导出为图片或 PDF（支持打印排版）。
- 📱 **PWA 支持**: 支持安装至移动端桌面。

## 系统架构

| 类别          | 技术 / 套件                                             | 说明                                                                                   |
| :------------ | :------------------------------------------------------ | :------------------------------------------------------------------------------------- |
| **前端框架**  | [Vue 3](https://vuejs.org/)                             | Composition API + `<script setup>` 语法                                                |
| **样式与 UI** | [UnoCSS](https://unocss.dev/) + 自研 `Ui*` 组件层       | 原子化 CSS 引擎（`presetWind3` + `presetIcons`）与基于 `@floating-ui/dom` 的轻量组件库 |
| **状态管理**  | [Pinia](https://pinia.vuejs.org/)                       | 支持持久化存储（PersistedState）                                                       |
| **核心引擎**  | [FlexSearch](https://github.com/nextapps-de/flexsearch) | 全文搜索引擎                                                                           |
| **构建工具**  | [Vite 8](https://vite.dev/)                             | Rolldown 打包 + Oxc 压缩 + 按前缀静态分包                                              |
| **后端框架**  | [Hono](https://hono.dev/)                               | 轻量级边缘计算 API 框架                                                                |
| **数据库**    | [Cloudflare D1](https://developers.cloudflare.com/d1/)  | 边缘侧 Serverless SQL 数据库                                                           |
| **原始数据**  | `data/card-data/`                                       | 卡表源 JSON，由 `build:index` 生成索引与聚合包                                         |

## 快速开始

### 环境变量配置

在根目录创建 `.env` 文件（可参考 `.env.dev`）。

#### 关于图片来源的设定

您可以选择以下两种方式之一来设定图片来源：

1.  **使用URL (推荐)**

直接连结图片库，无需下载大量档案。

```properties
VITE_IMAGE_BASE_URL=https://media.githubusercontent.com/media/U-CLIMAX/ws-image-data/main/ws-image-data
VITE_BLUR_IMAGE_BASE_URL=https://media.githubusercontent.com/media/U-CLIMAX/ws-image-data/main/ws-blur-image-data
```

2.  **使用本地图片**

- 第一步：执行脚本下载图片

```bash
npm run setup-img
```

- 第二步：修改环境变数

```properties
VITE_IMAGE_BASE_URL=ws-image-data
VITE_BLUR_IMAGE_BASE_URL=ws-blur-image-data
```

### 安装与运行

确保 Node.js 版本 `^20.19.0 || >= 22.12.0`。

1. **安装依赖**

   ```bash
   npm install
   ```

2. **构建卡片数据与搜索索引** (初次启动必执行，从 `data/card-data/` 生成聚合卡表与索引)

   ```bash
   npm run build:index
   ```

3. **启动开发服务器**
   ```bash
   npm run dev
   ```

### 客户端本地测试 (Tauri / Android)

Tauri 客户端在 Debug 模式下支持将 `ucx://` 缓存网关的回源地址覆盖为本地模拟 OSS 服务（`scripts/local-oss-mock.js`，默认监听 `127.0.0.1:8788` 提供 `public/` 数据、`127.0.0.1:8789` 提供 `E:/CF_R2/ws-image-data` 卡图，支持 Brotli/Gzip 与 ETag 304）。Release 正式构建会忽略所有本地覆盖变量。

#### Windows 桌面端一键本地测试

```bash
# 直接启动模拟 OSS 服务并运行本地 Debug 客户端（首次或代码有改动时加 -- --build）
npm run tauri:test:local
npm run tauri:test:local -- --build
```

可通过环境变量自定义模拟目录或端口：`MOCK_DATA_PORT`、`MOCK_IMG_PORT`、`MOCK_DATA_DIR`、`MOCK_IMG_DIR`。

#### Android 实机本地测试（USB 调试 + `adb reverse`）

1. **启动本地模拟 OSS 服务**（保持运行）：

   ```bash
   node scripts/local-oss-mock.js
   ```

2. **配置端口转发**（手机开启 USB 调试并授权电脑后执行）：

   ```bash
   adb reverse tcp:8788 tcp:8788
   adb reverse tcp:8789 tcp:8789
   ```

3. **编译并安装 Debug APK**（PowerShell 示例，注入本地回源地址仅对 Debug 生效）：

   ```powershell
   $env:UCX_DATA_ORIGIN='http://127.0.0.1:8788'
   $env:UCX_IMG_CN_ORIGIN='http://127.0.0.1:8789'
   $env:UCX_IMG_GLOBAL_ORIGIN='http://127.0.0.1:8789'
   npx tauri android build --apk --debug --target aarch64
   adb install -r src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk
   ```

   _提示：测试纯离线模式时需拔掉 USB 数据线或执行 `adb reverse --remove-all`（仅开启飞行模式不会断开 USB 端口转发）。_

### 卡图修订表维护

当在卡图 Git 仓库中覆盖修正了已有卡图文件（而非新增卡图）时，运行以下命令更新 `data/image-revisions.json`：

```bash
# 默认读取 E:/CF_R2/ws-image-data（可通过 WS_IMAGE_DATA_DIR 或 --source 指定，--since 可手动指定起始 commit）
npm run update:image-revisions
```

- 直接基于卡图仓库的 Git 提交历史（`git diff --diff-filter=M`）追踪覆盖修改，不依赖本地 `.cache`，换电脑 clone 后即可无缝续用。
- 在 `sync_images.ps1` 提交之前或之后运行均可生效；新增卡图（`A`）自动忽略，仅将覆盖修正（`M`）写入 `data/image-revisions.json`（同时推进 `baseCommit` 游标）。
- 执行 `npm run build:index` / `npm run build:oss` 时会自动提取纯修订表生成带哈希的 `public/image-revisions.<hash>.json` 并写入 `public/data-manifest.json`，客户端联网后将自动通过 `?v=<hash>` 刷新对应修图。

### 本地数据库初始化

若需测试登录与后端功能，请按照以下步骤初始化数据库：

1. **创建数据表结构**：

   ```bash
   npm run db:init
   ```

2. **创建本地测试账号**：
   ```bash
   npm run db:seed
   ```
   _说明：按照终端提示输入测试邮箱、密码及权限等级，即可安全地生成测试账号。_

#### 定时任务测试 (Scheduler)

本专案后端包含多个排程任务。若要在本地测试 Scheduler，请参考 Cloudflare 官方文件：
[Testing Cron Triggers Locally](https://developers.cloudflare.com/workers/configuration/cron-triggers/#test-cron-triggers-locally)

您可以在本地 Worker 运行时，透过 curl 加上特定的 `cron` 参数发送请求来手动触发对应的任务：

- **测试每周的数据库清理** (`0 0 * * 7`)：
  ```bash
  curl "http://localhost:5173/cdn-cgi/handler/scheduled?cron=0+0+*+*+7"
  ```

## 开发规范

- **组件风格**: 统一使用 `<script setup>` 与 Composition API，组件文件名采用 PascalCase（`src/components/ui/` 存放 `Ui*` 基础组件，`src/components/common/` 存放通用复合组件，弹窗统一 `*Dialog`、按钮统一 `*Btn`）。
- **样式方案**: 统一使用 UnoCSS 工具类与 `src/components/ui/Ui*.vue` 基础组件。
- **函数风格**: 优先使用 **箭头函数 (Arrow Functions)**。
- **路径引用**: 使用 `@` 别名指向 `src/` 目录。
- **代码质量**: 提交前请运行 `npm run lint` 和 `npm run fmt`。

## Credits

- **UI/UX 与美术设计**: Kamomim  
  <img src="image/Kamomim_avatar.png" width="120" alt="Kamomim Avatar">
- **卡牌文字翻译**: [Card-缪](https://space.bilibili.com/3546826156280707) & U-CLIMAX项目组

## 免责声明

本项目为非官方粉丝制作工具，与 **Bushiroad (武士道)** 无任何关联。
卡片图片与相关资料版权归 **Bushiroad** 及各版权方所有。
本项目仅供学习与交流使用，严禁用于商业用途。

有关用户个人信息、本地数据与隐私保护规范，请参阅完整的 [隐私政策](PRIVACY.md)。
