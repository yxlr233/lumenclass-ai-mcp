---
theme: default
title: 从 Token 到 Agent
titleTemplate: '%s · LumenClass'
colorSchema: light
aspectRatio: 16/9
canvasWidth: 980
routerMode: history
transition: fade
favicon: false
htmlAttrs:
  lang: zh-CN
download: false
drawings:
  enabled: false
fonts:
  provider: none
  sans: 'Noto Sans SC Variable'
  serif: 'Noto Serif SC Variable'
  mono: 'Manrope Variable'
---

<PageFrame :page="1" section="开场 · 欢迎" tone="dark" main-class="lc-cover-grid">

# 从 Token 到 Agent

<div class="lc-kicker"><em>AI 素养通识课</em> · 第 03 讲</div>

<p class="lc-cover-sub">大模型如何思考，又如何行动</p>

<p class="lc-cover-desc">不背术语，用 45 分钟拆开一次完整的 AI 思考：从文字变成 Token，到注意力汇聚，再到能调用工具的 Agent。</p>

<div class="lc-cover-meta">
  <div class="lc-cover-route">
    <span class="lc-cover-route__label">今天的主线</span>
    <span class="lc-cover-route__steps"><b class="is-token">Token</b><i>→</i><b class="is-predict">预测</b><i>→</i><b class="is-act">行动</b></span>
  </div>
  <div class="lc-cover-tags"><span>45 分钟</span><span>4 站旅程</span><span>零基础友好</span></div>
</div>

<CoverHero class="lc-cover-art" />

<Notes>欢迎来到这节实时课！今天我们不背术语，只拆开一个 AI 从“看见一句话”到“动手做成一件事”的完整链路。整节课就沿着一条主线走：Token → 预测 → 行动，随时可以把问题丢进提问区。</Notes>

</PageFrame>

---

<PageFrame :page="2" section="导览 · 学习地图">

# 今天，我们拆开一个 AI

<p class="lc-lead">45 分钟，四站旅程：从一句话怎么被读进去，一路走到 AI 怎么行动、又该怎么被约束。</p>

<JourneyMap />

<Notes>先看今天的学习地图，我们一共四站。第一站看语言怎么变成 Token；第二站看模型怎么预测、又怎么用注意力理解上下文；第三站从聊天机器人走向会用工具的 Agent，还会认识 MCP；最后一站聊聊护栏和边界。带着问题听，随时打断我。</Notes>

</PageFrame>

---

<PageFrame :page="3" section="01 · 语言变数字">

# 文字，先变成一串数字

<p class="lc-lead">模型不认识汉字，也不认识字母。它先把一句话切成 token，再查表变成编号，最后把编号映射成向量。</p>

<TokenDemo />

<Notes>模型其实不认识汉字或字母，它先按词表把句子切成一个个 token，再换成编号。你可以把 token 想成乐高积木：有的字独立成块，有的词会被拆成更小的常用片段。编号本身没有含义，下一步它们会被映射成向量，变成可以计算的数字。</Notes>

</PageFrame>

---

<PageFrame :page="4" section="01 · 预测机器">

# 本质：一场下一个词的接龙

<p class="lc-lead">模型不是想好整段再开口。它每走一步，只做一件事：猜下一个 token。</p>

<PollBadge :question="'模型生成下一个 token 时，最核心的动作是什么？'" floating />

<NextTokenBars />

<Notes>大模型不是先想好整段话再一次性吐出来，而是接龙：看一眼当前上下文，为词表里的每个候选 token 打分，再按概率选出一个，接回输入继续下一步。注意是“采样”，不是永远选最高分，所以同样的问题也可能得到不同的回答。很多看起来像“涌现”的能力，也来自这种简单的下一步预测在海量数据与超大参数规模下的叠加。</Notes>

</PageFrame>

---

<PageFrame :page="5" section="02 · 注意力">

# 注意力：让每个词看见彼此

<p class="lc-lead">同一个「它」，在不同句子里指向不同对象。注意力，让每个词回头打分，决定此刻该看谁。</p>

<AttentionViz />

<Notes>看这句话：“小猫没有跳到桌子上，因为它太累了。”读到“它”时，你更可能想到谁？注意力机制做的，就是让“它”这个 token 回头给前面的每个词打分，把更多信息从小猫那里搬过来。每一层、每一个注意力头都在做这种动态汇聚；在逐词生成的模型里，“它”只能看见前面已经出现的词，所以模型理解的不是孤立的词，而是词与词之间的关系。</Notes>

