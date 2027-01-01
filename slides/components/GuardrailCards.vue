<script setup lang="ts">
const guards = [
  {
    no: '01',
    en: 'FACT-CHECK',
    title: '事实核查',
    principle: '先问来源，再信结论',
    desc: '重要结论要有出处；数字、日期与引用交叉验证。模型说得越笃定，越要核对。',
    eg: '引用一个数字前，先找到它的原始出处。',
    check: '来源 · 交叉验证',
    color: '#3B82F6',
    ink: '#2259C9',
    tint: 'rgba(59, 130, 246, 0.1)',
  },
  {
    no: '02',
    en: 'LEAST PRIVILEGE',
    title: '最小权限与确认',
    principle: '只给刚好够用的权限',
    desc: '读不到不需要的数据，改不了不该改的地方；敏感操作先让人确认。',
    eg: '只读就能完成的事，就不申请写入权限。',
    check: '最小授权 · 二次确认',
    color: '#FF6B4A',
    ink: '#C54828',
    tint: 'rgba(255, 107, 74, 0.11)',
  },
  {
    no: '03',
    en: 'OBSERVABILITY',
    title: '可观测与回滚',
    principle: '每一步，都看得见、退得回',
    desc: '留下操作日志与关键中间结果；出错可定位、可暂停、可回滚。',
    eg: '改文件前先备份，出错才退得回去。',
    check: '日志 · 可回滚',
    color: '#2FB89B',
    ink: '#0D7A68',
    tint: 'rgba(47, 184, 155, 0.11)',
  },
]
</script>

<template>
  <div class="guards">
    <div class="guards__grid">
      <article
        v-for="(g, i) in guards"
        :key="g.no"
        class="guard"
        :style="{ '--c': g.color, '--ink': g.ink, '--tint': g.tint }"
      >
        <span class="guard__stripe" aria-hidden="true" />

        <header class="guard__head">
          <div class="guard__id">
            <span class="guard__no">{{ g.no }}</span>
            <span class="guard__en">{{ g.en }}</span>
          </div>
          <span class="guard__icon" aria-hidden="true">
            <svg v-if="i === 0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="10.6" cy="10.6" r="6.5" />
              <path d="M15.4 15.4 21 21" />
              <path d="M7.9 10.8 9.7 12.6 13 9.2" />
            </svg>
            <svg v-else-if="i === 1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <rect x="4.8" y="10.4" width="14.4" height="9.6" rx="2.6" />
              <path d="M8.4 10.4V8a3.6 3.6 0 0 1 7.2 0v2.4" />
              <circle cx="12" cy="15" r="1.25" fill="currentColor" stroke="none" />
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4.3 12.1a7.8 7.8 0 1 0 2.3-5.5" />
              <path d="M4.1 4.2v4.2h4.2" />
              <path d="M12 8.2v4.3l2.9 1.7" />
            </svg>
          </span>
        </header>

        <h3>{{ g.title }}</h3>
        <p class="guard__principle">{{ g.principle }}</p>
        <p class="guard__desc">{{ g.desc }}</p>
        <div class="guard__eg"><span>比如</span>{{ g.eg }}</div>

        <div class="guard__check"><i>✓</i>{{ g.check }}</div>
      </article>
    </div>

    <div class="statement">
      <p><span>“</span>能力越强，越要把最终决定权，留在清晰的位置。</p>
      <span class="statement__pill"><i />HUMAN IN THE LOOP · 人在回路</span>
    </div>
  </div>
</template>

