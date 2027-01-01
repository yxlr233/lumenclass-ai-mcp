<script setup lang="ts">
const tools = ['读取课堂状态', '读取当前页', '翻到指定页', '添加标注', '发起投票', '实时讲解']
</script>

<template>
  <div class="mcp">
    <section class="left">
      <span class="left__over">THE INTERFACE PROBLEM</span>

      <div class="left__block">
        <div class="left__label"><span>各自为战</span><em>BEFORE</em></div>
        <div class="left__math is-old">N <i>×</i> M</div>
        <p>每个 AI × 每个工具，都要单独写一套适配。</p>
      </div>

      <div class="left__switch">
        <span class="left__switch-line" />
        <span class="left__switch-pill"><i>↓</i> 统一协议</span>
        <span class="left__switch-line" />
      </div>

      <div class="left__block">
        <div class="left__label"><span>插上就能用</span><em>WITH MCP</em></div>
        <div class="left__math is-new">N <i>+</i> M</div>
        <p>每个 AI 接一次，每个工具做一次；谁都能连。</p>
      </div>

      <div class="left__foot">
        <svg viewBox="0 0 34 16" width="34" height="16" fill="none" aria-hidden="true">
          <rect x="0.8" y="4.2" width="23" height="7.6" rx="3.8" stroke="rgba(246,241,231,0.5)" stroke-width="1.1" />
          <rect x="6" y="2.4" width="13" height="11.2" rx="5.6" fill="#FFB224" />
          <path d="M11 8h11" stroke="#FFB224" stroke-width="1.6" stroke-linecap="round" />
        </svg>
        <span><strong>AI 世界的 USB-C</strong>：一个接口，连接很多设备。</span>
      </div>
    </section>

    <div class="right">
      <section class="arch">
        <header class="arch__head">
          <span class="arch__over">HOW IT CONNECTS</span>
          <span class="arch__full">MCP = Model Context Protocol · 模型上下文协议</span>
        </header>

        <div class="arch__diagram">
          <div class="box box--host">
            <div class="box__tag"><i class="is-coral" />HOST <span>宿主应用</span></div>
            <div class="box__app"><span class="box__app-mark" />AI 应用 / 大模型</div>
            <div class="box__client">
              <span class="box__client-tag">MCP CLIENT</span>
              <strong>连接器</strong>
            </div>
            <p>内置连接器，负责发现与调用工具</p>
          </div>

          <div class="arch__link" aria-hidden="true">
            <span class="arch__link-line" />
            <span class="arch__link-label">MCP</span>
            <span class="arch__link-sub">统一接口</span>
          </div>

          <div class="box box--server">
            <div class="box__tag"><i class="is-mint" />MCP SERVER <span>服务端</span></div>
            <div class="box__items">
              <span><b>Tools</b><em>工具</em></span>
              <span><b>Resources</b><em>资源</em></span>
              <span><b>Prompts</b><em>提示词</em></span>
            </div>
            <p>工具方实现一次，对外开放能力</p>
          </div>
        </div>

        <p class="arch__note">
          Host 里的 <strong>Client</strong> 负责连接；<strong>Server</strong> 把能力暴露给任何支持 MCP 的客户端。
        </p>
      </section>

      <section class="tools">
        <header class="tools__head">
          <span class="tools__over">THIS CLASSROOM · 本系统的 MCP Server</span>
          <span class="tools__hint">工具示例</span>
        </header>
        <div class="tools__chips">
          <span v-for="(t, i) in tools" :key="t"><i>{{ ['01', '02', '03', '04', '05', '06'][i] }}</i>{{ t }}</span>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.mcp {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: 318px minmax(0, 1fr);
  gap: 16px;
}

