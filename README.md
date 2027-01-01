# LumenClass · 流明课堂

**基于 Slidev 的 AI × MCP 实时授课系统。** 讲师用一套工作台掌控课件、标注、投票和提问；内置 AI 助教可以实时讲解并操作课堂；任何支持 MCP 的外部 AI 工具都能通过同一条工具链接管课堂。

课程范例《从 Token 到 Agent》共 12 页，面向大众的 AI 素养通识课。它不只是展示文稿：翻页、圈重点、发起投票和回答学生问题都由服务端实时广播，讲师、学员和 Slidev 课件保持同步。

## 功能

- **Slidev 课件**：12 页原创内容与可视化组件（Token 切分、下一个 token 概率、注意力、Agent 循环、MCP 架构），本地字体、无翻页外链依赖，支持双屏同步。
- **讲师工作台 `/teach`**：Slidev 舞台、目录跳转、手绘画笔 / 高亮 / 便签、备注与要点、投票发起与公布、提问管理、学员在线与举手、AI 助教对话。
- **学员教室 `/live`**：输入昵称即加入；实时同步的课件、AI 字幕、举手、表情回应、投票、提问与点赞。
- **内置 AI 助教**：兼容 OpenAI Chat Completions 的模型可调用 12 个教学工具并流式讲解；未配置 API Key 时自动使用**本地导学模式**，离线也能演示翻页、讲解、标注、投票、出题和答疑。
- **MCP 集成**：Streamable HTTP 端点 `/mcp` 与 `dist/mcp-stdio.mjs` 本地桥接，支持 Claude Desktop、Cursor、Cline、Cherry Studio 等客户端。`/integrations` 集成中心提供端点、令牌、配置片段、工具列表和最近调用记录。
- **同一课堂状态**：REST、WebSocket、内置 AI 和外部 MCP 都走同一个 `ClassroomService`，任一侧操作都会立即推送到所有在线端。
- **多课程**：内置《从 Token 到 Agent》（AI 素养）与《集合论入门》（数学通识）两门完整课程，各自拥有独立 Slidev 课件、讲师备注、随堂投票和离线讲解内容。

## 界面入口

| 路径 | 用途 | 访问方式 |
| --- | --- | --- |
| `/` | 课程首页、直播状态与入口 | 公开 |
| `/teach` | 讲师工作台 | 需要 `HOST_KEY` |
| `/live` | 学员教室（可加 `?room=<课堂码>`） | 公开，输入昵称 |
| `/integrations` | MCP 集成中心 | 需要 `HOST_KEY` |
| `/deck/` | Slidev 课件页（供工作台与教室嵌入） | 公开，由课堂参数控制同步 |
| `/mcp` | MCP Streamable HTTP | `Authorization: Bearer <MCP_TOKEN>` |

## 架构

```mermaid
flowchart LR
  subgraph Browser["浏览器"]
    T["讲师工作台 /teach"]
    L["学员教室 /live"]
    D["Slidev 课件 /deck"]
  end
  subgraph Server["LumenClass 服务 (Node.js)"]
    API["Express REST + SSE"]
    WS["WebSocket Hub"]
    S["ClassroomService<br/>唯一课堂状态"]
    AI["内置 AI 助教"]
    M["MCP Server<br/>12 个教学工具"]
  end
  E["外部 AI 工具<br/>Claude / Cursor / Cline …"]
  T --> API
  T <--> WS
  L <--> WS
  D <--> WS
  API --> S
  WS --> S
  AI --> S
  M --> S
  AI -->|Chat Completions + tool calling| LLM["OpenAI 兼容模型"]
  E -->|Streamable HTTP / stdio 桥| M
  S -->|change 事件| WS
```