<style scoped>
.guards {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.guards__grid {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 15px;
}

.guard {
  position: relative;
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 14px 15px 12px 21px;
  border-radius: 16px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background:
    radial-gradient(86% 60% at 100% 0%, var(--tint), transparent 68%),
    linear-gradient(180deg, rgba(255, 253, 248, 0.98), rgba(250, 247, 240, 0.95));
  box-shadow: 0 12px 28px rgba(18, 37, 30, 0.055);
}

.guard__stripe {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 7px;
  background: repeating-linear-gradient(
    -45deg,
    var(--c) 0 4px,
    transparent 4px 8px
  );
  opacity: 0.72;
}

.guard__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.guard__id {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  padding-top: 2px;
}

.guard__no {
  font-family: var(--lc-serif);
  font-size: 26px;
  font-weight: 600;
  font-style: italic;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--ink);
  opacity: 0.9;
}

.guard__en {
  font-family: var(--lc-latin);
  font-size: 7px;
  font-weight: 760;
  letter-spacing: 0.17em;
  line-height: 1.3;
  color: var(--ink);
  opacity: 0.78;
  white-space: nowrap;
}

.guard__icon {
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--tint);
  color: var(--ink);
  box-shadow: inset 0 0 0 1px rgba(18, 37, 30, 0.05);
}

.guard__icon svg {
  width: 20px;
  height: 20px;
}

.guard h3 {
  margin: 11px 0 0;
  font-family: var(--lc-serif);
  font-size: 22px;
  font-weight: 630;
  line-height: 1.25;
  letter-spacing: 0.005em;
  color: var(--lc-fg);
  white-space: nowrap;
}

.guard__principle {
  margin: 8px 0 0;
  font-family: var(--lc-sans);
  font-size: 12.5px;
  font-weight: 620;
  line-height: 1.5;
  letter-spacing: 0.02em;
  color: var(--ink);
}

.guard__desc {
  margin: 6px 0 0;
  font-family: var(--lc-sans);
  font-size: 11.8px;
  font-weight: 420;
  line-height: 1.72;
  color: rgba(18, 37, 30, 0.62);
}

.guard__eg {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin-top: 9px;
  padding: 6px 8px;
  border-radius: 9px;
  border: 1px dashed rgba(18, 37, 30, 0.12);
  background: rgba(18, 37, 30, 0.028);
  font-family: var(--lc-sans);
  font-size: 10px;
  font-weight: 430;
  line-height: 1.55;
  color: rgba(18, 37, 30, 0.6);
}

.guard__eg span {
  flex: none;
  margin-top: 1px;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--tint);
  font-size: 8px;
  font-weight: 620;
  letter-spacing: 0.04em;
  color: var(--ink);
}

.guard__check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  margin-top: auto;
  padding: 4px 9px 5px 7px;
  border-radius: 8px;
  background: var(--tint);
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 570;
  letter-spacing: 0.03em;
  line-height: 1.35;
  color: var(--ink);
  white-space: nowrap;
}

.guard__check i {
  font-family: var(--lc-latin);
  font-style: normal;
  font-size: 9px;
  font-weight: 700;
}

.statement {
  flex: none;
  box-sizing: border-box;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 0 13px 0 14px;
  border-radius: 12px;
  color: #f6f1e7;
  background:
    radial-gradient(70% 180% at 100% 0%, rgba(255, 178, 36, 0.16), transparent 62%),
    linear-gradient(120deg, #142a22, #0e201a);
}

.statement p {
  display: flex;
  align-items: baseline;
  gap: 2px;
  margin: 0;
  font-family: var(--lc-serif);
  font-size: 13.5px;
  font-weight: 540;
  letter-spacing: 0.03em;
  line-height: 1.3;
  color: rgba(250, 245, 235, 0.93);
  white-space: nowrap;
}

.statement p span {
  font-family: var(--lc-serif);
  font-size: 20px;
  line-height: 1;
  color: var(--lc-amber);
}

.statement__pill {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid rgba(255, 178, 36, 0.3);
  background: rgba(255, 178, 36, 0.08);
  font-family: var(--lc-latin);
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.14em;
  line-height: 1.3;
  color: rgba(255, 198, 90, 0.9);
  white-space: nowrap;
}

.statement__pill i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--lc-amber);
  animation: lc-pulse 2.2s ease-in-out infinite;
}
</style>
