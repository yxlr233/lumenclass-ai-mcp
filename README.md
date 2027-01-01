# LumenClass · 流明课堂

**说一个主题，AI 现场生成 Slidev 课件，并自己把课讲完。**

LumenClass 现在是一个 **AI-only 课堂**：没有讲师工作台、没有手动翻页、没有讲师密钥门禁。用户只需要输入想学的主题，AI 会现场设计课程、写出讲稿、构建一份可播放的 Slidev 课件，然后自动翻页、逐字讲解，直到整堂课结束。

## 现在怎么用

```bash
pnpm install
pnpm build
pnpm start
```

打开 **http://localhost:8787**：

1. 在首页输入主题，例如「概率论入门」「集合论入门」「导数与变化率」。
2. 选择讲给谁听和难度，点击 **生成课件并开课**。
3. 等待几秒：AI 现场生成 7–10 页 Slidev 课件并开始自动授课。
4. 进入 `/lecture/:id` 观看 AI 自动讲解；讲完后可以「重新讲一遍」，也可以换主题再开一堂。
5. 每个 `/lecture/:id` 都是独立链接，可以直接分享。

### 甩给 agent 就马上开讲

不需要先打开网页。任何能发 HTTP 或 MCP 调用的 agent（包括 DeepSeek-TUI）都可以把一句话交给 LumenClass：

```bash
pnpm agent "给零基础讲一堂概率论入门"
```

或者直接调用：

```bash
curl -X POST http://localhost:8787/api/agent/teach \
  -H "Content-Type: application/json" \
  -d '{"prompt":"给零基础讲一堂概率论入门"}'
```

返回值包含 `lecture.id`、课堂 `url` 和 SSE `events` 地址；课件生成完成后服务端已经自动开始授课。

如果 agent 使用 MCP，把 `http://localhost:8787/mcp/agent` 配成 Streamable HTTP，并携带 `MCP_TOKEN`，先调用 **`agent_open_course`**，再由 agent 使用 `classroom_get_slide`、`classroom_narrate`、`classroom_next_slide` 等工具持续讲课互动。这个流程不调用项目 AI API，也不使用离线模板；旧的 `/mcp` 仍保留给兼容课堂工具的客户端。

需要保持 MCP 会话常驻时，可以运行：

```bash
pnpm agent:daemon
```

它会自动连接 `/mcp/agent`、打开当前课程、每隔几秒读取课堂状态，并在连接断开后重连。它本身不冒充模型、不生成讲稿；讲解内容仍由连接到这个 MCP 会话的 DeepSeek agent/TUI 负责，因此不会调用项目内置 `AI_API_KEY`，也不会使用离线课件模板。

通用 MCP 配置示例：

```json
{
  "mcpServers": {
    "lumenclass-ai": {
      "url": "http://localhost:8787/mcp/agent",
      "headers": { "Authorization": "Bearer <MCP_TOKEN>" }
    }
  }
}
```

开发模式：

```bash
pnpm dev
```

前端运行在 `http://localhost:5173`，后端仍为 `http://localhost:8787`，Vite 会代理 `/api`、`/generated` 与 `/ws`。AI 生成的课件由后端调用本地 Slidev CLI 构建到 `dist/generated/<lectureId>/`，无需预先构建固定课程。

> **关于离线模式**：未配置 `AI_API_KEY` 时不会调用大模型。系统内置了「概率论入门」「集合论入门」两个离线知识包，其他主题会使用通用导学模板（AI 现场生成的骨架式课程）。要真正为任意主题现场生成完整内容，请在设置中配置兼容 OpenAI Chat Completions 的模型，见下文。

## 它是怎么工作的

```mermaid
flowchart LR
  U["用户输入主题"] --> G["AiLectureService<br/>生成课程结构"]
  G -->|"配置了模型"| M["OpenAI 兼容模型<br/>JSON 课程设计"]
  G -->|"离线"| P["内置知识包 / 通用导学模板"]
  M --> D["生成 Slidev Markdown"]
  P --> D
  D --> B["本地 Slidev CLI 构建<br/>dist/generated/<id>"]
  B --> C["AI 自动授课<br/>翻页 · 逐字讲解 · 结课"]
  C -->|"SSE 实时推送"| L["/lecture/:id 课堂页"]
  C --> H["首页最近课堂"]
```

- **没有教师角色**：前端只保留「AI 开课首页」和「AI 课堂」两个页面；原来的 `/teach`、`/live`、`/integrations` 访问会回到新首页。后端旧的 REST/WebSocket/MCP 代码仍保留以兼容测试与未来扩展，但不再出现在产品入口中。
- **课件是真的 Slidev**：每堂课都会写入临时 Slidev Markdown，通过 `@slidev/cli build` 构建出静态 HTML/CSS/JS，再加载到课堂的 iframe 中；每页有独立的生成版式、公式块、要点卡片和讲师备注（供 AI 讲稿使用）。
- **课堂自动推进**：新建课堂后服务端立即开始授课：设置页、按字符推送讲解、页间短暂停顿，讲完进入 `complete` 状态；SSE 会把状态与增量文字推给 `/lecture/:id`。断线后重新连接会拿到当前完整状态。页面没有手动翻页或干预入口，只提供结课后的重新播放。
- **持久化**：课堂记录保存在 `.data/ai-lectures.json`；已构建的课件保存在 `dist/generated/<id>/`（均已在 `.gitignore` 中）。生成时临时写入 `slides/generated-<id>.md`，构建结束后立即删除。

