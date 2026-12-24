import DailyPlan from './DailyPlan'
import {
  DEFAULT_MEAL_COUNTS,
  MEAL_COUNT_RANGE,
  PEOPLE_RANGE,
  type MealCounts,
  type PlannerMode,
} from '../hooks/useDailyPlanner'
import { GOAL_LABELS } from '../lib/nutrition'
import type { Category, CategoryMeta, Goal, Meal, MealType, PlanSlot } from '../types'

/** 「生成今日搭配」功能区 props */
interface DailyPlannerProps {
  people: number
  onPeopleChange: (people: number) => void
  mealCounts: MealCounts
  onMealCountChange: (type: MealType, count: number) => void
  plan: PlanSlot[]
  loading: boolean
  /** 展示模式：custom 自定义 / random 随机（不传则按随机文案展示） */
  mode?: PlannerMode
  /** 全天合计热量（单份），展示时按 people 换算 */
  totalKcal: number
  categoryMeta: Record<Category, CategoryMeta>
  onGenerate: () => void
  onShuffle: () => void
  /** 重置今日搭配：清缓存并回到日期种子的默认搭配 */
  onReset: () => void
  /** 当前搭配是否为历史搭配（缓存日期不是今天） */
  stale?: boolean
  onOpen: (meal: Meal) => void
  onAdd: (meal: Meal) => void
  addedIds: Set<string>
  activeGoal?: Goal
  targetKcal?: number
  onNavigateToGoals?: () => void
  onReplaceDish?: (slot: MealType, mealId: string) => void
}

// 每餐菜数步进器配置（范围与 useDailyPlanner.MEAL_COUNT_RANGE 一致）
const MEAL_STEPPERS: Array<{ type: MealType; label: string }> = [
  { type: 'breakfast', label: '早餐' },
  { type: 'lunch', label: '午餐' },
  { type: 'dinner', label: '晚餐' },
]

const STEP_BTN =
  'grid size-8 cursor-pointer place-items-center rounded-lg border border-line bg-surface text-sm font-bold text-snow transition-colors hover:border-line-strong hover:bg-surface-2 active:scale-95 disabled:pointer-events-none disabled:opacity-30'

/** 数字步进器：人数与每餐菜数共用（减 / 当前值 / 加） */
function CountStepper({
  label,
  unit,
  value,
  min,
  max,
  decreaseLabel,
  increaseLabel,
  onChange,
}: {
  label: string
  unit: string
  value: number
  min: number
  max: number
  decreaseLabel: string
  increaseLabel: string
  onChange: (next: number) => void
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-[13px] font-semibold text-snow">{label}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={decreaseLabel}
          onClick={() => onChange(value - 1)}
          disabled={value <= min}
          className={STEP_BTN}
        >
          −
        </button>
        <span aria-live="polite" className="w-6 text-center text-[15px] font-bold text-snow tabular-nums">
          {value}
        </span>
        <button
          type="button"
          aria-label={increaseLabel}
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
          className={STEP_BTN}
        >
          +
        </button>
      </div>
      <span className="text-xs text-mist">{unit}</span>
    </div>
  )
}

/**
 * 「生成今日搭配」功能区（主页核心区，id=daily 供「今日搭配」入口滚动定位）：
 * 人口数步进器（1-6）+ 每餐菜数步进器（早 1-3 / 午 1-4 / 晚 1-4）
 * + 「重新生成搭配」主按钮 + 「换一批」次按钮 + 搭配结果（DailyPlan）
 * 纯展示组件：全部状态与回调来自 props
 */
export default function DailyPlanner({
  people,
  onPeopleChange,
  mealCounts,
  onMealCountChange,
  plan,
  loading,
  mode,
  totalKcal,
  categoryMeta,
  onGenerate,
  onShuffle,
  onReset,
  stale = false,
  onOpen,
  onAdd,
  addedIds,
  activeGoal,
  targetKcal,
  onNavigateToGoals,
  onReplaceDish,
}: DailyPlannerProps) {
  const isCustom = mode === 'custom'

  return (
    <section id="daily" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-[-0.015em] text-snow sm:text-[28px]">
            今日三餐
          </h2>
          <p className="mt-1 text-[13px] text-mist">
            {isCustom
              ? '按人数与每餐菜数自定义搭配，也可随时换一批'
              : '每天换一组均衡搭配，也可随时换一批'}
          </p>
          {stale && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-3 py-1 text-xs font-semibold text-tangerine">
                📅 这是上次看过的一桌菜，点「重置今日」按今天重配
              </span>
            </div>
          )}
          {activeGoal && targetKcal && (
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-grape">
                已关联健康目标：{GOAL_LABELS[activeGoal]} · 每日建议 {targetKcal} kcal
              </span>
              {onNavigateToGoals && (
                <button
                  type="button"
                  onClick={onNavigateToGoals}
                  className="cursor-pointer text-xs font-semibold text-mist underline-offset-4 transition-colors hover:text-grape hover:underline"
                >
                  调整身体数据 →
                </button>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            disabled={loading}
            title="清掉已保存的搭配，按今天重新生成"
            className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border border-line bg-surface px-4 text-xs font-bold text-mist transition-colors hover:border-tangerine hover:text-tangerine disabled:opacity-50"
          >
            重置今日
          </button>
          <button
            type="button"
            onClick={onShuffle}
            disabled={loading}
            className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border border-line bg-surface px-4 text-xs font-bold text-snow/80 transition-colors hover:border-grape hover:bg-accent-soft hover:text-grape disabled:opacity-50"
          >
            换一批
          </button>
        </div>
      </div>

      {/* 生成控制区：人数 + 每餐菜数步进器 + 生成按钮 */}
      <div className="mt-4 flex flex-col gap-4 rounded-[18px] border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(20,24,21,0.04)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <CountStepper
            label="人数"
            unit="人"
            value={people}
            min={PEOPLE_RANGE.min}
            max={PEOPLE_RANGE.max}
            decreaseLabel="减少人数"
            increaseLabel="增加人数"
            onChange={onPeopleChange}
          />
          {MEAL_STEPPERS.map(({ type, label }) => {
            const range = MEAL_COUNT_RANGE[type]
            const value = mealCounts[type] ?? DEFAULT_MEAL_COUNTS[type]
            return (
              <CountStepper
                key={type}
                label={label}
                unit="道"
                value={value}
                min={range.min}
                max={range.max}
                decreaseLabel={`减少${label}菜数`}
                increaseLabel={`增加${label}菜数`}
                onChange={(next) => onMealCountChange(type, next)}
              />
            )
          })}
        </div>

        <button
          type="button"
          onClick={onGenerate}
          disabled={loading}
          className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl bg-grape px-5 text-sm font-bold text-white shadow-[0_1px_2px_rgba(20,24,21,0.06)] transition-colors hover:bg-berry disabled:opacity-50"
        >
          重新生成搭配
        </button>
      </div>

      {/* 搭配结果：三餐卡 + 全天合计 */}
      <DailyPlan
        plan={plan}
        loading={loading}
        people={people}
        totalKcal={totalKcal}
        categoryMeta={categoryMeta}
        onOpen={onOpen}
        onAdd={onAdd}
        addedIds={addedIds}
        onReplaceDish={onReplaceDish}
      />
    </section>
  )
}
