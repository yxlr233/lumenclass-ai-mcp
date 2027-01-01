<script setup lang="ts">
const slips = [
  {
    no: '01',
    cmd: '解释这一页',
    desc: '让 AI 读取当前页与课堂状态，按现场节奏讲一遍。',
    tag: '讲解',
    color: '#FF6B4A',
    ink: '#C54828',
    tint: 'rgba(255, 107, 74, 0.12)',
  },
  {
    no: '02',
    cmd: '把 MCP 的重点圈出来',
    desc: 'AI 会把重点圈出来，标注同步出现在学员端。',
    tag: '标注',
    color: '#FFB224',
    ink: '#9A5A00',
    tint: 'rgba(255, 178, 36, 0.16)',
  },
  {
    no: '03',
    cmd: '开一道随堂题',
    desc: '让 AI 发起一场投票，现场收集答案、公布结果。',
    tag: '投票',
    color: '#2FB89B',
    ink: '#0D7A68',
    tint: 'rgba(47, 184, 155, 0.12)',
  },
]

const abilities = [
  { label: '读取课堂状态', en: 'STATE' },
  { label: '读当前页内容', en: 'SLIDE' },
  { label: '翻到指定页', en: 'NAVIGATE' },
  { label: '添加标注', en: 'ANNOTATE' },
  { label: '发起投票', en: 'POLL' },
  { label: '实时讲解', en: 'NARRATE' },
]
</script>

<template>
  <div class="live">
    <div class="live__left">
      <header class="live__head">
        <span class="live__over">PICK A LINE · 挑一句，直接说</span>
        <span class="live__meta">对 AI 助教说，或在你常用的 MCP 客户端里说</span>
      </header>

      <div class="slips">
        <article
          v-for="s in slips"
          :key="s.no"
          class="slip"
          :style="{ '--c': s.color, '--ink': s.ink, '--tint': s.tint }"
        >
          <span class="slip__no">{{ s.no }}</span>
          <div class="slip__main">
            <div class="slip__cmd"><i>“</i>{{ s.cmd }}<i>”</i></div>
            <p>{{ s.desc }}</p>
          </div>
          <span class="slip__tag"><i>→</i>{{ s.tag }}</span>
        </article>
      </div>

      <p class="live__note">
        <span class="live__note-dot" />
        每一次翻页、标注、讲解和投票，都会实时同步到学员端——这不是录屏，而是正在发生的课堂。
      </p>
    </div>

    <div class="live__right">
      <section class="console">
        <header class="console__head">
          <span class="console__title"><i class="console__pulse" />AI 能接管什么</span>
          <span class="console__live">LIVE</span>
        </header>
        <div class="console__rows">
          <div v-for="a in abilities" :key="a.label" class="row">
            <span class="row__led" />
            <span class="row__label">{{ a.label }}</span>
            <span class="row__en">{{ a.en }}</span>
          </div>
        </div>
        <footer class="console__foot">
          <span>通过 MCP 接入</span>
          <span>工具由课堂系统提供</span>
        </footer>
      </section>

      <section class="qpoll">
        <header class="qpoll__head">
          <span class="qpoll__tag"><i />随堂投票</span>
          <span class="qpoll__meta">POLL · MCP</span>
        </header>
        <p class="qpoll__q">在 MCP 架构里，向外提供工具与资源的是哪一方？</p>
        <p class="qpoll__hint">用手机端选出你的答案 · 票数与结果会实时出现</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.live {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1.13fr) minmax(0, 0.87fr);
  gap: 16px;
}

.live__left {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.live__head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 13px;
}

.live__over {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 740;
  letter-spacing: 0.18em;
  color: var(--lc-fg-faint);
  white-space: nowrap;
}

.live__meta {
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 450;
  letter-spacing: 0.02em;
  color: rgba(18, 37, 30, 0.42);
  white-space: nowrap;
}

.slips {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}

.slip {
  position: relative;
  flex: 1 1 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 9px 12px 9px 17px;
  border-radius: 14px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background:
    radial-gradient(62% 130% at 100% 0%, var(--tint), transparent 62%),
    linear-gradient(180deg, rgba(255, 253, 248, 0.97), rgba(250, 247, 240, 0.94));
  box-shadow: 0 8px 20px rgba(18, 37, 30, 0.045);
  overflow: hidden;
}

.slip::before {
  content: '';
  position: absolute;
  inset: 12px auto 12px 0;
  width: 3px;
  border-radius: 0 2px 2px 0;
  background: var(--c);
}

.slip__no {
  flex: none;
  font-family: var(--lc-serif);
  font-size: 25px;
  font-weight: 600;
  font-style: italic;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--ink);
  opacity: 0.88;
}

.slip__main {
  flex: 1 1 auto;
  min-width: 0;
}

.slip__cmd {
  display: flex;
  align-items: baseline;
  font-family: var(--lc-serif);
  font-size: 18.5px;
  font-weight: 620;
  line-height: 1.35;
  letter-spacing: 0.005em;
  color: var(--lc-fg);
  white-space: nowrap;
}