</PageFrame>

---

<PageFrame :page="6" section="02 · 训练">

# 从会接话，到会帮忙

<p class="lc-lead">一个能放心用的助手，通常要过三关：先大量阅读，再学做示范，最后学分寸。</p>

<PipelineSteps />

<Notes>可以把它想成培养一位助手的三步：预训练像读万卷书，先把知识和语言规律装进参数里；监督微调像看示范，学会怎么听指令、怎么作答；对齐像价值观训练，用人类反馈告诉它哪些回答更有用、更诚实、更安全。三步缺一不可，所以“会接话”和“能放心用”中间还隔着训练。</Notes>

</PageFrame>

---

<PageFrame :page="7" section="03 · Agent">

# 什么是 AI Agent？

<p class="lc-lead">给模型装上工具、记忆和反馈回路，它就从「会说」变成「会做」。</p>

<AgentLoop />

<Notes>普通聊天机器人更像一问一答的“嘴”，Agent 则像给它装上了手和眼睛。你给一个目标，它会拆成步骤，选择工具去做，拿到结果后再判断下一步，循环到完成为止。关键不只是模型更聪明，而是它有工具、有记忆、有反馈回路。</Notes>

</PageFrame>

---

<PageFrame :page="8" section="03 · MCP">

# MCP：AI 世界的 USB-C

<p class="lc-lead">每个 AI × 每个工具，都要单独适配？MCP 把连接标准化，让工具像 USB-C 一样插上就能用。</p>

<McpDiagram />

<Notes>MCP 可以理解为 AI 世界的 USB-C 接口。以前每个 AI 想连一个工具，都要写一套私有适配；有了统一协议，工具方只要做成一个 MCP Server，各种支持 MCP 的 AI 客户端就能用同一种方式发现和调用它。今天的课堂系统本身就是一个 MCP Server：外部 AI 可以读取当前页、翻页、标注、讲解，也能看到学员的问题与投票。</Notes>

</PageFrame>

---

<PageFrame :page="9" section="现场实验">

# 现场试一次：让 AI 接管这一页

<p class="lc-lead">现在轮到你点单：任选一句，对 AI 助教说出口。翻页、标注、讲解和投票，都会实时发生。</p>

<LiveDemoPanel />

<Notes>现在轮到你点单了。你可以在 AI 助教里说“解释这一页”，或者“把 MCP 的重点圈出来”，也可以让它开一道随堂题。每一次翻页、标注和讲解，学员端都会同步看到——这不是录屏，而是正在发生的实时课堂。</Notes>

</PageFrame>

---

<PageFrame :page="10" section="04 · 护栏">

# Agent 会犯错，所以需要三道护栏

<p class="lc-lead">Agent 会调用工具，出错的代价也会被放大。三道护栏，分别守住事实、权限与过程。</p>

<GuardrailCards />

<Notes>Agent 能调用工具之后，出错的代价也会被放大：它可能自信地编造，也可能因为一次误操作改了不该改的东西。所以我们需要三道护栏：事实层面要求可验证的来源；权限层面坚持最小授权和敏感操作确认；过程层面保留日志，做到可观察、可回滚。能力越强，越要把最终决定权留在清晰的位置。</Notes>

</PageFrame>

---

<PageFrame :page="11" section="04 · 辨误">

# 三个常见误解

<p class="lc-lead">有些说法只对了一半。拆开三个常见误解，也复习今天的整条链路。</p>

<MythCards />

<Notes>这节课最后，我们拆三个误解。第一，模型很会说，不代表它像人一样在思考，它做的是受上下文约束的预测与计算。第二，参数不是唯一答案，数据质量、训练方法和上下文同样关键。第三，Agent 不是越自主越好，边界清晰、可验证、可回滚，才敢把真实任务交给它。</Notes>

</PageFrame>

---

<PageFrame :page="12" section="收束 · 课后思考" tone="dark">

# 带走一句话

<ClosingBoard />

<Notes>如果今天只带走一句话，我希望是：AI 的每一次回答，都是一次受上下文约束的预测；而 Agent 把预测变成了行动。理解了 token、预测、注意力和工具调用这条链路，你就不会把 AI 当成魔法，而会把它当成一件可以被理解、被验证、被约束的工具。课后想一想：如果一个 AI 能看、能说、能操作你的屏幕，你最先想让它帮你完成哪件小事？</Notes>

</PageFrame>