- **`src/server/classroom.ts`**：课程状态机。负责页码、标注、投票、问题、举手、讲解与 AI 消息记录，校验参数，持久化到 `.data/room-<课堂码>.json`。
- **`src/server/hub.ts`**：`/ws` 长连接，区分 host、student、deck 角色；按角色生成脱敏快照；推送翻页命令、讲解流与表情。
- **`src/server/tools.ts`**：用 Zod 定义工具，一次编写同时供内置 AI 的 function calling 和 MCP Server 使用。
- **`src/server/ai.ts`**：模型模式（流式 tool calling，最多 7 轮）与离线导学模式。
- **`src/server/app.ts`**：REST、SSE、MCP 入口与生产静态资源托管。
- **`src/mcp/stdio.ts`**：将本地 stdio MCP 转发到运行中的 HTTP 课堂；打包为 `dist/mcp-stdio.mjs`。
- **`slides/`**：Slidev 源文件。`global.vue` 是课堂同步桥（连接 `/ws`，监听 `deck:command`、上报 `deck:state`）。
- **`web/`**：React 19 + Vite 单页应用。

### 实时同步原则

服务端是页面的唯一权威。讲师在工作台或 AI/MCP 发起翻页 → 服务端广播 `deck:command` → 所有 Slidev 课件跳转 → 页面变化形成新快照推给所有端。讲师也可在 Slidev 舞台上手动翻页，课件桥接通过 `deck:state` 上报，仍以服务端状态为准。

## 快速开始

### 环境要求

- Node.js **≥ 22.22**（开发使用 v24）
- pnpm **11**（使用 `pnpm-workspace.yaml` 的 `allowBuilds`；esbuild 构建脚本已放行）
- 现代浏览器；端到端脚本使用本机 Microsoft Edge

### 开发模式

```bash
pnpm install
pnpm dev
```

`pnpm dev` 并行启动三个进程：

| 地址 | 服务 |
| --- | --- |
| `http://localhost:5173` | 前端（Vite，含 `/api`、`/ws`、`/mcp`、`/deck` 代理） |
| `http://localhost:8787` | 课堂后端 API 与 WebSocket |
| `http://127.0.0.1:3030/deck/` | Slidev 课件开发服务 |

打开 `http://localhost:5173`。首次运行查看项目根目录 [`.env`](.env) 中的 `HOST_KEY`（讲师密钥）与 `MCP_TOKEN`（外部 MCP 令牌），也可以直接访问 `http://localhost:5173/teach?key=<HOST_KEY>` 自动解锁。**不要提交或公开 `.env`。**

### 生产模式（单端口）

```bash
pnpm build
pnpm start
```

- `pnpm build`：依次构建 `dist/web`、`dist/deck`、`dist/mcp-stdio.mjs`。
- `pnpm start`：单个 Node 进程在 `PORT`（默认 8787）同时提供前端、课件、REST、WebSocket、MCP。访问 `http://localhost:8787/`。
- 修改 `.env` 后需重启后端。`pnpm dev:server` 会监听服务端源码变更，但不会自动重启以读取新 `.env`。

### 环境变量

配置来自根目录 `.env`（可参考 [`.env.example`](.env.example)）。`dotenv` 不会覆盖进程里已有的同名环境变量。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `8787` | 后端端口 |
| `WEB_ORIGIN` | `http://localhost:5173` | 开发模式前端来源，仅用于终端展示 |
| `PUBLIC_URL` | `http://localhost:<PORT>` | 对外访问地址；用于生成集成中心里的 MCP URL |
| `ROOM_ID` | `lumen-101` | 课堂码，自动小写 |
| `COURSE_ID` | `ai-literacy` | 当前课程：`ai-literacy` 或 `set-theory`；构建与运行使用同一个值 |
| `HOST_KEY` | 自动生成 | 讲师与 host 课件使用的密钥；缺失时生成并保存到 `.data/runtime-secrets.json` |
| `MCP_TOKEN` | 自动生成 | 访问 `/mcp` 与集成中心查看配置所需令牌；缺失时自动生成 |
| `SLIDEV_URL` | `http://127.0.0.1:3030` | 开发模式 Vite 代理的 Slidev 地址 |
| `AI_API_KEY` | 空 | 留空启用本地导学模式；填写后启用模型模式 |
| `AI_BASE_URL` | `https://api.deepseek.com/v1` | OpenAI 兼容接口的版本根路径 |
| `AI_MODEL` | `deepseek-chat` | 模型 ID |
| `AI_PROVIDER_NAME` | `DeepSeek` | 界面显示的服务商名称 |
| `LUMEN_ROOT` | 当前工作目录 | 项目根；决定 `dist/` 与 `.data/` 的默认位置 |
| `DATA_DIR` | `.data` | 持久化目录（可写相对或绝对路径） |

