<template>
  <UiDialog
    :model-value="modelValue"
    :fullscreen="!smAndUp"
    max-width="1050"
    scrollable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <UiCard
      class="flex flex-col"
      :class="smAndUp ? 'rounded-2lg' : 'rounded-none'"
      :style="smAndUp ? 'height: 88vh; max-height: 880px;' : 'height: 100vh;'"
    >
      <!-- Dialog Header -->
      <div class="p-4 flex justify-between items-center shrink-0">
        <div class="flex items-center gap-3">
          <UiAvatar color="primary" variant="tonal" :size="40" class="!rounded-lg">
            <UiIcon icon="i-mdi:cards-playing-outline" :size="24" color="primary" />
          </UiAvatar>
          <div>
            <div class="text-h6 font-bold flex items-center gap-2">
              <span>起手模拟器</span>
            </div>
            <div class="text-caption text-medium-emphasis">
              {{ deckName }} · 共 {{ totalDeckCount }} 张卡牌
            </div>
          </div>
        </div>
        <UiBtn icon="i-mdi:close" variant="text" @click="closeDialog" />
      </div>

      <!-- Tab Navigation -->
      <div class="shrink-0">
        <UiTabs v-model="activeTab" color="primary" grow>
          <UiTab value="batch" class="text-subtitle-2 font-medium">
            <UiIcon icon="i-mdi:chart-box-outline" :size="18" />
            {{ smAndUp ? '大数据统计分析' : '统计' }}
          </UiTab>
          <UiTab value="single" class="text-subtitle-2 font-medium">
            <UiIcon icon="i-mdi:dice-multiple-outline" :size="18" />
            {{ smAndUp ? '单次起手模拟' : '单次' }}
          </UiTab>
          <UiTab value="rules" class="text-subtitle-2 font-medium">
            <UiIcon icon="i-mdi:tune-variant" :size="18" />
            {{
              smAndUp
                ? `调度规则配置 (${activeRules.length}/${rules.length})`
                : `规则 (${activeRules.length}/${rules.length})`
            }}
          </UiTab>
        </UiTabs>
      </div>

      <!-- Tab Content Area -->
      <div class="p-4 flex-1 min-h-0 overflow-y-auto themed-scrollbar">
        <!-- =================== TAB 1: 批量统计分析 =================== -->
        <div v-if="activeTab === 'batch'" class="flex flex-col gap-4">
          <!-- 顶部控制条 -->
          <div class="sim-section-card p-3 rounded-xl">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center flex-wrap gap-2">
                <span class="text-caption text-medium-emphasis mr-1">模拟样本量:</span>
                <UiBtnToggle
                  v-model="sampleSize"
                  mandatory
                  color="primary"
                  variant="outlined"
                  rounded="pill"
                  divided
                >
                  <UiBtn :value="500" variant="text" size="small" class="!rounded-none">500</UiBtn>
                  <UiBtn :value="1000" variant="text" size="small" class="!rounded-none"
                    >1,000</UiBtn
                  >
                  <UiBtn :value="5000" variant="text" size="small" class="!rounded-none"
                    >5,000</UiBtn
                  >
                  <UiBtn :value="10000" variant="text" size="small" class="!rounded-none"
                    >10,000</UiBtn
                  >
                </UiBtnToggle>
              </div>

              <UiBtn
                color="primary"
                variant="elevated"
                rounded="pill"
                class="px-5 ml-auto"
                :loading="isSimulating"
                prepend-icon="i-mdi:play-circle"
                @click="runBatch()"
              >
                开始模拟
              </UiBtn>
            </div>
          </div>

          <!-- 模拟结果 -->
          <template v-if="batchResult">
            <!-- 核心 KPI 汇总卡片 -->
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div class="sim-section-card p-3 text-center rounded-xl h-full">
                <div class="text-caption text-medium-emphasis mb-1">平均调度换牌</div>
                <div class="text-h5 font-black font-DINCond text-primary">
                  {{ batchResult.avgDiscardCount }}
                  <span class="text-caption font-normal text-medium-emphasis">张</span>
                </div>
                <div class="text-caption text-disabled mt-1">起手 5 张平均扔出</div>
              </div>

              <div class="sim-section-card p-3 text-center rounded-xl h-full">
                <div class="text-caption text-medium-emphasis mb-1">0等角色上手率</div>
                <div class="text-h5 font-black font-DINCond text-success">
                  {{ batchResult.atLeastOneLvl0CharProb }}%
                </div>
                <div class="text-caption text-disabled mt-1">手牌至少 1 张 0 等</div>
              </div>

              <div class="sim-section-card p-3 text-center rounded-xl h-full">
                <div class="text-caption text-medium-emphasis mb-1">手牌无高潮卡 (0 CX)</div>
                <div class="text-h5 font-black font-DINCond text-teal-accent-4">
                  {{ batchResult.zeroCxProb }}%
                </div>
                <div class="text-caption text-disabled mt-1">起手不留高潮卡安全率</div>
              </div>

              <div class="sim-section-card p-3 text-center rounded-xl h-full">
                <div class="text-caption text-medium-emphasis mb-1">已套用规则数</div>
                <div class="text-h5 font-black font-DINCond text-info">
                  {{ rules.length }}
                  <span class="text-caption font-normal text-medium-emphasis">条</span>
                </div>
                <div class="text-caption text-disabled mt-1">依序自上而下匹配</div>
              </div>
            </div>

            <!-- 种类与等级综合统计 -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              <!-- 种类上手率 -->
              <div class="sim-section-card p-4 rounded-xl h-full">
                <div class="flex justify-between items-center mb-3">
                  <span class="text-subtitle-2 font-bold flex items-center gap-2">
                    <UiIcon icon="i-mdi:shape-outline" :size="18" color="primary" />
                    卡牌种类上手率
                  </span>
                  <span class="text-caption text-medium-emphasis">初抽 ➔ 调度后</span>
                </div>

                <div class="flex flex-col gap-2">
                  <div
                    v-for="item in batchResult.typeResults"
                    :key="item.type"
                    class="sim-stat-row p-2 rounded-2lg"
                  >
                    <div class="flex justify-between items-center mb-1">
                      <div class="flex items-center gap-2">
                        <UiChip
                          size="x-small"
                          :color="getTypeChipColor(item.type)"
                          variant="flat"
                          class="font-bold text-white"
                        >
                          {{ item.type }}
                        </UiChip>
                        <span class="text-caption text-medium-emphasis">
                          均 {{ item.avgCopies }} 张
                        </span>
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="text-caption text-disabled"> {{ item.initialProb }}% ➔ </span>
                        <span class="text-subtitle-2 font-black font-DINCond">
                          {{ item.finalProb }}%
                        </span>
                        <UiChip
                          size="x-small"
                          :color="item.deltaProb >= 0 ? 'success' : 'error'"
                          variant="tonal"
                          class="font-bold"
                        >
                          {{ item.deltaProb >= 0 ? `+${item.deltaProb}` : item.deltaProb }}%
                        </UiChip>
                      </div>
                    </div>
                    <UiProgressLinear
                      :model-value="item.finalProb"
                      :color="getTypeChipColor(item.type)"
                      :height="6"
                      rounded
                    />
                  </div>
                </div>
              </div>

              <!-- 各等级上手率 -->
              <div class="sim-section-card p-4 rounded-xl h-full">
                <div class="flex justify-between items-center mb-3">
                  <span class="text-subtitle-2 font-bold flex items-center gap-2">
                    <UiIcon icon="i-mdi:stairs" :size="18" color="info" />
                    各等级上手率
                  </span>
                  <span class="text-caption text-medium-emphasis">至少 1 张概率</span>
                </div>

                <div class="flex flex-col gap-2">
                  <div
                    v-for="lvl in batchResult.levelResults"
                    :key="lvl.level"
                    class="sim-stat-row p-2 rounded-2lg"
                  >
                    <div class="flex justify-between items-center mb-1">
                      <div class="flex items-center gap-2">
                        <UiAvatar
                          :size="20"
                          :color="getLevelColor(lvl.level)"
                          class="text-white text-caption font-bold"
                        >
                          {{ lvl.level }}
                        </UiAvatar>
                        <span class="text-subtitle-2">Lv.{{ lvl.level }}</span>
                        <span class="text-caption text-medium-emphasis">
                          均 {{ lvl.avgCopies }} 张
                        </span>
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="text-caption text-disabled"> {{ lvl.initialProb }}% ➔ </span>
                        <span class="text-subtitle-2 font-black font-DINCond">
                          {{ lvl.finalProb }}%
                        </span>
                        <UiChip
                          size="x-small"
                          :color="lvl.deltaProb >= 0 ? 'success' : 'error'"
                          variant="tonal"
                          class="font-bold"
                        >
                          {{ lvl.deltaProb >= 0 ? `+${lvl.deltaProb}` : lvl.deltaProb }}%
                        </UiChip>
                      </div>
                    </div>
                    <UiProgressLinear
                      :model-value="lvl.finalProb"
                      :color="getLevelColor(lvl.level)"
                      :height="6"
                      rounded
                    />
                  </div>
                </div>
              </div>
            </div>

            <!-- 单卡上手率矩阵画廊 -->
            <div class="sim-section-card p-4 rounded-xl">
              <div class="mb-3">
                <div class="text-subtitle-2 font-bold flex items-center gap-2">
                  <UiIcon icon="i-mdi:view-grid-outline" :size="18" color="primary" />
                  单卡上手率 ({{ batchResult?.cardResults?.length || 0 }} 种)
                </div>
                <div class="text-caption text-medium-emphasis">
                  卡图 · 投入张数 · 初抽与调度后上手率
                </div>
              </div>

              <!-- 卡片网格展示 -->
              <div class="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                <div v-for="item in batchResult?.cardResults || []" :key="item.card.id">
                  <UiCard
                    elevation="1"
                    class="h-full rounded-3md overflow-hidden flex flex-col single-card-item"
                  >
                    <!-- 卡图区域 -->
                    <div class="relative">
                      <CardImage :card="item.card" rounded="lg">
                        <!-- 投入张数标记 -->
                        <div class="absolute top-[3px] right-[3px]">
                          <UiChip size="x-small" color="primary" variant="flat" class="font-bold">
                            ×{{ item.quantity }}
                          </UiChip>
                        </div>
                      </CardImage>
                    </div>

                    <!-- 卡牌信息与上手率 -->
                    <div class="p-2 flex flex-col flex-1">
                      <div class="text-caption text-disabled truncate lh-tight">
                        {{ item.card.id }}
                      </div>
                      <div class="text-caption font-bold truncate lh-tight" :title="item.card.name">
                        {{ item.card.name }}
                      </div>

                      <div class="mt-auto pt-1">
                        <div class="flex justify-between items-baseline">
                          <span class="text-caption text-medium-emphasis sim-label-small"
                            >上手率</span
                          >
                          <span
                            class="text-subtitle-2 font-black font-DINCond"
                            :class="getProbTextColor(item.finalProb)"
                          >
                            {{ item.finalProb }}%
                          </span>
                        </div>

                        <UiProgressLinear
                          :model-value="item.finalProb"
                          :color="getProbBarColor(item.finalProb)"
                          :height="3"
                          rounded
                          class="my-1"
                        />

                        <div
                          class="flex justify-between items-center sim-label-small text-disabled"
                        >
                          <span>{{ item.initialProb }}%</span>
                          <span :class="item.deltaProb >= 0 ? 'text-success' : 'text-error'">
                            {{ item.deltaProb >= 0 ? `+${item.deltaProb}` : item.deltaProb }}%
                          </span>
                        </div>
                      </div>
                    </div>
                  </UiCard>
                </div>
              </div>
            </div>
          </template>

          <!-- 未运算占位状态 -->
          <div v-else class="text-center py-12">
            <UiAvatar :size="64" color="primary" variant="tonal" class="mb-3 mx-auto">
              <UiIcon icon="i-mdi:play-circle-outline" :size="36" />
            </UiAvatar>
            <div class="text-subtitle-1 font-bold">准备就绪，点击上方按钮开始计算</div>
            <div class="text-caption text-medium-emphasis mt-1 mb-4">
              将根据调度规则执行 {{ sampleSize.toLocaleString() }} 次公平洗牌与抽样统计
            </div>
          </div>
        </div>

        <!-- =================== TAB 2: 单次起手演练 =================== -->
        <div v-if="activeTab === 'single'" class="flex flex-col gap-4">
          <!-- 单次抽牌控制 -->
          <div class="flex justify-between items-center flex-wrap gap-2">
            <div>
              <div class="text-subtitle-1 font-bold">单次模拟起手与调度</div>
              <div class="text-caption text-medium-emphasis">
                体验随机抽取 5 张牌并按规则判定的实时过程
              </div>
            </div>

            <UiBtn
              color="primary"
              variant="elevated"
              rounded="pill"
              class="px-5"
              prepend-icon="i-mdi:dice-multiple"
              @click="runSingle()"
            >
              抽取起手 5 张
            </UiBtn>
          </div>

          <template v-if="singleResult">
            <!-- 阶段 1: 初始 5 张抽牌 -->
            <div class="sim-section-card p-4 rounded-xl">
              <div class="flex flex-wrap justify-between items-center mb-3 gap-2">
                <span class="text-subtitle-2 font-bold flex items-center gap-2">
                  <UiChip size="small" color="primary" variant="flat">步骤 1</UiChip>
                  初始手牌 (5 张) 与调度判定
                </span>
                <span class="text-caption text-medium-emphasis">
                  保留 {{ singleResult.keptCards.length }} / 丢弃
                  {{ singleResult.discardedCards.length }}
                </span>
              </div>

              <div class="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                <div
                  v-for="(card, idx) in singleResult.initialHand"
                  :key="`${card.id}_init_${idx}`"
                >
                  <div
                    class="rounded-3md overflow-hidden h-full bg-surface hand-card-item"
                    :class="{
                      'keep-border': isCardKept(idx),
                      'discard-border': !isCardKept(idx),
                    }"
                  >
                    <div class="relative">
                      <CardImage :card="card" rounded="lg" />
                      <div class="absolute bottom-1 right-1">
                        <UiChip
                          size="x-small"
                          :color="isCardKept(idx) ? 'success' : 'error'"
                          variant="flat"
                          class="font-bold"
                        >
                          <UiIcon
                            :icon="isCardKept(idx) ? 'i-mdi:check-circle' : 'i-mdi:close-circle'"
                            :size="12"
                            class="mr-0.5"
                          />
                          {{ isCardKept(idx) ? '留' : '弃' }}
                        </UiChip>
                      </div>
                    </div>
                    <div class="p-1">
                      <div class="text-caption text-disabled truncate">
                        {{ card.id }}
                      </div>
                      <div class="text-caption font-bold truncate">
                        {{ card.name }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 阶段 2: 最终调度后 5 张手牌 -->
            <div class="sim-section-card p-4 rounded-xl">
              <div class="flex flex-wrap justify-between items-center mb-3 gap-2">
                <span class="text-subtitle-2 font-bold flex items-center gap-2">
                  <UiChip size="small" color="success" variant="flat">步骤 2</UiChip>
                  最终手牌 (补抽 {{ singleResult.replacementCards.length }} 张)
                </span>
                <span class="text-caption text-medium-emphasis">调度后最终 5 张</span>
              </div>

              <div class="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                <div v-for="(card, idx) in singleResult.finalHand" :key="`${card.id}_final_${idx}`">
                  <div
                    class="rounded-3md overflow-hidden h-full bg-surface hand-card-item"
                    :class="{
                      'redraw-border': isRedrawnCard(idx),
                    }"
                  >
                    <div class="relative">
                      <CardImage :card="card" />
                      <div v-if="isRedrawnCard(idx)" class="absolute bottom-1 right-1">
                        <UiChip size="x-small" color="info" variant="flat" class="font-bold">
                          <UiIcon icon="i-mdi:lightning-bolt" :size="12" class="mr-0.5" />
                          补抽
                        </UiChip>
                      </div>
                    </div>
                    <div class="p-1">
                      <div class="text-caption text-disabled truncate">
                        {{ card.id }}
                      </div>
                      <div class="text-caption font-bold truncate">
                        {{ card.name }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <div v-else class="text-center py-12">
            <UiAvatar :size="64" color="primary" variant="tonal" class="mb-3 mx-auto">
              <UiIcon icon="i-mdi:dice-multiple-outline" :size="36" />
            </UiAvatar>
            <div class="text-subtitle-1 font-bold">准备就绪，点击上方按钮抽取起手</div>
            <div class="text-caption text-medium-emphasis mt-1 mb-4">
              将随机抽取 5 张牌并按当前调度规则进行判定
            </div>
          </div>
        </div>

        <!-- =================== TAB 3: 调度规则配置 =================== -->
        <div v-if="activeTab === 'rules'" class="flex flex-col gap-4">
          <div class="flex justify-between items-center flex-wrap gap-2">
            <div>
              <div class="text-subtitle-1 font-bold">起手保留规则 (由上而下逐条执行)</div>
              <div class="text-caption text-medium-emphasis">
                优先符合规则的卡牌会先被处理且不重复判定。未符合任何规则的卡牌一律弃牌（高潮卡默认视为
                0 等）。
              </div>
            </div>

            <div class="flex gap-2">
              <UiBtn
                variant="outlined"
                color="secondary"
                size="small"
                rounded="pill"
                @click="resetRules"
              >
                重置默认
              </UiBtn>
              <UiBtn
                color="primary"
                variant="tonal"
                size="small"
                rounded="pill"
                prepend-icon="i-mdi:plus"
                @click="openAddRuleModal"
              >
                添加规则
              </UiBtn>
            </div>
          </div>

          <!-- 规则列表 -->
          <div v-if="rules.length > 0" class="flex flex-col gap-2">
            <div
              v-for="(rule, idx) in rules"
              :key="rule.id"
              class="sim-section-card p-3 rounded-xl flex items-center justify-between gap-3 rule-card-item"
              :class="{ 'rule-card-disabled': rule.enabled === false }"
            >
              <div class="flex items-center gap-3 flex-1 min-w-0">
                <UiChip
                  size="x-small"
                  :color="rule.enabled === false ? '' : 'primary'"
                  :variant="rule.enabled === false ? 'tonal' : 'flat'"
                  class="font-bold shrink-0"
                >
                  #{{ idx + 1 }}
                </UiChip>

                <!-- 分段式彩色 Chip 標籤組 (純文字無圖示) -->
                <div class="flex items-center flex-wrap gap-2 flex-1 min-w-0">
                  <!-- 1. 前提條件 (若有) -->
                  <template
                    v-if="
                      rule.conditionCard &&
                      (rule.conditionType === 'has_card' || rule.conditionType === 'not_has_card')
                    "
                  >
                    <UiChip
                      size="small"
                      :color="rule.conditionType === 'has_card' ? 'info' : 'deep-orange'"
                      variant="tonal"
                      class="font-bold shrink-0 !h-auto py-1"
                    >
                      <span class="whitespace-normal break-words">
                        {{
                          rule.conditionType === 'has_card'
                            ? `若含 ${rule.conditionCard} (留${rule.conditionCardKeepCount || 1}张)`
                            : `若无 ${rule.conditionCard}`
                        }}
                      </span>
                    </UiChip>
                    <span class="text-caption text-disabled shrink-0 font-bold">➔</span>
                  </template>

                  <!-- 2. 判定對象 -->
                  <UiChip
                    size="small"
                    color="primary"
                    variant="tonal"
                    class="font-bold shrink-0 !h-auto py-1"
                  >
                    <span class="whitespace-normal break-words">{{ getTargetLabel(rule) }}</span>
                  </UiChip>

                  <span class="text-caption text-disabled shrink-0 font-bold">➔</span>

                  <!-- 3. 執行策略 -->
                  <UiChip
                    size="small"
                    :color="getPolicyColor(rule)"
                    variant="tonal"
                    class="font-bold shrink-0 !h-auto py-1"
                  >
                    <span class="whitespace-normal break-words">{{ getPolicyLabel(rule) }}</span>
                  </UiChip>

                  <!-- 3.1 優先/排除微調 -->
                  <UiChip
                    v-if="
                      rule.limitType === 'at_most' &&
                      rule.priorityCard &&
                      rule.priorityModifier !== 'none'
                    "
                    size="x-small"
                    :color="
                      rule.priorityModifier === 'prioritize_card' ? 'amber-darken-2' : 'error'
                    "
                    variant="tonal"
                    class="font-bold shrink-0 !h-auto py-1"
                  >
                    <span class="whitespace-normal break-words">
                      {{
                        rule.priorityModifier === 'prioritize_card'
                          ? `优先 ${rule.priorityCard} ×${rule.priorityCount || 1}`
                          : `排除 ${rule.priorityCard}`
                      }}
                    </span>
                  </UiChip>
                </div>
              </div>

              <!-- 开关、排序与删除按钮 -->
              <div class="flex items-center gap-1 shrink-0">
                <UiSwitch v-model="rule.enabled" color="primary" class="mr-1" />
                <UiBtn
                  icon="i-mdi:arrow-up"
                  variant="text"
                  size="small"
                  :disabled="idx === 0"
                  @click="moveRuleUp(idx)"
                />
                <UiBtn
                  icon="i-mdi:arrow-down"
                  variant="text"
                  size="small"
                  :disabled="idx === rules.length - 1"
                  @click="moveRuleDown(idx)"
                />
                <UiBtn
                  icon="i-mdi:trash-can-outline"
                  variant="text"
                  color="error"
                  size="small"
                  class="ml-1"
                  @click="removeRule(idx)"
                />
              </div>
            </div>
          </div>

          <div v-else class="sim-section-card p-8 text-center rounded-xl">
            <div class="text-body-2 text-medium-emphasis">
              目前没有保留规则，起手 5 张将全部丢弃重抽。
            </div>
            <UiBtn
              color="primary"
              variant="tonal"
              size="small"
              rounded="pill"
              class="mt-3"
              @click="resetRules"
            >
              恢复标准 0 等保留策略
            </UiBtn>
          </div>
        </div>
      </div>

      <!-- 添加规则弹窗 -->
      <UiDialog v-model="showAddRuleModal" max-width="540" scrollable>
        <UiCard class="flex flex-col p-2 rounded-2lg max-h-[88vh]">
          <div class="flex justify-between items-center px-4 pt-3 pb-2 shrink-0">
            <div class="flex items-center gap-2">
              <UiAvatar color="primary" variant="tonal" :size="32" class="!rounded-lg">
                <UiIcon icon="i-mdi:tune" :size="18" color="primary" />
              </UiAvatar>
              <span class="font-bold text-subtitle-1">添加调度规则</span>
            </div>
            <UiBtn
              icon="i-mdi:close"
              variant="text"
              size="small"
              @click="showAddRuleModal = false"
            />
          </div>

          <div
            class="px-4 py-2 flex flex-col gap-3 overflow-y-auto themed-scrollbar flex-1 min-h-0"
          >
            <!-- 1. 触发前提 -->
            <div class="sim-modal-section p-3 rounded-lg shrink-0">
              <div class="text-caption font-bold text-medium-emphasis mb-2 flex items-center gap-1">
                <span>1. 手牌触发條件</span>
              </div>
              <UiBtnToggle
                v-model="newRuleForm.conditionType"
                mandatory
                color="primary"
                variant="outlined"
                rounded="pill"
                divided
                class="w-full mb-3"
              >
                <UiBtn value="always" variant="text" size="small" class="flex-1 !rounded-none"
                  >总是执行</UiBtn
                >
                <UiBtn value="has_card" variant="text" size="small" class="flex-1 !rounded-none"
                  >含某卡</UiBtn
                >
                <UiBtn value="not_has_card" variant="text" size="small" class="flex-1 !rounded-none"
                  >不含某卡</UiBtn
                >
              </UiBtnToggle>

              <!-- 前提指定单卡与保留张数 -->
              <div
                v-if="newRuleForm.conditionType === 'has_card'"
                class="flex flex-wrap gap-2 items-stretch"
              >
                <UiSelect
                  v-model="newRuleForm.conditionCard"
                  :items="deckCardSelectItems"
                  label="选择卡组单卡"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="flex-1 min-w-[220px]"
                  menu-class="themed-scrollbar scrollbar-gutter-auto"
                >
                  <template #selection="{ item }">
                    <div class="flex items-center gap-2 max-w-full h-6">
                      <div class="sim-select-thumb-mini">
                        <CardImage :src="item.raw.imageUrl" />
                      </div>
                      <span class="truncate text-body-2">{{ item.raw.title }}</span>
                    </div>
                  </template>
                  <template #item="{ item }">
                    <div class="sim-select-thumb mr-1">
                      <CardImage :src="item.raw.imageUrl" />
                    </div>
                    <div class="min-w-0 flex-1">
                      <div class="truncate text-sm font-medium">{{ item.raw.title }}</div>
                      <div class="truncate text-caption text-medium-emphasis">
                        {{ item.raw.subtitle }}
                      </div>
                    </div>
                  </template>
                </UiSelect>

                <UiSelect
                  v-model="newRuleForm.conditionCardKeepCount"
                  :items="[1, 2, 3, 4, 5]"
                  label="保留张数(最多)"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="flex-1 min-w-[140px]"
                />
              </div>

              <!-- 不含某卡时仅显示单卡选择 -->
              <UiSelect
                v-else-if="newRuleForm.conditionType === 'not_has_card'"
                v-model="newRuleForm.conditionCard"
                :items="deckCardSelectItems"
                label="指定排除单卡"
                density="compact"
                variant="outlined"
                hide-details
                menu-class="themed-scrollbar scrollbar-gutter-auto"
              >
                <template #selection="{ item }">
                  <div class="flex items-center gap-2 max-w-full h-6">
                    <div class="sim-select-thumb-mini">
                      <CardImage :src="item.raw.imageUrl" />
                    </div>
                    <span class="truncate text-body-2">{{ item.raw.title }}</span>
                  </div>
                </template>
                <template #item="{ item }">
                  <div class="sim-select-thumb mr-1">
                    <CardImage :src="item.raw.imageUrl" />
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="truncate text-sm font-medium">{{ item.raw.title }}</div>
                    <div class="truncate text-caption text-medium-emphasis">
                      {{ item.raw.subtitle }}
                    </div>
                  </div>
                </template>
              </UiSelect>
            </div>

            <!-- 2. 维度选择 -->
            <div class="sim-modal-section p-3 rounded-lg shrink-0">
              <div class="text-caption font-bold text-medium-emphasis mb-2 flex items-center gap-1">
                <span>2. 判定对象</span>
              </div>
              <UiBtnToggle
                v-model="newRuleForm.type"
                mandatory
                color="primary"
                variant="outlined"
                rounded="pill"
                divided
                class="w-full mb-3"
              >
                <UiBtn
                  value="numeric_attribute"
                  variant="text"
                  size="small"
                  class="flex-1 !rounded-none"
                  >卡牌数值</UiBtn
                >
                <UiBtn
                  value="specific_card"
                  variant="text"
                  size="small"
                  class="flex-1 !rounded-none"
                  >指定单卡</UiBtn
                >
                <UiBtn value="card_type" variant="text" size="small" class="flex-1 !rounded-none"
                  >卡牌种类</UiBtn
                >
              </UiBtnToggle>

              <!-- 数值属性条件 (等级 / 触发魂标) -->
              <div
                v-if="newRuleForm.type === 'numeric_attribute'"
                class="flex flex-wrap gap-2 items-stretch"
              >
                <UiSelect
                  v-model="newRuleForm.attributeType"
                  :items="[
                    { title: '等级', value: 'level' },
                    { title: '触发魂标', value: 'trigger_soul' },
                  ]"
                  label="数值类型"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="flex-1 min-w-[140px]"
                />
                <UiSelect
                  v-model="newRuleForm.operator"
                  :items="[
                    { title: '等于 (=)', value: '=' },
                    { title: '大于等于 (>=)', value: '>=' },
                    { title: '小于等于 (<=)', value: '<=' },
                  ]"
                  label="比较方式"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="flex-1 min-w-[140px]"
                />
                <UiSelect
                  v-if="newRuleForm.attributeType === 'level'"
                  v-model="newRuleForm.levelTarget"
                  :items="[
                    { title: '0 等', value: 0 },
                    { title: '1 等', value: 1 },
                    { title: '2 等', value: 2 },
                    { title: '3 等', value: 3 },
                  ]"
                  label="等级"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="flex-1 min-w-[120px]"
                />
                <UiSelect
                  v-else
                  v-model="newRuleForm.soulTarget"
                  :items="[
                    { title: '0 魂', value: 0 },
                    { title: '1 魂', value: 1 },
                    { title: '2 魂', value: 2 },
                  ]"
                  label="魂标"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="flex-1 min-w-[120px]"
                />
              </div>

              <!-- 指定单卡条件 -->
              <div v-if="newRuleForm.type === 'specific_card'">
                <UiSelect
                  v-model="newRuleForm.cardTarget"
                  :items="deckCardSelectItems"
                  label="选择卡组单卡"
                  density="compact"
                  variant="outlined"
                  hide-details
                  menu-class="themed-scrollbar scrollbar-gutter-auto"
                >
                  <template #selection="{ item }">
                    <div class="flex items-center gap-2 max-w-full h-6">
                      <div class="sim-select-thumb-mini">
                        <CardImage :src="item.raw.imageUrl" />
                      </div>
                      <span class="truncate text-body-2">{{ item.raw.title }}</span>
                    </div>
                  </template>
                  <template #item="{ item }">
                    <div class="sim-select-thumb mr-1">
                      <CardImage :src="item.raw.imageUrl" />
                    </div>
                    <div class="min-w-0 flex-1">
                      <div class="truncate text-sm font-medium">{{ item.raw.title }}</div>
                      <div class="truncate text-caption text-medium-emphasis">
                        {{ item.raw.subtitle }}
                      </div>
                    </div>
                  </template>
                </UiSelect>
              </div>

              <!-- 卡牌种类条件 -->
              <div v-if="newRuleForm.type === 'card_type'">
                <UiSelect
                  v-model="newRuleForm.cardTypeTarget"
                  :items="['角色卡', '事件卡', '高潮卡']"
                  label="种类"
                  density="compact"
                  variant="outlined"
                  hide-details
                />
              </div>
            </div>

            <!-- 3. 保留策略 -->
            <div class="sim-modal-section p-3 rounded-lg shrink-0">
              <div class="text-caption font-bold text-medium-emphasis mb-2 flex items-center gap-1">
                <span>3. 保留策略</span>
              </div>
              <div class="flex flex-wrap gap-2 items-end">
                <UiSelect
                  v-model="newRuleForm.limitType"
                  :items="[
                    { title: '保留 最多', value: 'at_most' },
                    { title: '全部保留', value: 'all' },
                    { title: '全部丢弃 (保留 0 张)', value: 'none' },
                  ]"
                  label="保留方式"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="flex-1 min-w-[220px]"
                />
                <UiSelect
                  v-if="newRuleForm.limitType === 'at_most'"
                  v-model="newRuleForm.limitCount"
                  :items="[1, 2, 3, 4, 5]"
                  label="张数"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="flex-1 min-w-[140px]"
                />
              </div>

              <!-- 3.1 优先/排除微调 -->
              <div
                v-if="newRuleForm.limitType === 'at_most'"
                class="mt-3 pt-3 flex flex-col gap-2"
                style="border-top: 1px dashed rgba(var(--ui-border-color), 0.2)"
              >
                <div class="text-caption text-medium-emphasis">单卡保留优先级 (可选)</div>
                <UiSelect
                  v-model="newRuleForm.priorityModifier"
                  :items="[
                    { title: '无微调 (按手牌抽取顺序)', value: 'none' },
                    { title: '优先保留指定单卡', value: 'prioritize_card' },
                    { title: '排除指定单卡 (直接丢弃)', value: 'exclude_card' },
                  ]"
                  label="微调策略"
                  density="compact"
                  variant="outlined"
                  hide-details
                />

                <div
                  v-if="newRuleForm.priorityModifier !== 'none'"
                  class="flex flex-wrap gap-2 items-stretch"
                >
                  <UiSelect
                    v-model="newRuleForm.priorityCard"
                    :items="deckCardSelectItems"
                    label="指定单卡"
                    density="compact"
                    variant="outlined"
                    hide-details
                    class="flex-1 min-w-[220px]"
                    menu-class="themed-scrollbar scrollbar-gutter-auto"
                  >
                    <template #selection="{ item }">
                      <div class="flex items-center gap-2 max-w-full h-6">
                        <div class="sim-select-thumb-mini">
                          <CardImage :src="item.raw.imageUrl" />
                        </div>
                        <span class="truncate text-body-2">{{ item.raw.title }}</span>
                      </div>
                    </template>
                    <template #item="{ item }">
                      <div class="sim-select-thumb mr-1">
                        <CardImage :src="item.raw.imageUrl" />
                      </div>
                      <div class="min-w-0 flex-1">
                        <div class="truncate text-sm font-medium">{{ item.raw.title }}</div>
                        <div class="truncate text-caption text-medium-emphasis">
                          {{ item.raw.subtitle }}
                        </div>
                      </div>
                    </template>
                  </UiSelect>

                  <UiSelect
                    v-if="newRuleForm.priorityModifier === 'prioritize_card'"
                    v-model="newRuleForm.priorityCount"
                    :items="[1, 2, 3, 4, 5]"
                    label="优先最多"
                    density="compact"
                    variant="outlined"
                    hide-details
                    class="flex-1 min-w-[140px]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 px-4 py-3 shrink-0">
            <UiBtn variant="text" @click="showAddRuleModal = false">取消</UiBtn>
            <UiBtn color="primary" variant="tonal" class="px-4" @click="submitAddRule"
              >确认添加</UiBtn
            >
          </div>
        </UiCard>
      </UiDialog>
    </UiCard>
  </UiDialog>
