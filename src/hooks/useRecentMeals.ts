import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  clearRecentIds,
  loadRecentIds,
  pushRecentId,
  resolveRecentMeals,
  saveRecentIds,
} from '../lib/recentMeals'
import type { Meal } from '../types'

/** 最近浏览 Hook 返回结构 */
interface UseRecentMealsResult {
  /** 最近浏览的菜品（按浏览时间倒序，已下线的跳过） */
  recentMeals: Meal[]
  /** 记录一次浏览（打开详情时调用） */
  record: (mealId: string) => void
  /** 清空浏览记录 */
  clear: () => void
}

/**
 * 最近浏览 Hook：把打开过的菜品 id 记进 localStorage（最多 50 条）。
 * 只存 id，菜谱内容始终来自数据源；数据更新后消失的菜会自动从列表里隐去。
 */
export default function useRecentMeals(meals: Meal[]): UseRecentMealsResult {
  const [ids, setIds] = useState<string[]>(loadRecentIds)

  // 变动即持久化：刷新 / 退出后回来仍能看到看过的菜
  useEffect(() => {
    saveRecentIds(ids)
  }, [ids])

  const record = useCallback((mealId: string) => {
    setIds((prev) => pushRecentId(prev, mealId))
  }, [])

  const clear = useCallback(() => {
    setIds([])
    clearRecentIds()
  }, [])

  const recentMeals = useMemo(() => resolveRecentMeals(meals, ids), [meals, ids])

  return { recentMeals, record, clear }
}
