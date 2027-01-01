<script setup lang="ts">
const steps = [
  { no: '01', title: '读上文', desc: '把已经出现的 token 当作输入。', color: '#9A5A00' },
  { no: '02', title: '算概率', desc: '为词表里每个候选 token 打分。', color: '#C54828' },
  { no: '03', title: '采样', desc: '按概率选一个，不一定选最高分。', color: '#0D7A68' },
  { no: '04', title: '接回去', desc: '把它接到末尾，回到第 01 步。', color: '#2259C9' },
]

const candidates = [
  { label: '累', pct: 62, tone: 'hot' },
  { label: '困', pct: 18, tone: 'mint' },
  { label: '饿', pct: 9, tone: 'dim' },
  { label: '想', pct: 5, tone: 'dim' },
  { label: '其他', pct: 6, tone: 'dim' },
]
</script>

<template>
  <div class="nt">
    <div class="nt__left">
      <div class="nt__formula">
        <span class="nt__overline">ONE TOKEN AT A TIME</span>
        <div class="nt__formula-main">P(<em>next</em> | context)</div>
        <p>每一步，都为整个词表上的候选 token 计算概率。</p>
      </div>

      <div class="nt__steps">
        <div v-for="(s, i) in steps" :key="s.no" class="nt-step">
          <div class="nt-step__rail">
            <span class="nt-step__num" :style="{ '--c': s.color }">{{ s.no }}</span>
            <span v-if="i < steps.length - 1" class="nt-step__conn" />
          </div>
          <div class="nt-step__body">
            <strong>{{ s.title }}</strong>
            <p>{{ s.desc }}</p>
          </div>
        </div>
      </div>

      <div class="nt__loop"><span>↺</span> 重复，直到回答写完</div>
    </div>

    <section class="nt__card">
      <header class="nt-card__top">
        <span class="nt-card__cap">NEXT-TOKEN PREDICTION</span>
        <span class="nt-card__pill">每轮 · 1 个 token</span>
      </header>

      <div class="nt-card__context">
        <span class="nt-card__label">上文</span>
        <p>小猫没有跳到桌子上，因为它太<span class="nt-card__caret">▍</span></p>
      </div>

      <div class="nt-card__dist">
        <div class="nt-card__dist-head">
          <span>下一个 token 的概率分布</span>
          <span>示意分布</span>
        </div>
        <div v-for="c in candidates" :key="c.label" class="nt-bar" :class="`is-${c.tone}`">
          <span class="nt-bar__label">{{ c.label }}</span>
          <span class="nt-bar__track"><i :style="{ width: `${c.pct}%` }" /></span>
          <span class="nt-bar__pct">{{ c.pct }}<small>%</small></span>
        </div>
      </div>

      <div class="nt-result">
        <div class="nt-result__left">
          <span>采样结果</span>
          <b>累</b>
        </div>
        <div class="nt-result__right">
          <span>接回上文</span>
          <strong>…因为它太<em>累</em></strong>
        </div>
        <span class="nt-result__next">下一轮 →</span>
      </div>

      <p class="nt-card__note">
        采样有随机性：高概率更常被选中，但不一定总是最高分。
      </p>
    </section>
  </div>
</template>

<style scoped>
.nt {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: 0.62fr 1fr;
  gap: 18px;
}

.nt__left {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding-top: 2px;
}

.nt__overline {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 740;
  letter-spacing: 0.19em;
  color: var(--lc-fg-faint);
}

.nt__formula-main {
  margin-top: 5px;
  font-family: var(--lc-serif);
  font-size: 28px;
  font-weight: 560;
  line-height: 1.2;
  letter-spacing: -0.015em;
  color: var(--lc-fg);
  white-space: nowrap;
}

.nt__formula-main em {
  font-style: italic;
  color: var(--lc-coral-text);
  font-weight: 560;
}

.nt__formula p {
  margin: 7px 0 0;
  max-width: 260px;
  font-family: var(--lc-sans);
  font-size: 11.5px;
  font-weight: 430;
  line-height: 1.6;
  color: var(--lc-fg-soft);
}

.nt__steps {
  margin-top: 13px;
}

.nt-step {
  display: flex;
  align-items: stretch;
  gap: 10px;
}

.nt-step__rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  align-self: stretch;
  width: 25px;
  flex: none;
}

.nt-step__num {
  width: 25px;
  height: 25px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  flex: none;
  border: 1px solid var(--c);
  background: #fffaf1;
  color: var(--c);
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 760;
  letter-spacing: 0.02em;
  line-height: 1;
}

.nt-step__conn {
  width: 1px;
  flex: 1 1 auto;
  min-height: 12px;
  margin: 3px 0;
  background: linear-gradient(180deg, rgba(18, 37, 30, 0.16), rgba(18, 37, 30, 0.04));
}

.nt-step__body {
  flex: 1 1 auto;
  min-width: 0;
  padding-bottom: 10px;
}

.nt-step__body strong {
  display: block;
  font-family: var(--lc-sans);
  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.35;
  letter-spacing: 0.02em;
  color: var(--lc-fg);
}

.nt-step__body p {
  margin: 2px 0 0;
  font-family: var(--lc-sans);
  font-size: 11px;
  font-weight: 420;
  line-height: 1.55;
  color: var(--lc-fg-soft);
}

