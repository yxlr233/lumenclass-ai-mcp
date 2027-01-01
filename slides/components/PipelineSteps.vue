<script setup lang="ts">
const stages = [
  {
    no: '01',
    en: 'PRE-TRAINING',
    cn: '预训练',
    metaphor: '读万卷书',
    desc: '在海量文本中预测下一个词，把语言规律与知识装进参数。',
    signal: '海量文本 → 预测下一个词',
    outcome: '得到：语言规律与知识',
    color: '#FF6B4A',
    ink: '#C54828',
    tint: 'rgba(255, 107, 74, 0.12)',
    height: 252,
  },
  {
    no: '02',
    en: 'SUPERVISED FINE-TUNING',
    cn: '监督微调',
    metaphor: '看示范',
    desc: '用「指令—回答」示例，学会听懂要求、按格式完成任务。',
    signal: '指令 + 示范 → 模仿作答',
    outcome: '学会：听指令，完成任务',
    color: '#FFB224',
    ink: '#9A5A00',
    tint: 'rgba(255, 178, 36, 0.16)',
    height: 286,
  },
  {
    no: '03',
    en: 'PREFERENCE ALIGNMENT',
    cn: '偏好对齐',
    metaphor: '学分寸',
    desc: '用人类对回答的比较与反馈，鼓励更有用、更诚实、更安全的回答。',
    signal: '偏好比较 → 更有用、更诚实、更安全',
    outcome: '学会：有用、诚实、有边界',
    color: '#2FB89B',
    ink: '#0D7A68',
    tint: 'rgba(47, 184, 155, 0.12)',
    height: 320,
  },
]
</script>

<template>
  <div class="pipe">
    <div class="pipe__head">
      <span class="pipe__over">TRAINING PIPELINE · 训练三阶段</span>
      <span class="pipe__journey">
        <i class="is-coral" />会接话
        <b>→</b>
        <i class="is-amber" />会帮忙
        <b>→</b>
        <i class="is-mint" />值得托付
      </span>
    </div>

    <div class="pipe__cards">
      <div
        v-for="(s, i) in stages"
        :key="s.no"
        class="pipe__col"
        :style="{ height: `${s.height}px` }"
      >
        <article
          class="stage"
          :style="{ '--c': s.color, '--ink': s.ink, '--tint': s.tint }"
        >
          <header class="stage__head">
            <span class="stage__no">{{ s.no }}</span>
            <div class="stage__names">
              <span class="stage__en">{{ s.en }}</span>
              <h3>{{ s.cn }}</h3>
            </div>
            <span class="stage__icon" aria-hidden="true">
              <svg v-if="i === 0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 6.5C9.8 5.1 7.2 4.6 4 5.4v12.3c3.2-.8 5.8-.3 8 1.1 2.2-1.4 4.8-1.9 8-1.1V5.4c-3.2-.8-5.8-.3-8 1.1Z" />
                <path d="M12 6.5v12.3" />
              </svg>
              <svg v-else-if="i === 1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3.2" y="4.2" width="17.6" height="13.2" rx="3.6" />
                <path d="M7 8.6h6.2M7 12.4h10" />
                <path d="M8.2 20.2l2-2.8M15.8 20.2l-2-2.8" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 3.2l7.2 2.9v6c0 4.2-2.9 7.2-7.2 9-4.3-1.8-7.2-4.8-7.2-9v-6L12 3.2Z" />
                <path d="M8.7 12.1l2.2 2.2 4.4-4.5" />
              </svg>
            </span>
          </header>

          <div class="stage__metaphor">
            <span>像</span>
            <strong>{{ s.metaphor }}</strong>
          </div>

          <p class="stage__desc">{{ s.desc }}</p>
          <div class="stage__signal">
            <span>训练信号</span>
            <p>{{ s.signal }}</p>
          </div>

          <div class="stage__outcome">
            <i>→</i>{{ s.outcome }}
          </div>
        </article>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pipe {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.pipe__head {
  flex: none;
  height: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.pipe__over {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 740;
  letter-spacing: 0.19em;
  color: var(--lc-fg-faint);
}

.pipe__journey {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 520;
  letter-spacing: 0.06em;
  line-height: 1;
  color: rgba(18, 37, 30, 0.58);
  white-space: nowrap;
}

.pipe__journey i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
}

.pipe__journey .is-coral {
  background: var(--lc-coral);
}

.pipe__journey .is-amber {
  background: var(--lc-amber);
}

.pipe__journey .is-mint {
  background: var(--lc-mint);
}

.pipe__journey b {
  font-family: var(--lc-latin);
  font-weight: 500;
  font-size: 9px;
  color: rgba(18, 37, 30, 0.32);
}

.pipe__cards {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  align-items: flex-end;
  gap: 17px;
}

.pipe__col {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
}

.pipe__col:not(:first-child)::before {
  content: '→';
  position: absolute;
  left: -17px;
  top: 46%;
  z-index: 3;
  width: 17px;
  height: 17px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #f8f4ec;
  box-shadow: 0 0 0 1px rgba(18, 37, 30, 0.12);
  font-family: var(--lc-latin);
  font-size: 9px;
  line-height: 1;
  color: rgba(18, 37, 30, 0.55);
}

.stage {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 15px 16px 14px;
  border-radius: 16px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background:
    radial-gradient(88% 65% at 100% 0%, var(--tint), transparent 66%),
    linear-gradient(180deg, rgba(255, 253, 248, 0.98), rgba(250, 247, 240, 0.95));
  box-shadow: 0 12px 28px rgba(18, 37, 30, 0.055);
}

.stage::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 3px;
  background: linear-gradient(90deg, var(--c), color-mix(in srgb, var(--c) 35%, transparent));
}