</template>

<script setup>
import { ref, computed, toRef, watch } from 'vue'
import { useDisplay } from '@/composables/useDisplay'
import { useDeckSimulator } from '@/composables/useDeckSimulator'
import { getCardUrls } from '@/utils/getCardImage'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  cards: { type: Object, default: () => ({}) },
  deckName: { type: String, default: '卡组' },
})

const emit = defineEmits(['update:modelValue'])

const { smAndUp } = useDisplay()

const cardsRef = toRef(props, 'cards')
const {
  rules,
  activeRules,
  sampleSize,
  isSimulating,
  singleResult,
  batchResult,
  totalDeckCount,
  cardList,
  addRule,
  removeRule,
  moveRuleUp,
  moveRuleDown,
  resetRules,
  runSingle,
  runBatch,
} = useDeckSimulator(cardsRef)

const activeTab = ref('batch')
const showAddRuleModal = ref(false)

// Add Rule Form
const newRuleForm = ref({
  enabled: true,
  conditionType: 'always',
  conditionCard: null,
  conditionCardKeepCount: 1,
  type: 'numeric_attribute',
  attributeType: 'level',
  operator: '=',
  levelTarget: 0,
  soulTarget: 1,
  cardTarget: null,
  cardTypeTarget: '高潮卡',
  limitType: 'at_most',
  limitCount: 3,
  priorityModifier: 'none',
  priorityCard: null,
  priorityCount: 1,
})