.left {
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 14px 16px 13px;
  border-radius: 18px;
  color: #f6f1e7;
  background:
    radial-gradient(85% 75% at 100% 0%, rgba(255, 107, 74, 0.23), transparent 58%),
    radial-gradient(85% 85% at 0% 100%, rgba(47, 184, 155, 0.14), transparent 60%),
    linear-gradient(145deg, #142a22 0%, #0e201a 100%);
  box-shadow: 0 18px 40px rgba(18, 37, 30, 0.17);
}

.left__over {
  font-family: var(--lc-latin);
  font-size: 7.5px;
  font-weight: 740;
  letter-spacing: 0.2em;
  color: rgba(246, 241, 231, 0.42);
}

.left__block {
  margin-top: 12px;
}

.left__label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.left__label span {
  font-family: var(--lc-sans);
  font-size: 10.5px;
  font-weight: 560;
  letter-spacing: 0.12em;
  color: rgba(246, 241, 231, 0.68);
}

.left__label em {
  font-family: var(--lc-latin);
  font-style: normal;
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: rgba(246, 241, 231, 0.32);
}

.left__math {
  margin-top: 1px;
  font-family: var(--lc-serif);
  font-size: 49px;
  font-weight: 560;
  font-style: italic;
  line-height: 1.08;
  letter-spacing: -0.02em;
  color: #faf5eb;
  white-space: nowrap;
}

.left__math i {
  font-style: normal;
  font-weight: 500;
  font-size: 34px;
  vertical-align: 3px;
  margin: 0 4px;
}

.left__math.is-old {
  color: rgba(246, 241, 231, 0.46);
  text-decoration: line-through;
  text-decoration-color: rgba(255, 107, 74, 0.8);
  text-decoration-thickness: 2px;
}

.left__math.is-old i {
  color: var(--lc-coral);
  text-decoration: none;
}

.left__math.is-new {
  color: #faf5eb;
}

.left__math.is-new i {
  color: var(--lc-mint);
}

.left__math.is-new::after {
  content: '';
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-left: 8px;
  border-radius: 50%;
  background: var(--lc-mint);
  box-shadow: 0 0 0 4px rgba(47, 184, 155, 0.18);
  vertical-align: 10px;
}

.left__block p {
  margin: 4px 0 0;
  font-family: var(--lc-sans);
  font-size: 10.8px;
  font-weight: 420;
  line-height: 1.62;
  color: rgba(246, 241, 231, 0.62);
}

.left__switch {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 10px 0 0;
}

.left__switch-line {
  flex: 1 1 auto;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(246, 241, 231, 0.16), transparent);
}

.left__switch-pill {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(246, 241, 231, 0.14);
  font-family: var(--lc-sans);
  font-size: 8px;
  font-weight: 520;
  letter-spacing: 0.1em;
  color: rgba(246, 241, 231, 0.55);
}

.left__switch-pill i {
  font-style: normal;
  font-family: var(--lc-latin);
  color: var(--lc-amber);
  font-size: 9px;
}

.left__foot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid rgba(246, 241, 231, 0.12);
  font-family: var(--lc-sans);
  font-size: 9.8px;
  font-weight: 420;
  line-height: 1.5;
  color: rgba(246, 241, 231, 0.55);
}

.left__foot svg {
  flex: none;
}

.left__foot strong {
  font-weight: 600;
  color: var(--lc-amber);
}

.right {
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.arch {
  flex: 1 1 auto;
  min-height: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  padding: 11px 14px 9px;
  border-radius: 16px;
  border: 1px solid rgba(18, 37, 30, 0.1);
  background:
    radial-gradient(70% 90% at 100% 0%, rgba(47, 184, 155, 0.09), transparent 62%),
    var(--lc-surface-2);
  box-shadow: 0 12px 28px rgba(18, 37, 30, 0.05);
}

.arch__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex: none;
}

.arch__over {
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 740;
  letter-spacing: 0.18em;
  color: var(--lc-fg-faint);
  white-space: nowrap;
}

.arch__full {
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 470;
  letter-spacing: 0.03em;
  color: rgba(18, 37, 30, 0.48);
  white-space: nowrap;
}

.arch__diagram {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 62px minmax(0, 1fr);
  align-items: stretch;
  gap: 0;
  margin-top: 8px;
}

.box {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 9px 10px 8px;
  border-radius: 13px;
  border: 1px solid rgba(18, 37, 30, 0.12);
  background: rgba(255, 253, 248, 0.85);
}

.box--host {
  box-shadow: inset 0 3px 0 rgba(255, 107, 74, 0.75);
}

.box--server {
  box-shadow: inset 0 3px 0 rgba(47, 184, 155, 0.8);
}

.box__tag {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: var(--lc-latin);
  font-size: 8px;
  font-weight: 760;
  letter-spacing: 0.12em;
  line-height: 1.3;
  color: var(--lc-fg);
  white-space: nowrap;
}

.box__tag i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  flex: none;
}

.box__tag i.is-coral {
  background: var(--lc-coral);
}

.box__tag i.is-mint {
  background: var(--lc-mint);
}

.box__tag span {
  font-family: var(--lc-sans);
  font-size: 8.5px;
  font-weight: 480;
  letter-spacing: 0.08em;
  color: rgba(18, 37, 30, 0.5);
}

.box__app {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 5px 8px;
  border-radius: 8px;
  background: rgba(18, 37, 30, 0.055);
  font-family: var(--lc-serif);
  font-size: 11.5px;
  font-weight: 580;
  line-height: 1.35;
  color: var(--lc-fg);
  white-space: nowrap;
}

