import type { Meal } from '../types'

/** 最近浏览最多保留条数（超出后丢弃最旧记录） */
export const RECENT_LIMIT = 50
export const RECENT_STORAGE_KEY = 'moments-food-recent-v1'

/**
 * 记录一次浏览：已存在则前移到最前（不重复），否则插入最前，并截断到上限。
 * 空 id 直接忽略；上限非法（<=0）时保持原样，避免把列表清空。
 */
export function pushRecentId(ids: string[], id: string, limit: number = RECENT_LIMIT): string[] {
  if (!id || !Number.isFinite(limit) || limit <= 0) return ids
  const next = [id, ...ids.filter((item) => item !== id)]
  return next.length > limit ? next.slice(0, limit) : next
}

/** 按记录顺序还原菜品，已下线的 id 跳过 */
export function resolveRecentMeals(meals: Meal[], ids: string[]): Meal[] {
  const byId = new Map(meals.map((meal) => [meal.id, meal]))
  return ids.map((id) => byId.get(id)).filter((meal): meal is Meal => Boolean(meal))
}

/** 读取最近浏览 id 列表；非数组或解析失败一律返回空数组 */
export function loadRecentIds(
  storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): string[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(RECENT_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0)
  } catch {
    return []
  }
}

/** 保存最近浏览 id 列表（异常静默降级为纯内存） */
export function saveRecentIds(
  ids: string[],
  storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) return
  // 空列表不落盘：避免「清除本地数据」后又写回一个空数组
  if (ids.length === 0) {
    clearRecentIds(storage)
    return
  }
  try {
    storage.setItem(RECENT_STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // 静默降级
  }
}

/** 清空最近浏览记录 */
export function clearRecentIds(
  storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) return
  try {
    storage.removeItem(RECENT_STORAGE_KEY)
  } catch {
    // 忽略异常
  }
}