const openAddRuleModal = () => {
  const defaultCard = deckCardSelectItems.value[0]?.value || null
  newRuleForm.value = {
    enabled: true,
    conditionType: 'always',
    conditionCard: defaultCard,
    conditionCardKeepCount: 1,
    type: 'numeric_attribute',
    attributeType: 'level',
    operator: '=',
    levelTarget: 0,
    soulTarget: 1,
    cardTarget: defaultCard,
    cardTypeTarget: '高潮卡',
    limitType: 'at_most',
    limitCount: 3,
    priorityModifier: 'none',
    priorityCard: defaultCard,
    priorityCount: 1,
  }
  showAddRuleModal.value = true
}

const deckCardSelectItems = computed(() =>
  cardList.value.map((c) => ({
    title: `${c.id}`,
    subtitle: `${c.type} · ×${c.quantity || 1}`,
    value: c.id,
    imageUrl: getCardUrls(c.cardIdPrefix, c.id).base,
  }))
)

// Auto init card target in rule form
watch(
  deckCardSelectItems,
  (items) => {
    if (items.length > 0) {
      if (!newRuleForm.value.cardTarget) newRuleForm.value.cardTarget = items[0].value
      if (!newRuleForm.value.conditionCard) newRuleForm.value.conditionCard = items[0].value
      if (!newRuleForm.value.priorityCard) newRuleForm.value.priorityCard = items[0].value
    }
  },
  { immediate: true }
)

