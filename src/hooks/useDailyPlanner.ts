import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { dateSeed, generateDailyPlan, replacePlanDish } from '../lib/nutrition'
import {
  clearSavedPlan,
  hydratePlan,
  isStalePlan,
  loadSavedPlan,
  saveSavedPlan,
  serializePlan,
} from '../lib/planCache'
import type { Meal, MealType, PlanSlot } from '../types'

/** 搭配模式：custom 用户自定义（点过「生成」）/ random 随机（未点过生成） */
export type PlannerMode = 'custom' | 'random'

/** 每餐菜数配置（key 与 MealType 一致） */
export type MealCounts = Record<MealType, number>

/** 每餐菜数默认值：早餐 2 / 午餐 3 / 晚餐 3 */
export const DEFAULT_MEAL_COUNTS: MealCounts = { breakfast: 2, lunch: 3, dinner: 3 }

/** 人口数范围（步进器上下限） */
export const PEOPLE_RANGE = { min: 1, max: 6 } as const

/** 每餐菜数范围（步进器上下限） */
export const MEAL_COUNT_RANGE: Record<MealType, { min: number; max: number }> = {
  breakfast: { min: 1, max: 3 },
  lunch: { min: 1, max: 4 },
  dinner: { min: 1, max: 4 },
}

/** 当天日期（YYYY-MM-DD），搭配与「是否历史搭配」判定共用 */
function todayKey(): string {
  return new Date().toISOString().slice(0, 10)
}

/** useDailyPlanner 入参 */
interface UseDailyPlannerOptions {
  /** 全量食谱（来自 useMeals） */
  meals: Meal[]
}

/** useDailyPlanner 返回结构 */
export interface UseDailyPlannerResult {
  /** 人口数（1-6，默认 1）；份量与 kcal 按此换算展示，不触发重新生成 */
  people: number
  setPeople: (people: number) => void
  /** 每餐菜数（默认 2/3/3） */
  mealCounts: MealCounts
  /** 修改某餐菜数（步进器调用，自动在范围内截断） */
  setMealCount: (type: MealType, count: number) => void
  /** 当前展示的搭配：来自浏览器缓存，或本次会话生成的结果 */
  plan: PlanSlot[]
  /** 搭配是否加载中（全量食谱尚未就绪） */
  loading: boolean
  /** 展示模式 */
  mode: PlannerMode
  /** 单份合计 kcal（1 人份），展示时按 people 换算 */
  totalKcal: number
  /** 当前搭配的生成日期（YYYY-MM-DD） */
  planDate: string
  /** 是否为历史搭配（缓存日期不是今天）：展示层据此提示「重新生成」 */
  stale: boolean
  /** 点「✨ 生成今日搭配」：切到自定义模式并换新种子（结果必然变化） */
  generate: () => void
  /** 「🎲 换一批」：换新种子重新生成 */
  shuffle: () => void
  /** 单道菜独立置换 */
  replaceDish: (type: MealType, mealId: string) => void
  /** 重置今日搭配：清掉缓存并按今天的日期种子重新生成 */
  reset: () => void
}

/**
 * 今日搭配生成 Hook：人口数 / 每餐菜数 / 种子（同日稳定 + 换一批）
 * 生成逻辑（generateDailyPlan）为 lib 纯函数，本 hook 只负责状态编排：
 * - 浏览器里存有搭配缓存时优先还原（退出 / 刷新后回到同一桌菜）
 * - 无缓存时用日期种子生成，同一天内结果稳定
 * - 「生成 / 换一批 / 重置」换 Date.now() 或日期种子，结果必然变化
 * - 人口数只影响展示换算（份量 × people），不触发重新生成
 *
 * 缓存只存菜品 id（见 lib/planCache），菜谱内容以数据源为准，避免缓存变成第二份数据。
 */
