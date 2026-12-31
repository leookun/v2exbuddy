# Workbuddy for V2EX

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/ppgbgdmacfenjceeedcoolebkbifpgmh?label=Chrome%20Web%20Store&logo=googlechrome&logoColor=white&color=00c29a)](https://chromewebstore.google.com/detail/workbuddy-for-v2ex/ppgbgdmacfenjceeedcoolebkbifpgmh)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> **免责声明 / 仅供娱乐**：本项目仅为前端创意实验与个人阅读界面重构玩具，**仅供学习与娱乐**，与 V2EX 官方无任何关联。请合理安排工作与休息，请勿用于任何违反所在地法规或公司规定的用途。

把 [V2EX](https://www.v2ex.com/) 变成一个极简 AI Agent 对话工作台的 Chrome / Edge / Arc 浏览器插件（Manifest V3）：左边是帖子会话列表，顶栏是极简标题与发帖人信息，右边对话流是主楼与盖楼回复。

## 效果预览

### 暗色主题（主对话视图）
![Dark Mode](docs/screenshots/screenshot-1-dark.png)

### 浅色主题（图片自动折叠为芯片）
![Light Mode](docs/screenshots/screenshot-2-light.png)

### 一键专注模式（`Alt + B`）
![Focus Mode](docs/screenshots/screenshot-3-boss.png)

## 核心特性

- **极简 AI 工作台视觉**：纯中性灰白浅色 / 深曜石暗色双主题、克制薄荷绿 Accent、44px 极简顶栏、1px 可拖拽分栏线与会眨眼的 3D 小猫头像。
- **零闪烁 + 无损还原**：`document_start` 防闪烁遮罩 + Shadow DOM 彻底样式隔离；按 `Alt + V` 或点侧栏底部「切回原版 V2EX」可 1ms 无刷新还原原站（登录 / 注册 / 2FA 页面自动跳过）。
- **左侧栏 = 帖子会话列表**：支持频道与二级节点横滑切换（支持鼠标滚轮横滚与拖动）、本地实时筛选、跨频道置顶、新增回复微光提示与悬停预取秒开。
- **右侧画布 = 多轮 AI 对话流**：
  - 楼主主楼、附言以及楼主在评论区的后续追问自动归为右对齐气泡，其他回复落在左侧，天然形成多轮问答节奏；
  - 自动折叠生成「深度思考」（帖子画像）与「已完成 N 步操作」（提炼 Top 3 高赞楼层速览并可点击定位）；
  - 支持 `@username` 一键展开被提及者的上一条原楼发言、按「全部 / 只看 OP / 仅高赞 / 对话树」筛选；
  - 代码块自动折行不出现横向滚动条，且自动过滤第三方脚本注入的冗余图标控件；
  - **三档图片策略**：默认折叠为 `[Image #n]` 标签（点击弹 Lightbox 大图预览），支持切换模糊微缩或正常显示；
  - 支持登录后直接回帖（带 `@` 楼友补全）、感谢回复/主题、收藏主题、侧栏无跳转查看提醒与成员档案、一键领取每日登录奖励。
- **快捷键**：
  - `Alt + B`（或双击左上角 `Workbuddy`）：一键切入 / 退出专注数据分析演示视图
  - `Alt + V`：一键关闭 / 开启 Workbuddy 视图（无损切回原版 V2EX）

## 安装方式

### 方式一：Chrome Web Store 一键安装（推荐）

直接前往 [Chrome Web Store — Workbuddy for V2EX](https://chromewebstore.google.com/detail/workbuddy-for-v2ex/ppgbgdmacfenjceeedcoolebkbifpgmh) 点击「添加至 Chrome」即可自动安装与更新（同样支持 Edge / Arc / Brave）。

### 方式二：下载 Release 预编译包

1. 前往 [Releases](https://github.com/leookun/v2exbuddy/releases) 下载 `workbuddy-v2ex-v1.0.0.zip` 并解压。
2. 打开 Chrome / Edge / Arc 的 `chrome://extensions/`，开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择解压后的文件夹。
4. 访问 `https://www.v2ex.com/` 即可生效。

### 方式三：本地从源码构建

```bash
git clone https://github.com/leookun/v2exbuddy.git
cd v2exbuddy
npm install
npm test
npm run build
```

然后在 `chrome://extensions/` 中加载生成的 `dist/` 目录即可。

## 隐私说明

本扩展**完全在本地运行**，仅申请最小权限（`storage` 与 `v2ex.com` 主机权限），不连接任何第三方服务器，不收集任何个人数据。详见 [PRIVACY_POLICY.md](PRIVACY_POLICY.md)。

## License

[MIT](LICENSE) — 仅供学习与娱乐。