const closeDialog = () => {
  emit('update:modelValue', false)
}

const isCardKept = (handIndex) => {
  if (!singleResult.value) return false
  return singleResult.value.keptIndices?.has(handIndex) ?? false
}

const isRedrawnCard = (idx) => {
  if (!singleResult.value) return false
  return idx >= singleResult.value.keptCards.length
}

const submitAddRule = () => {
  let targetType = newRuleForm.value.type
  let targetVal
  if (newRuleForm.value.type === 'numeric_attribute') {
    targetType = newRuleForm.value.attributeType
    targetVal =
      newRuleForm.value.attributeType === 'level'
        ? newRuleForm.value.levelTarget
        : newRuleForm.value.soulTarget
  } else if (newRuleForm.value.type === 'specific_card') {
    targetVal = newRuleForm.value.cardTarget
  } else {
    targetVal = newRuleForm.value.cardTypeTarget
  }

  const isNone = newRuleForm.value.limitType === 'none'
  const isAll = newRuleForm.value.limitType === 'all'
  const isAtMost = newRuleForm.value.limitType === 'at_most'

  addRule({
    enabled: true,
    conditionType: newRuleForm.value.conditionType || 'always',
    conditionCard:
      newRuleForm.value.conditionType !== 'always' ? newRuleForm.value.conditionCard : null,
    conditionCardKeepCount:
      newRuleForm.value.conditionType === 'has_card'
        ? Math.max(1, Number(newRuleForm.value.conditionCardKeepCount) || 1)
        : 1,
    type: targetType,
    operator: newRuleForm.value.operator,
    targetValue: targetVal,
    limitType: newRuleForm.value.limitType,
    limitCount: isNone ? 0 : isAll ? 5 : Math.max(1, Number(newRuleForm.value.limitCount) || 1),
    priorityModifier: isAtMost ? newRuleForm.value.priorityModifier || 'none' : 'none',
    priorityCard:
      isAtMost && newRuleForm.value.priorityModifier !== 'none'
        ? newRuleForm.value.priorityCard
        : null,
    priorityCount:
      isAtMost && newRuleForm.value.priorityModifier === 'prioritize_card'
        ? Math.max(1, Number(newRuleForm.value.priorityCount) || 1)
        : 1,
  })

  showAddRuleModal.value = false
}