export default function useDailyPlanner({ meals }: UseDailyPlannerOptions): UseDailyPlannerResult {
  // 首次渲染读一次缓存：后续状态变化由写入 effect 负责
  const saved = useMemo(() => loadSavedPlan(), [])
  const today = todayKey()

  const [people, setPeople] = useState<number>(() => {
    if (saved?.people && saved.people >= PEOPLE_RANGE.min && saved.people <= PEOPLE_RANGE.max) {
      return saved.people
    }
    return 1
  })
  const [mealCounts, setMealCounts] = useState<MealCounts>(() => saved?.mealCounts ?? DEFAULT_MEAL_COUNTS)
  const [plan, setPlan] = useState<PlanSlot[]>([])
  // 搭配的生成日期：还原缓存时沿用缓存日期，重新生成时改为今天
  const [planDate, setPlanDate] = useState<string>(() => saved?.date ?? today)
  const [seed, setSeed] = useState<number>(() => dateSeed())
  const [customActive, setCustomActive] = useState<boolean>(() => Boolean(saved?.customActive))

  // 已还原过缓存 / 上一次生成参数：避免 meals 引用变化时把用户换好的菜冲掉
  const restoredRef = useRef(false)
  // 是否允许写缓存：用户点过「重置」后暂停，直到下一次明确的用户操作，
  // 这样「清除本地数据」不会被默认搭配立刻写回
  const persistRef = useRef(true)
  const lastGenKeyRef = useRef<string | null>(null)
  const genKey = `${meals.length}|${mealCounts.breakfast}|${mealCounts.lunch}|${mealCounts.dinner}|${seed}`

  useEffect(() => {
    if (meals.length === 0) return // 数据未就绪，等 useMeals 返回后再生成
    if (lastGenKeyRef.current === genKey) return // 参数未变：保留当前（含单道置换后的）搭配
    if (!restoredRef.current) {
      restoredRef.current = true
      const hydrated = hydratePlan(meals, saved)
      if (hydrated) {
        lastGenKeyRef.current = genKey
        setPlan(hydrated)
        return
      }
    }
    lastGenKeyRef.current = genKey
    setPlan(generateDailyPlan(meals, mealCounts, { seed }))
  }, [meals, mealCounts, seed, genKey, saved])

  // 搭配 / 参数变化时写入缓存：退出浏览器再回来仍是同一桌菜
  useEffect(() => {
    if (!persistRef.current) return // 用户刚清过本地数据：等下一次主动操作再写
    if (plan.length === 0) return // 尚未生成时不覆盖已有缓存
    saveSavedPlan(
      serializePlan(plan, {
        date: planDate,
        people,
        mealCounts,
        customActive,
      })
    )
  }, [plan, planDate, people, mealCounts, customActive])

  /** 点「✨ 生成今日搭配」：切到自定义模式并换新种子（结果必然变化） */
  const generate = useCallback(() => {
    persistRef.current = true
    setCustomActive(true)
    setPlanDate(todayKey())
    setSeed(Date.now())
  }, [])

  /** 「🎲 换一批」：换新种子重新生成（随机 / 自定义模式） */
  const shuffle = useCallback(() => {
    persistRef.current = true
    setPlanDate(todayKey())
    setSeed(Date.now())
  }, [])

  /** 单道菜独立置换（保持其它餐次及该餐其余菜品不变） */
  const replaceDish = useCallback(
    (type: MealType, mealId: string) => {
      persistRef.current = true
      setPlanDate(todayKey())
      setPlan((prev) => replacePlanDish(prev, type, mealId, meals))
    },
    [meals]
  )

  /** 重置今日搭配：清缓存 + 回到日期种子的默认搭配 */
  const reset = useCallback(() => {
    persistRef.current = false
    clearSavedPlan()
    restoredRef.current = true
    lastGenKeyRef.current = null
    setCustomActive(false)
    setPlanDate(todayKey())
    setSeed(dateSeed())
  }, [])

  const setMealCount = useCallback((type: MealType, count: number) => {
    persistRef.current = true
    setMealCounts((prev) => {
      const range = MEAL_COUNT_RANGE[type]
      const clamped = Math.min(range.max, Math.max(range.min, Math.floor(count)))
      return prev[type] === clamped ? prev : { ...prev, [type]: clamped }
    })
  }, [])

  // 模式：自定义（点过生成）> 随机（默认自动生成）
  const mode: PlannerMode = customActive ? 'custom' : 'random'

  // 全天合计热量（单份）：遍历每餐每道菜求和
  const totalKcal = useMemo(
    () => plan.reduce((sum, item) => sum + item.meals.reduce((s, m) => s + m.kcal, 0), 0),
    [plan]
  )

  return {
    people,
    // 人数 / 菜数属于用户操作：重新开启缓存写入
    setPeople: (n: number) => {
      persistRef.current = true
      setPeople(Math.min(PEOPLE_RANGE.max, Math.max(PEOPLE_RANGE.min, Math.floor(n))))
    },
    mealCounts,
    setMealCount,
    plan,
    loading: meals.length === 0,
    mode,
    totalKcal,
    planDate,
    stale: isStalePlan(saved, today) && planDate !== today,
    generate,
    shuffle,
    replaceDish,
    reset,
  }
}