.box__app-mark {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--lc-amber);
  box-shadow: 0 0 0 3px rgba(255, 178, 36, 0.18);
  flex: none;
}

.box__client {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  padding: 5px 8px 6px;
  border-radius: 8px;
  background: var(--lc-ink);
  color: #f6f1e7;
  white-space: nowrap;
}

.box__client-tag {
  font-family: var(--lc-latin);
  font-size: 7px;
  font-weight: 740;
  letter-spacing: 0.12em;
  color: #ffc65a;
}

.box__client strong {
  font-family: var(--lc-serif);
  font-size: 11.5px;
  font-weight: 560;
  line-height: 1.2;
  color: #faf5eb;
}

.box p {
  margin: auto 0 0;
  padding-top: 6px;
  font-family: var(--lc-sans);
  font-size: 8.6px;
  font-weight: 420;
  line-height: 1.45;
  color: rgba(18, 37, 30, 0.52);
}

.box__items {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 8px;
}

.box__items span {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 4px 8px 5px;
  border-radius: 8px;
  background: rgba(47, 184, 155, 0.09);
  line-height: 1.25;
  white-space: nowrap;
}

.box__items b {
  font-family: var(--lc-latin);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #0d7a68;
}

.box__items em {
  font-family: var(--lc-sans);
  font-style: normal;
  font-size: 8.6px;
  font-weight: 460;
  color: rgba(18, 37, 30, 0.56);
}

.arch__link {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 0 4px;
}

.arch__link-line {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 1px;
  background: linear-gradient(90deg, rgba(18, 37, 30, 0.24), rgba(18, 37, 30, 0.1), rgba(18, 37, 30, 0.24));
}

.arch__link-line::before,
.arch__link-line::after {
  content: '';
  position: absolute;
  top: 50%;
  width: 5px;
  height: 5px;
  border-top: 1.2px solid rgba(18, 37, 30, 0.42);
  border-right: 1.2px solid rgba(18, 37, 30, 0.42);
}

.arch__link-line::before {
  left: 1px;
  transform: translateY(-50%) rotate(-135deg);
}

.arch__link-line::after {
  right: 1px;
  transform: translateY(-50%) rotate(45deg);
}

.arch__link-label {
  position: relative;
  z-index: 1;
  padding: 3px 8px;
  border-radius: 999px;
  background: #ffb224;
  color: #12251e;
  font-family: var(--lc-latin);
  font-size: 8.5px;
  font-weight: 800;
  letter-spacing: 0.09em;
  line-height: 1.2;
}

.arch__link-sub {
  position: relative;
  z-index: 1;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--lc-surface-2);
  font-family: var(--lc-sans);
  font-size: 7.5px;
  font-weight: 470;
  letter-spacing: 0.04em;
  color: rgba(18, 37, 30, 0.46);
  white-space: nowrap;
}

.arch__note {
  flex: none;
  margin: 6px 0 0;
  padding-top: 6px;
  border-top: 1px dashed rgba(18, 37, 30, 0.11);
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 420;
  line-height: 1.5;
  color: rgba(18, 37, 30, 0.54);
}

.arch__note strong {
  font-weight: 650;
  color: rgba(18, 37, 30, 0.8);
}

.tools {
  flex: none;
  box-sizing: border-box;
  padding: 8px 12px 9px;
  border-radius: 14px;
  border: 1px solid rgba(164, 95, 0, 0.16);
  background:
    radial-gradient(80% 120% at 100% 0%, rgba(255, 178, 36, 0.16), transparent 62%),
    #fbf6ec;
}

.tools__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tools__over {
  font-family: var(--lc-latin);
  font-size: 7.2px;
  font-weight: 760;
  letter-spacing: 0.16em;
  color: var(--lc-amber-text);
}

.tools__hint {
  font-family: var(--lc-sans);
  font-size: 8px;
  font-weight: 460;
  letter-spacing: 0.06em;
  color: rgba(18, 37, 30, 0.38);
}

.tools__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 6px;
}

.tools__chips span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 7px 3px 5px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(18, 37, 30, 0.09);
  font-family: var(--lc-sans);
  font-size: 9px;
  font-weight: 520;
  line-height: 1.35;
  letter-spacing: 0.02em;
  color: rgba(18, 37, 30, 0.78);
  white-space: nowrap;
}

.tools__chips i {
  font-family: var(--lc-latin);
  font-style: normal;
  font-size: 6.5px;
  font-weight: 760;
  letter-spacing: 0.03em;
  color: var(--lc-amber-text);
  opacity: 0.8;
}
</style>
