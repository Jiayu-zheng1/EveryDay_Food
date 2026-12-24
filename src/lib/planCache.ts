import type { Meal, MealType, PlanSlot } from '../types'

/** 搭配缓存持久化结构：只存菜品 id 与生成参数，避免把整份菜谱写进 localStorage */
export interface SavedPlan {
  version: number
  /** 保存日期（YYYY-MM-DD），用于判断是否为「今天」的搭配 */
  date: string
  people: number
  mealCounts: Record<MealType, number>
  customActive: boolean
  slots: Array<{ slot: string; mealIds: string[] }>
}

export const PLAN_STORAGE_KEY = 'moments-food-plan-v1'
const PLAN_STORAGE_VERSION = 1

/** 搭配缓存的动态部分（日期与结构版本由本模块维护） */
export interface PlanMeta {
  date: string
  people: number
  mealCounts: Record<MealType, number>
  customActive: boolean
}

/**
 * 把当前搭配压成可存储结构：餐次 + 菜品 id 列表。
 * 只存 id 是有意为之——菜谱内容随数据更新变化，缓存不该成为第二份数据源。
 */
export function serializePlan(plan: PlanSlot[], meta: PlanMeta): SavedPlan {
  return {
    version: PLAN_STORAGE_VERSION,
    date: meta.date,
    people: meta.people,
    mealCounts: meta.mealCounts,
    customActive: meta.customActive,
    slots: plan.map((item) => ({
      slot: item.slot,
      mealIds: item.meals.map((meal) => meal.id),
    })),
  }
}

/**
 * 按 id 把缓存还原成 PlanSlot；菜库里已下线的菜直接跳过。
 * 全部 id 都失效时返回 null，调用方据此回退到重新生成。
 */
export function hydratePlan(meals: Meal[], saved: SavedPlan | null): PlanSlot[] | null {
  if (!saved || saved.slots.length === 0) return null
  const byId = new Map(meals.map((meal) => [meal.id, meal]))
  const plan: PlanSlot[] = []
  for (const item of saved.slots) {
    const restored = item.mealIds
      .map((id) => byId.get(id))
      .filter((meal): meal is Meal => Boolean(meal))
    // 餐次内一道菜都找不到时放弃该餐，避免渲染出空餐次
    if (restored.length === 0) continue
    plan.push({ slot: item.slot as PlanSlot['slot'], meals: restored })
  }
  return plan.length > 0 ? plan : null
}

/** 保存日期不是今天：说明这是历史搭配，需要提示用户重新生成 */
export function isStalePlan(saved: SavedPlan | null, today: string): boolean {
  if (!saved) return false
  return saved.date !== today
}

/** 读取搭配缓存；版本不符、结构损坏或存储不可用时一律返回 null */
export function loadSavedPlan(
  storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): SavedPlan | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(PLAN_STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<SavedPlan>
    if (data.version !== PLAN_STORAGE_VERSION || !Array.isArray(data.slots)) return null
    if (typeof data.date !== 'string' || !data.mealCounts) return null
    const slots = data.slots.filter(
      (item): item is { slot: string; mealIds: string[] } =>
        Boolean(item) && typeof item.slot === 'string' && Array.isArray(item.mealIds)
    )
    if (slots.length === 0) return null
    return {
      version: PLAN_STORAGE_VERSION,
      date: data.date,
      people: typeof data.people === 'number' ? data.people : 1,
      mealCounts: data.mealCounts,
      customActive: data.customActive === true,
      slots,
    }
  } catch {
    return null
  }
}

/** 写入搭配缓存（配额溢出 / 隐私模式静默降级为纯内存） */
export function saveSavedPlan(
  saved: SavedPlan,
  storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) return
  try {
    storage.setItem(PLAN_STORAGE_KEY, JSON.stringify(saved))
  } catch {
    // 静默降级
  }
}

/** 清除搭配缓存 */
export function clearSavedPlan(
  storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) return
  try {
    storage.removeItem(PLAN_STORAGE_KEY)
  } catch {
    // 忽略异常
  }
}