.nt__loop {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  margin-top: auto;
  padding: 4px 10px 5px;
  border-radius: 999px;
  background: rgba(18, 37, 30, 0.055);
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 520;
  letter-spacing: 0.05em;
  color: rgba(18, 37, 30, 0.65);
  white-space: nowrap;
}

.nt__loop span {
  color: var(--lc-coral-text);
  font-family: var(--lc-latin);
  font-size: 12px;
  line-height: 1;
}

.nt__card {
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 13px 17px 11px;
  border-radius: 18px;
  color: #f6f1e7;
  background:
    radial-gradient(72% 90% at 100% 0%, rgba(255, 178, 36, 0.15), transparent 55%),
    radial-gradient(80% 100% at 0% 100%, rgba(47, 184, 155, 0.13), transparent 58%),
    linear-gradient(145deg, #142a22 0%, #0e201a 100%);
  box-shadow: 0 18px 40px rgba(18, 37, 30, 0.18);
}

.nt-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.nt-card__cap {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 740;
  letter-spacing: 0.2em;
  color: rgba(246, 241, 231, 0.42);
}

.nt-card__pill {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(246, 241, 231, 0.14);
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 500;
  letter-spacing: 0.06em;
  line-height: 1.35;
  color: rgba(246, 241, 231, 0.64);
  white-space: nowrap;
}

.nt-card__context {
  margin-top: 9px;
}

.nt-card__label {
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 520;
  letter-spacing: 0.14em;
  color: rgba(246, 241, 231, 0.42);
}

.nt-card__context p {
  margin: 3px 0 0;
  font-family: var(--lc-serif);
  font-size: 20px;
  font-weight: 500;
  line-height: 1.35;
  letter-spacing: 0.02em;
  color: #faf5eb;
}

.nt-card__caret {
  display: inline-block;
  margin-left: 3px;
  color: var(--lc-amber);
  font-family: var(--lc-latin);
  font-size: 16px;
  animation: lc-caret 1.15s steps(1) infinite;
}

.nt-card__dist {
  margin-top: 11px;
  padding-top: 9px;
  border-top: 1px solid rgba(246, 241, 231, 0.1);
}

.nt-card__dist-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: rgba(246, 241, 231, 0.45);
}

.nt-card__dist-head span:last-child {
  font-family: var(--lc-latin);
  font-size: 7.5px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(246, 241, 231, 0.3);
}

.nt-bar {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 9px;
  height: 24px;
}

.nt-bar__label {
  font-family: var(--lc-serif);
  font-size: 14px;
  font-weight: 560;
  line-height: 1;
  color: rgba(246, 241, 231, 0.86);
  white-space: nowrap;
}

.nt-bar.is-hot .nt-bar__label {
  color: #ffd58a;
  font-weight: 650;
}

.nt-bar__track {
  position: relative;
  display: block;
  height: 8px;
  border-radius: 999px;
  background: rgba(246, 241, 231, 0.08);
  overflow: hidden;
}

.nt-bar__track i {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  display: block;
  border-radius: 999px;
  background: rgba(246, 241, 231, 0.28);
}

.nt-bar.is-hot .nt-bar__track i {
  background: linear-gradient(90deg, #ffb224 0%, #ff8a3d 55%, #ff6b4a 100%);
  box-shadow: 0 0 18px rgba(255, 150, 60, 0.38);
}

.nt-bar.is-mint .nt-bar__track i {
  background: linear-gradient(90deg, #2fb89b, #5fd4bc);
}

.nt-bar__pct {
  text-align: right;
  font-family: var(--lc-latin);
  font-size: 12px;
  font-weight: 640;
  line-height: 1;
  color: rgba(246, 241, 231, 0.66);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.nt-bar.is-hot .nt-bar__pct {
  color: #ffd58a;
  font-size: 13.5px;
  font-weight: 720;
}

.nt-bar__pct small {
  margin-left: 1px;
  font-size: 8px;
  font-weight: 600;
  opacity: 0.62;
}

.nt-result {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  padding: 7px 10px;
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.055);
  border: 1px solid rgba(246, 241, 231, 0.09);
}

.nt-result__left {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
}

.nt-result__left span {
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 520;
  letter-spacing: 0.05em;
  color: rgba(246, 241, 231, 0.45);
  white-space: nowrap;
}

.nt-result__left b {
  width: 25px;
  height: 25px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #ffb224, #ff6b4a);
  color: #12251e;
  font-family: var(--lc-serif);
  font-size: 15px;
  font-weight: 700;
  line-height: 1;
}

.nt-result__right {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  padding-left: 10px;
  border-left: 1px solid rgba(246, 241, 231, 0.11);
}

.nt-result__right span {
  flex: none;
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 520;
  letter-spacing: 0.05em;
  color: rgba(246, 241, 231, 0.45);
  white-space: nowrap;
}

.nt-result__right strong {
  font-family: var(--lc-serif);
  font-size: 12.5px;
  font-weight: 520;
  color: rgba(246, 241, 231, 0.9);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nt-result__right em {
  font-style: normal;
  color: var(--lc-amber);
  font-weight: 650;
}

.nt-result__next {
  margin-left: auto;
  flex: none;
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 680;
  letter-spacing: 0.08em;
  color: rgba(246, 241, 231, 0.4);
  white-space: nowrap;
}

.nt-card__note {
  margin: auto 0 0;
  padding-top: 8px;
  font-family: var(--lc-sans);
  font-size: 9.5px;
  font-weight: 420;
  line-height: 1.5;
  color: rgba(246, 241, 231, 0.44);
}
</style>