课堂运行后，讲师可在工作台右上角齿轮或 `/integrations` 修改 AI 服务商、Base URL、模型与 API Key。设置保存在服务端 `.data/ai-settings.json`，覆盖 `.env` 默认值；界面只返回掩码，不回传明文 Key。“切回本地导学”会清除持久化的 Key。

常用兼容接口示例（`AI_BASE_URL` 需包含版本路径）：

| 服务 | Base URL | 模型示例 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4.1-mini` |
| 通义千问兼容模式 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| 本地 Ollama | `http://localhost:11434/v1` | `qwen2.5:7b` |
| 其他 | 任意 OpenAI Chat Completions 兼容地址 | 按服务商填写 |

模型模式需要上游支持流式 `tools` / `tool_calls`。配置错误或上游失败时，工作台展示错误，不会静默假装成功；离线导学模式完全不访问外网。

### 内置课程与切换

| `COURSE_ID` | 课程 | 页数 | 课件源文件 | 构建目录 |
| --- | --- | --- | --- | --- |
| `ai-literacy`（默认） | 《从 Token 到 Agent》 | 12 | `slides/slides.md` | `dist/deck` |
| `set-theory` | 《集合论入门》 | 10 | `slides/set-theory.md` | `dist/deck-set-theory` |

切换课程时，先设置环境变量再构建与启动。PowerShell 示例：

```powershell
$env:COURSE_ID = 'set-theory'
$env:ROOM_ID = 'set-101'
$env:PORT = '8788'
pnpm build
pnpm start
```

也可以把 `COURSE_ID`、`ROOM_ID`、`PORT` 写入 `.env` 后执行 `pnpm build && pnpm start`。`scripts/build-deck.mjs` 会读取 `.env` 与当前 shell 中的 `COURSE_ID`，构建对应课件并清理旧产物；服务端根据同一变量选择课程数据、课件目录与 AI 讲解内容。

两门课程可同时在两个端口运行：分别使用不同的 `PORT`、`ROOM_ID` 与 `DATA_DIR` 启动即可（例如课程默认 8787，集合论 8788）。`COURSE_ID` 不属于前端运行期切换开关；切换后必须重启后端、重新构建对应课件，页面再刷新。默认 `ROOM_ID` 不会自动跟随 `COURSE_ID` 改变，建议像上例一样显式设置课堂码，学员端访问 `/live?room=<课堂码>`。

当前 `set-theory` 课程包含：

- 从集合、属于与子集，到并/交/补/差与德摩根定律；
- 笛卡尔积、关系、函数，以及用双射比较无穷集合（可数与不可数）；
- 3 个随堂投票：幂集元素个数、补集计算、课后自评；
- 离线 AI 助教支持的“解释这一页”“把重点圈出来”“出随堂题”“发布答案”“总结全课”和学员提问匹配。

## MCP 接入

令牌可在 `/integrations` 查看或从 `.env` 的 `MCP_TOKEN` 获取。不要通过明文聊天、截图或公开仓库传播。

### Streamable HTTP

端点：`<PUBLIC_URL>/mcp`（本地默认 `http://localhost:8787/mcp`）。

```json
{
  "mcpServers": {
    "lumen-class": {
      "type": "http",
      "url": "http://localhost:8787/mcp",
      "headers": {
        "Authorization": "Bearer <MCP_TOKEN>"
      }
    }
  }
}
```