const getTargetLabel = (rule) => {
  if (!rule) return ''
  if (rule.type === 'level') {
    const op = rule.operator === '>=' ? '以上' : rule.operator === '<=' ? '以下' : '等'
    return `Lv.${rule.targetValue} ${op}`
  }
  if (rule.type === 'trigger_soul' || rule.type === 'trigger_soul_count') {
    const op = rule.operator === '>=' ? '以上' : rule.operator === '<=' ? '以下' : ''
    return `${rule.targetValue} 魂${op}`
  }
  if (rule.type === 'specific_card') {
    return `${rule.targetValue}`
  }
  if (rule.type === 'card_type') {
    return `${rule.targetValue}`
  }
  return '自订'
}

const getPolicyColor = (rule) => {
  if (rule.limitType === 'all') return 'success'
  if (rule.limitType === 'none' || Number(rule.limitCount) === 0) return 'error'
  return 'teal'
}

const getPolicyLabel = (rule) => {
  if (rule.limitType === 'all') return '全部保留'
  if (rule.limitType === 'none' || Number(rule.limitCount) === 0) return '全部丢弃'
  return `保留最多 ${rule.limitCount} 张`
}

const getTypeChipColor = (type) => {
  if (type === '角色卡') return 'primary'
  if (type === '事件卡') return 'teal'
  if (type === '高潮卡') return 'deep-orange-darken-2'
  return 'blue-grey'
}