## AI 模型配置

在项目根目录 `.env` 中设置：

```dotenv
AI_API_KEY=你的 key
AI_BASE_URL=https://api.deepseek.com/v1
AI_MODEL=deepseek-chat
AI_PROVIDER_NAME=DeepSeek
AI_TTS_ENABLED=true
AI_TTS_BASE_URL=https://api.deepseek.com/v1
AI_TTS_VOICE=stella
```

`AI_BASE_URL` 需包含版本路径。任何兼容 OpenAI Chat Completions 的服务均可，例如：

| 服务 | Base URL | 模型示例 |
| --- | --- | --- |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| OpenAI | `https://api.openai.com/v1` | `gpt-4.1-mini` |
| 通义千问兼容模式 | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| Ollama | `http://localhost:11434/v1` | `qwen2.5:7b` |

模型模式会要求模型返回严格 JSON 课程设计（标题、副标题、每页标题、引导语、3 条要点、可选公式、讲稿等），校验后再生成 Slidev 文件。生成失败会在首页显示错误，不会伪造成功。配置 `AI_TTS_ENABLED=true` 后，agent 或课堂页还可以按页调用 DeepSeek TTS（`stella` 或 `tide`）生成 WAV。**本仓库的自动测试使用本地 mock 模型与离线知识包，未使用真实厂商 Key 实测。**

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `8787` | 后端与生产前端端口 |
| `AI_API_KEY` | 空 | 留空 = 离线生成；填写 = 模型现场生成 |
| `AI_BASE_URL` | `https://api.deepseek.com/v1` | OpenAI 兼容接口地址 |
| `AI_MODEL` | `deepseek-chat` | 模型 ID |
| `AI_PROVIDER_NAME` | `DeepSeek` | 旧版设置页显示名称 |
| `AI_TTS_ENABLED` | 有 API Key 时默认开启 | 是否调用 DeepSeek TTS 生成课堂音频 |
| `AI_TTS_BASE_URL` | 跟随 `AI_BASE_URL` | DeepSeek TTS 通常为 `https://api.deepseek.com/v1` |
| `AI_TTS_VOICE` | `stella` | `stella` 女声或 `tide` 男声 |
| `AI_LECTURE_CHAR_DELAY_MS` | `30` | AI 讲解每个 4 字块的输出延迟，用于调节课堂节奏 |
| `AI_LECTURE_SLIDE_DELAY_MS` | `900` | 页与页之间的停顿 |
| `DATA_DIR` | `.data` | 课程记录与运行数据目录 |
| `LUMEN_ROOT` | 当前工作目录 | 项目根，决定 `dist/` 与临时文件位置 |
| `WEB_ORIGIN` | `http://localhost:5173` | 开发模式前端地址 |
| `PUBLIC_URL` | `http://localhost:<PORT>` | 对外地址（旧版集成信息使用） |

> `.env` 会被 `dotenv` 读取，但进程里已有的环境变量优先级更高。修改 `.env` 后重启服务即可。

## 主要 API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/api/ai/lectures` | 请求体 `{topic, audience?, level?}`；现场生成课件并开始 AI 授课，返回课堂记录 |
| `GET` | `/api/ai/lectures` | 最近课堂列表（最多 12 条） |
| `GET` | `/api/ai/lectures/:id` | 课堂状态、当前页、讲解文本、大纲 |
| `GET` | `/api/ai/lectures/:id/events` | SSE：`{type:'state', state}` 与 `{type:'delta', text}` |
| `POST` | `/api/ai/lectures/:id/play` | 从头重新播放（若正在播放则保持当前状态） |
| `GET` | `/api/ai/lectures/:id/audio/:page` | 使用 DeepSeek TTS 合成指定页讲稿，返回 WAV |
| `GET` | `/api/agent/capabilities` | 给 agent 读取一键开讲协议与 TTS 能力 |
| `POST` | `/api/agent/teach` | `topic` 或 `prompt` 一次性开课并自动授课 |
| `GET` | `/generated/:id/` | 现场构建出的 Slidev 课件静态页面 |

请求示例：

```bash
curl -X POST http://localhost:8787/api/ai/lectures \
  -H "Content-Type: application/json" \
  -d '{"topic":"概率论入门","audience":"零基础学习者","level":"零基础入门"}'
```