.stage__head {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.stage__no {
  flex: none;
  font-family: var(--lc-serif);
  font-size: 27px;
  font-weight: 600;
  font-style: italic;
  line-height: 1;
  letter-spacing: -0.02em;
  color: var(--ink);
  opacity: 0.9;
}

.stage__names {
  flex: 1 1 auto;
  min-width: 0;
  padding-top: 1px;
}

.stage__en {
  display: block;
  font-family: var(--lc-latin);
  font-size: 6.8px;
  font-weight: 760;
  letter-spacing: 0.16em;
  line-height: 1.3;
  color: var(--ink);
  opacity: 0.78;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stage__names h3 {
  margin: 3px 0 0;
  font-family: var(--lc-serif);
  font-size: 19px;
  font-weight: 620;
  line-height: 1.2;
  letter-spacing: 0.01em;
  color: var(--lc-fg);
  white-space: nowrap;
}

.stage__icon {
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--tint);
  color: var(--ink);
  box-shadow: inset 0 0 0 1px rgba(18, 37, 30, 0.05);
}

.stage__icon svg {
  width: 19px;
  height: 19px;
}

.stage__metaphor {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-top: 12px;
  white-space: nowrap;
}

.stage__metaphor span {
  font-family: var(--lc-sans);
  font-size: 10px;
  font-weight: 540;
  letter-spacing: 0.08em;
  color: rgba(18, 37, 30, 0.44);
}

.stage__metaphor strong {
  font-family: var(--lc-serif);
  font-size: 24px;
  font-weight: 630;
  line-height: 1.25;
  letter-spacing: 0.015em;
  color: var(--lc-fg);
}

.stage__desc {
  margin: 8px 0 0;
  font-family: var(--lc-sans);
  font-size: 12px;
  font-weight: 430;
  line-height: 1.72;
  color: rgba(18, 37, 30, 0.64);
}

.stage__signal {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 9px;
  padding: 5px 7px;
  border-radius: 9px;
  border: 1px dashed rgba(18, 37, 30, 0.12);
  background: rgba(18, 37, 30, 0.028);
  white-space: nowrap;
}

.stage__signal > span {
  flex: none;
  padding: 2px 5px;
  border-radius: 4px;
  background: var(--tint);
  font-family: var(--lc-sans);
  font-size: 8px;
  font-weight: 620;
  letter-spacing: 0.04em;
  line-height: 1.4;
  color: var(--ink);
}

.stage__signal p {
  margin: 0;
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 450;
  line-height: 1.45;
  color: rgba(18, 37, 30, 0.62);
  overflow: hidden;
  text-overflow: ellipsis;
}

.stage__outcome {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  align-self: flex-start;
  margin-top: auto;
  padding: 4px 8px 5px;
  border-radius: 8px;
  background: var(--tint);
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 560;
  letter-spacing: 0.02em;
  line-height: 1.35;
  color: var(--ink);
  white-space: nowrap;
}

.stage__outcome i {
  font-family: var(--lc-latin);
  font-style: normal;
  font-weight: 650;
  font-size: 9px;
}
</style>
