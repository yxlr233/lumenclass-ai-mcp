<script setup lang="ts">
const myths = [
  {
    no: '01',
    say: '它说得这么顺，一定像人一样在思考。',
    fact: '会预测 ≠ 像人思考',
    sub: '它做的是受上下文约束的概率计算，不是有意图的人。',
    color: '#FF6B4A',
    ink: '#C54828',
  },
  {
    no: '02',
    say: '参数越大，模型就一定越强。',
    fact: '参数不是唯一',
    sub: '数据质量、训练方法与上下文同样决定表现。',
    color: '#FFB224',
    ink: '#9A5A00',
  },
  {
    no: '03',
    say: 'Agent 越自主越好，最好别让人管。',
    fact: 'Agent 不是越自主越好',
    sub: '自主性要与可控性平衡：边界清晰、可验证、可回滚。',
    color: '#2FB89B',
    ink: '#0D7A68',
  },
]
</script>

<template>
  <div class="myths">
    <article
      v-for="m in myths"
      :key="m.no"
      class="myth"
      :style="{ '--c': m.color, '--ink': m.ink }"
    >
      <div class="myth__no">{{ m.no }}</div>

      <div class="myth__say">
        <span class="myth__tag myth__tag--myth"><i>×</i>误解</span>
        <p>“{{ m.say }}”</p>
      </div>

      <div class="myth__arrow" aria-hidden="true">→</div>

      <div class="myth__fact">
        <span class="myth__tag myth__tag--fact"><i>✓</i>事实</span>
        <div class="myth__fact-body">
          <strong>{{ m.fact }}</strong>
          <p>{{ m.sub }}</p>
        </div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.myths {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.myth {
  flex: 1 1 0;
  min-height: 0;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: 54px minmax(0, 1.06fr) 34px minmax(0, 1.28fr);
  align-items: center;
  gap: 9px;
  padding: 9px 11px 9px 12px;
  border-radius: 15px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background:
    radial-gradient(60% 120% at 0% 50%, rgba(255, 178, 36, 0.06), transparent 62%),
    linear-gradient(180deg, rgba(255, 253, 248, 0.97), rgba(250, 247, 240, 0.94));
  box-shadow: 0 10px 24px rgba(18, 37, 30, 0.045);
}

.myth__no {
  font-family: var(--lc-serif);
  font-size: 30px;
  font-weight: 600;
  font-style: italic;
  line-height: 1;
  letter-spacing: -0.02em;
  color: rgba(18, 37, 30, 0.26);
  text-align: center;
}

.myth__say {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-left: 4px;
}

.myth__tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  padding: 2px 7px 2px 5px;
  border-radius: 999px;
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 680;
  letter-spacing: 0.06em;
  line-height: 1.4;
  white-space: nowrap;
}

.myth__tag i {
  font-family: var(--lc-latin);
  font-style: normal;
  font-size: 8px;
  font-weight: 760;
  line-height: 1;
}

.myth__tag--myth {
  background: rgba(255, 107, 74, 0.12);
  color: var(--lc-coral-text);
}

.myth__tag--fact {
  background: rgba(47, 184, 155, 0.14);
  color: var(--lc-mint-text);
}

.myth__say p {
  margin: 0;
  font-family: var(--lc-serif);
  font-size: 15.5px;
  font-weight: 520;
  line-height: 1.5;
  letter-spacing: 0.005em;
  color: rgba(18, 37, 30, 0.78);
}

.myth__arrow {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(18, 37, 30, 0.055);
  color: rgba(18, 37, 30, 0.42);
  font-family: var(--lc-latin);
  font-size: 12px;
  line-height: 1;
}

.myth__fact {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 100%;
  padding: 7px 11px 7px 10px;
  border-radius: 11px;
  border-left: 2.5px solid var(--c);
  background:
    radial-gradient(70% 120% at 100% 0%, rgba(47, 184, 155, 0.1), transparent 62%),
    rgba(47, 184, 155, 0.055);
}

.myth__fact > .myth__tag {
  flex: none;
  align-self: flex-start;
  margin-top: 1px;
}

.myth__fact-body {
  flex: 1 1 auto;
  min-width: 0;
}

.myth__fact-body strong {
  display: block;
  font-family: var(--lc-serif);
  font-size: 16px;
  font-weight: 650;
  line-height: 1.35;
  letter-spacing: 0.005em;
  color: var(--lc-fg);
  white-space: nowrap;
}

.myth__fact-body p {
  margin: 2px 0 0;
  font-family: var(--lc-sans);
  font-size: 10.2px;
  font-weight: 430;
  line-height: 1.5;
  color: rgba(18, 37, 30, 0.6);
}
</style>