不同客户端使用 `mcpServers`、`servers` 或 `inputs` 字段，具体以客户端版本为准。端点是无状态的 Streamable HTTP：每个请求独立鉴权，适合远程与容器接入。

### stdio（仅支持本地 stdio 的客户端）

先运行 `pnpm build`（或 `pnpm build:mcp`）生成 `dist/mcp-stdio.mjs`，再将桥接脚本配置为本地 MCP Server：

```json
{
  "mcpServers": {
    "lumen-class": {
      "command": "node",
      "args": [
        "C:/Users/Administrator/Documents/deepseek-harness/default-workspace/dist/mcp-stdio.mjs"
      ],
      "env": {
        "LUMEN_MCP_URL": "http://localhost:8787/mcp",
        "LUMEN_MCP_TOKEN": "<MCP_TOKEN>"
      }
    }
  }
}
```

也可传 `--url <URL> --token <TOKEN>`。桥接进程需要 `node` 在客户端的 PATH 中；日志输出到 stderr，不污染 stdio 协议。客户端必须能访问运行中的 LumenClass 后端。

### 12 个教学工具

| 工具 | 作用 |
| --- | --- |
| `classroom_get_state` | 读取当前页、摘要、要点、投票、待答问题、在线人数 |
| `classroom_list_slides` | 查看 12 页课程目录 |
| `classroom_get_slide` | 读取指定页正文、教师备注、要点与配套投票 |
| `classroom_go_to_slide` | 跳到指定页并同步所有端 |
| `classroom_next_slide` | 下一页 |
| `classroom_prev_slide` | 上一页 |
| `classroom_add_annotation` | 在指定页添加高亮、手绘线或文字便签（归一化坐标） |
| `classroom_clear_annotations` | 清除当前页或全课标注 |
| `classroom_narrate` | 把一段讲解同步显示为 AI 字幕并入库 |
| `classroom_open_poll` | 发起投票（自动翻到对应页） |
| `classroom_reveal_poll` | 公布投票结果 |
| `classroom_mark_question` | 将学员问题标记为已答/待答 |

工具始终作用于**当前课堂**，没有“新建房间”或历史课堂工具。建议外部 AI 先调用 `classroom_get_state`，按返回的页码与待答问题继续。

### 集成中心

`/integrations`（需讲师密钥）展示：HTTP 端点与令牌、stdio 配置、12 个工具、内置 AI 引擎状态、已连接的 MCP 客户端与最近工具调用。演示一句：*“请读取课堂状态，翻到第 8 页，用一句话讲解 MCP，然后发起随堂投票。”*

## 演示路线建议

1. 打开首页，点击“我是讲师”，查看课堂与课程。
2. 复制学员邀请链接，在另一浏览器 / 无痕窗口打开 `/live`，输入昵称加入。
3. 讲师工作台使用右侧“AI 助教”：尝试「解释这一页」「把重点圈出来」「出随堂题」「总结全课」。学员端同步看到课件翻页、高亮和 AI 字幕。
4. 在“课堂互动”发起 `poll-token`（第 4 页）或 `poll-mcp`（第 9 页），让学员投票，再公布结果；未公布前学员端拿不到票数与答案。
5. 学员提问、点赞、举手、发送回应；讲师在“课堂互动”中排序或将问题标记为已答，也可让 AI 回答。
6. 打开 `/integrations`，把 HTTP 或 stdio 配置加入外部 AI 工具并实际调用一个工具。

## 测试与验证

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

- `pnpm typecheck`：严格 TypeScript 类型检查（服务端、共享类型、前端与测试）。
- `pnpm test`：Vitest 单元与集成测试（课程解析、课堂规则、工具、HTTP 鉴权、MCP、AI 模型流式与 tool calling）。
- `pnpm test:e2e`：Playwright-core 驱动本机 Edge 的界面流程与截图，输出至 `tests/screenshots/`。如本机没有 Edge，或尚未构建 `dist/web` / `dist/deck`，脚本会给出明确提示。
- 开发环境若无法直接找到 `node`，先将 Node 安装目录加入 `PATH`。

## 数据与安全说明

