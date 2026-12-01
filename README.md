# 代理客户端 iOS（4.9.2）

把安卓端「代理客户端 4.9.2」的界面和功能，做成能自签安装的 iOS 应用。

- 安卓那边是**原生 Java + XML 布局**，没法像 uni-app 那样换壳，所以这里按安卓的布局/配色/接口**重写一份**；
- Swift 只做三件事：**发 HTTP、读写剪贴板、存偏好**；界面是 `App/Web/` 里的网页（HTML/CSS/JS）；
- 接口跟安卓**逐条一致**（默认 `http://210.16.166.160:7847`，`agent-token`/`agent-id`，`code=1` 成功、`code=-3` 登录失效）。

## 编译

点 **Actions → Build iOS IPA → Run workflow**，跑完在 Artifacts 里下 `agentcard-ipa`（未签名 ipa），
用全能签签名安装。

## 目录

```
App/Info.plist                 包描述（名字/版本/图标/ATS）
App/Sources/                   Swift：入口 + WebView 壳 + 消息桥
App/Web/                       界面（9 个 js + 1 个 css + index.html）
App/Icons/                     iOS 图标
.github/workflows/build-ios.yml 云编译：node 查 JS → swiftc 编 → 拼 .app → zip 成 ipa
```

## 本地看界面

```bash
cd App/Web && python -m http.server 8899
# 浏览器打开 http://127.0.0.1:8899/index.html?mock=1      （假数据、已登录）
# 想停在登录页：            http://127.0.0.1:8899/index.html?mock=1&login=1
```

## 改东西

| 想改 | 改哪儿 |
|---|---|
| 桌面名字 / 版本 / bundle id | `App/Info.plist` |
| 颜色 / 字号 / 圆角 | `App/Web/css/app.css` |
| 页面文案 / 逻辑 | `App/Web/js/*.js` |
| 接口路径 / 参数 | `App/Web/js/core.js` 的 `A.repo` |
| 图标 | `App/Icons/*.png`（同名同尺寸，不能带透明通道） |