返回中的 `lecture.id` 可直接访问 `http://localhost:8787/lecture/<id>`。

## 离线主题覆盖

离线模式不假装通晓一切：

| 主题匹配 | 行为 |
| --- | --- |
| 含「概率」 | 7 页《概率论入门》知识包（样本空间、公理、条件概率、贝叶斯、收束） |
| 含「集合」 | 10 页《集合论入门》知识包（属于、子集、运算、德摩根、关系、函数、无穷、误区） |
| 其他主题 | 7 页通用导学模板：问题直觉、核心概念、思考路径、误区、收束，内容围绕主题生成但属于导学骨架 |

因此：**离线模式可以用来演示「现场生成并自动授课」的完整链路；要得到任意主题的高质量学科内容，请配置真实模型。** 模型模式下首页 UI 的提示与课堂说明会标注「模型现场生成」；离线时标注「离线知识包生成」或「离线导学模板生成」。

## 界面

| 路径 | 用途 |
| --- | --- |
| `/` | AI 开课首页：主题输入、受众/难度、生成进度、最近课堂 |
| `/lecture/:id` | AI 课堂：生成版 Slidev 课件、AI 老师实时讲解、课堂进度与本课目录 |
| `/teach`、`/live`、`/integrations` | 已退役，访问会重定向到首页 |

## 测试与验证

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

- `pnpm typecheck`：严格 TypeScript 类型检查。
- `pnpm test`：Vitest 118 项，覆盖课堂核心服务、课程解析、教学工具、HTTP/MCP 鉴权、mock 模型流式与 tool calling 等后端能力。
- `pnpm build`：构建 AI 课堂前端与 stdio 桥接；不预先构建固定课程。
- `pnpm test:e2e`：启动独立随机端口实例，用本机 Edge 走通「输入主题 → 现场生成 Slidev → 自动授课到结课 → 重新讲一遍」并截图到 `tests/screenshots/`。需要本机 Microsoft Edge、已构建 `dist/web`；缺少时打印 SKIP。

运行 `pnpm test:e2e` 与本地演示时，验收截图会生成在 `tests/screenshots/`（`ai-*.png`、`e2e-ai-*.png`）。这些截图不纳入 Git。

## 与旧版的关系

上一版是「讲师工作台 + 学员教室 + MCP 集成」的实时授课系统。现在用户要求取消讲师相关功能、改为纯粹 AI 授课并现场生成课件，因此：

- 前端不再挂载讲师工作台、学员旧课堂、集成中心页面；`main.tsx` 不再加载这些页面的样式与组件。
- 首页、课堂页使用新的 `/api/ai/lectures` 数据流；不再要求 `HOST_KEY`。
- 旧后端服务、测试与 MCP 工具代码仍在 `src/server/` 中，仅用于兼容与回归测试；它们不构成当前产品的可见功能。`COURSE_ID` 等旧配置仍可启动旧课堂，但新版前端不会显示。
- `.env` 中的 `HOST_KEY`、`MCP_TOKEN` 仍由旧后端模块使用，不再是新 AI 课堂的入口条件。

## 项目结构

```text
src/server/ai-lecture.ts     AI 现场生成、Slidev 构建、自动授课、SSE 状态
src/server/app.ts            API、SSE、静态资源、旧版课堂兼容
web/src/pages/AiHome.tsx     AI 开课首页
web/src/pages/AiLecture.tsx  AI 课堂页
web/src/styles/ai.css        AI-only 界面样式
slides/style.css             课件设计系统 + AI 现场生成版式（gen-*）
slides/global.vue            旧课程 WS 桥；standalone=1 时关闭
tests/e2e.ts                 新版 AI-only 端到端验收
tests/*.test.ts              后端单元/集成测试
```

## 安全与边界

- **AI-only = 没有教师认证也意味着没有管理认证**：新 `/api/ai/lectures` 是公开接口，任何访问者都能生成课程；如果对公网开放，请自行增加登录、限流与生成配额。模型按调用计费。
- **模型输出校验**：标题、页数（4–10）、要点、讲稿等都会截断与归一化，HTML 特殊字符会转义；模型生成失败会报错。但课程内容仍可能存在学科错误，正式教学场景请人工审阅。
- **课件与数据**：生成的课件是临时构建产物，记录只保留最近 20 条（首页显示 12 条）；服务重启时正在播放的课堂会回到「准备开讲」，可由课堂页重新播放。`.data/` 与 `dist/generated/` 不进入 Git。
- **旧 API**：旧版 `/api/host/*` 仍用 `HOST_KEY` 保护，`/mcp` 仍用 `MCP_TOKEN` 保护，但新前端不暴露它们；若部署环境不需要，可通过反向代理屏蔽这些路径。
- **离线模式的知识包**是人工编写的教学演示材料；通用模板是导学骨架，不应视为对任意学科的准确讲授。

---

LumenClass · 流明课堂 — 让 AI 现场生成课件，也现场把课讲好。