- **演示级单课堂系统**：只有一间课堂（`ROOM_ID`），状态在单个 Node 进程内存中并持久化到 `.data/`；多实例横向扩展需要外置状态与消息总线。
- **学员无需账号**：加入仅需昵称，适合课堂/内网演示，不等同于强身份认证；不要将公开链接用于敏感课堂。课堂码与昵称仅是最低门槛。
- **密钥**：`HOST_KEY` 保护讲师写操作；`MCP_TOKEN` 保护整个 `/mcp`（读取和操作都需令牌）。密钥比较使用常量时间；浏览器把讲师密钥存于 `localStorage`。生产部署请使用唯一随机值、HTTPS 与访问控制。
- **课堂码会暴露在 URL 与前端参数中**，不是安全边界。不要把 `HOST_KEY` 或 `MCP_TOKEN` 放进学员链接。
- **AI Key**：输入到服务端的 API Key 以明文保存在 `.data/ai-settings.json`（权限尽量受限），仅通过同一服务端转发调用；界面不回传明文。生产环境建议通过环境变量/密钥管理注入并限制文件权限。
- **请求限制**：提问 240 字且有 2.5 秒冷却；AI 指令 1500 字；标注最多 300 条、讲解最多 40 条；表情 500ms 节流；WebSocket 最大帧 64KB。未实现全局限流与 CSRF token；不要无隔离地暴露到公网。
- **外部 MCP 的权限**：持有 `MCP_TOKEN` 的客户端可以控制课堂；请只授权可信工具。当前客户端/调用记录为内存展示数据，重启清空；HTTP 为无状态实现，最近初始化客户端的归属仅用于可视化，不是审计日志。
- **持久化**：`.data/` 与 `.env` 已列入 `.gitignore`。清理 `.data/room-*.json` 可重置持久化课堂；工作台“重置课堂”清空标注、投票、提问与讲解，但保留已加入学员记录（置为离线/放下手）。
- **字体与离线**：Web 使用本地打包的可变字体；Slidev 构建已关闭 Google Fonts 外链。外部模型调用与 MCP 客户端当然仍需要网络。

## 常见问题

**`/deck` 显示 503 或课件是旧的？** 生产模式先 `pnpm build:deck` 再 `pnpm start`；开发模式确认 `pnpm dev` 的 deck 进程运行在 3030。

**讲师工作台一直要求密钥？** 检查 `.env` 中 `HOST_KEY`，或访问 `/teach?key=<HOST_KEY>`；页面保存在 localStorage 的旧密钥可点击“切换密钥”清除。

**AI 一直回答“本地导学模式”？** 说明没有生效的 API Key：在设置框填写并保存，或检查 `.env` 的 `AI_API_KEY` 后重启。若模型返回错误，会保留错误提示与已完成的部分讲解。

**外部工具看不到 LumenClass 的工具？** 确认 `pnpm start` 运行中、端点正确、令牌与 `.env` 一致；stdio 客户端还需先构建桥接并保证能访问 `LUMEN_MCP_URL`。

**端口被占用？** 修改 `.env` 的 `PORT`；开发模式同时修改 `web/vite.config.ts` 使用的 `LUMEN_BACKEND_URL`（默认 8787）或通过环境变量覆盖。

## 项目结构

```text
slides/                  Slidev 课件源、自定义 Vue 组件与同步桥
web/                     React 前端（首页、工作台、学员教室、集成中心）
src/server/              课堂服务、WebSocket、REST、AI、MCP Server 与工具
src/mcp/stdio.ts         stdio ↔ HTTP MCP 桥接
shared/types.ts          服务端/前端共享类型与协议
scripts/build-mcp.mjs    MCP 桥接构建脚本（输出 dist/mcp-stdio.mjs）
tests/                   单元、集成与端到端测试
.data/                   运行时设置、课堂持久化与自动生成密钥（gitignored）
```

---

LumenClass · 流明课堂 — 让每一页幻灯片都能被 AI 讲解、标注与互动。