const getLevelColor = (level) => {
  const lvl = Number(level)
  if (lvl === 0) return 'amber-darken-2'
  if (lvl === 1) return 'teal-darken-1'
  if (lvl === 2) return 'indigo-darken-1'
  if (lvl === 3) return 'deep-purple-darken-2'
  return 'blue-grey'
}

const getProbTextColor = (prob) => {
  if (prob >= 70) return 'text-success'
  if (prob >= 40) return 'text-primary'
  return 'text-medium-emphasis'
}

const getProbBarColor = (prob) => {
  if (prob >= 70) return 'success'
  if (prob >= 40) return 'primary'
  return 'deep-purple-lighten-1'
}
</script>

<style scoped>
/* ── Section cards & rows: pure background color without any tonal overlay ── */
.sim-section-card {
  background: rgba(var(--ui-on-surface), 0.04) !important;
}

.sim-modal-section {
  background: rgba(var(--ui-on-surface), 0.035) !important;
  border: 1px solid rgba(var(--ui-border-color), 0.08);
  flex-shrink: 0;
}

.sim-stat-row {
  background: rgba(var(--ui-on-surface), 0.05);
}

/* ── Card gallery items ── */
.sim-label-small {
  font-size: 10px;
  line-height: 1.3;
}

.lh-tight {
  line-height: 1.3;
}