.slip__cmd i {
  font-family: var(--lc-serif);
  font-style: normal;
  font-size: 17px;
  font-weight: 500;
  color: var(--c);
  opacity: 0.9;
}

.slip__cmd i:first-child {
  margin-right: 2px;
}

.slip__cmd i:last-child {
  margin-left: 2px;
}

.slip__main p {
  margin: 3px 0 0;
  font-family: var(--lc-sans);
  font-size: 10.5px;
  font-weight: 420;
  line-height: 1.5;
  color: rgba(18, 37, 30, 0.58);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.slip__tag {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 8px 4px 7px;
  border-radius: 999px;
  background: var(--tint);
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 620;
  letter-spacing: 0.04em;
  line-height: 1.3;
  color: var(--ink);
  white-space: nowrap;
}

.slip__tag i {
  font-family: var(--lc-latin);
  font-style: normal;
  font-size: 8px;
}

.live__note {
  flex: none;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 8px 0 0;
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 430;
  line-height: 1.55;
  color: rgba(18, 37, 30, 0.5);
}

.live__note-dot {
  flex: none;
  width: 5px;
  height: 5px;
  margin-top: 4px;
  border-radius: 50%;
  background: var(--lc-coral);
  box-shadow: 0 0 0 3px rgba(255, 107, 74, 0.13);
}

.live__right {
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 0;
  min-height: 0;
}

.console {
  flex: 1 1 auto;
  min-height: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  padding: 11px 13px 9px;
  border-radius: 16px;
  color: #f6f1e7;
  background:
    radial-gradient(80% 90% at 100% 0%, rgba(255, 107, 74, 0.2), transparent 58%),
    radial-gradient(70% 90% at 0% 100%, rgba(47, 184, 155, 0.12), transparent 58%),
    linear-gradient(145deg, #142a22 0%, #0e201a 100%);
  box-shadow: 0 16px 34px rgba(18, 37, 30, 0.16);
}

.console__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: none;
  padding-bottom: 7px;
  border-bottom: 1px solid rgba(246, 241, 231, 0.1);
}

.console__title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--lc-serif);
  font-size: 15px;
  font-weight: 560;
  line-height: 1.3;
  color: #faf5eb;
  white-space: nowrap;
}

.console__pulse {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--lc-mint);
  box-shadow: 0 0 0 3px rgba(47, 184, 155, 0.18);
  animation: lc-pulse 2.2s ease-in-out infinite;
}

.console__live {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 107, 74, 0.2);
  border: 1px solid rgba(255, 138, 112, 0.4);
  font-family: var(--lc-latin);
  font-size: 7px;
  font-weight: 780;
  letter-spacing: 0.16em;
  line-height: 1.4;
  color: #ffb6a4;
}

.console__rows {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.row {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 24px;
  border-bottom: 1px dashed rgba(246, 241, 231, 0.08);
}

.row:last-child {
  border-bottom: none;
}

.row__led {
  flex: none;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #5fd4bc;
  box-shadow: 0 0 0 3px rgba(47, 184, 155, 0.13);
}

.row__label {
  font-family: var(--lc-sans);
  font-size: 11px;
  font-weight: 480;
  letter-spacing: 0.03em;
  color: rgba(250, 245, 235, 0.86);
}

.row__en {
  margin-left: auto;
  font-family: var(--lc-latin);
  font-size: 7px;
  font-weight: 680;
  letter-spacing: 0.16em;
  color: rgba(246, 241, 231, 0.3);
}

.console__foot {
  flex: none;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba(246, 241, 231, 0.1);
  font-family: var(--lc-sans);
  font-size: 8px;
  font-weight: 430;
  letter-spacing: 0.04em;
  line-height: 1.4;
  color: rgba(246, 241, 231, 0.38);
  white-space: nowrap;
}

.qpoll {
  flex: none;
  box-sizing: border-box;
  padding: 10px 12px 10px;
  border-radius: 14px;
  border: 1px solid rgba(164, 95, 0, 0.22);
  background:
    radial-gradient(80% 120% at 100% 0%, rgba(255, 178, 36, 0.24), transparent 62%),
    #fff4e0;
  box-shadow: 0 8px 20px rgba(164, 95, 0, 0.06);
}

.qpoll__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.qpoll__tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--lc-coral);
  color: #12251e;
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 720;
  letter-spacing: 0.05em;
  line-height: 1.35;
}

.qpoll__tag i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #12251e;
  animation: lc-pulse 2.2s ease-in-out infinite;
}

.qpoll__meta {
  font-family: var(--lc-latin);
  font-size: 7px;
  font-weight: 720;
  letter-spacing: 0.16em;
  color: rgba(164, 95, 0, 0.6);
}

.qpoll__q {
  margin: 7px 0 0;
  font-family: var(--lc-serif);
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.42;
  letter-spacing: 0.005em;
  color: var(--lc-fg);
}

.qpoll__hint {
  margin: 5px 0 0;
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 450;
  line-height: 1.45;
  color: rgba(18, 37, 30, 0.5);
}
</style>