/* ── Hand card states ── */
.hand-card-item {
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  border: 1px solid rgba(var(--ui-border-color), var(--ui-border-opacity));
}

.keep-border {
  border-color: rgb(var(--ui-success)) !important;
  box-shadow: 0 0 8px rgba(76, 175, 80, 0.35);
}

.discard-border {
  border-color: rgb(var(--ui-error)) !important;
  box-shadow: 0 0 6px rgba(244, 67, 54, 0.25);
}

.redraw-border {
  border-color: rgb(var(--ui-info)) !important;
  box-shadow: 0 0 10px rgba(3, 169, 244, 0.4);
  animation: pulse-glow 2s infinite ease-in-out;
}

@keyframes pulse-glow {
  0%,
  100% {
    box-shadow: 0 0 6px rgba(3, 169, 244, 0.3);
  }
  50% {
    box-shadow: 0 0 14px rgba(3, 169, 244, 0.65);
  }
}

/* ── Select dropdown card thumbnails ── */
.sim-select-thumb-mini {
  width: 16px;
  height: 22px;
  border-radius: 2px;
  overflow: hidden;
  flex-shrink: 0;
}

.sim-select-thumb {
  width: 28px;
  height: 39px;
  border-radius: 3px;
  overflow: hidden;
  flex-shrink: 0;
}

/* ── Rule card states & switch ── */
.rule-card-item {
  transition: all 0.2s ease-in-out;
}

.rule-card-disabled {
  opacity: 0.55;
  filter: grayscale(0.4);
}
</style>
