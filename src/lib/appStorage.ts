/**
 * 本地数据清理：把「本应用写过 localStorage 的 key」集中登记，供顶栏重置按钮一次性清空。
 *
 * 各 key 仍由各自的模块持有（familyTable / planCache / recentMeals / useNutrition / TableModule），
 * 这里只做去重与删除，避免同一字符串在多个文件里各写一份、改一处漏一处。
 */

/** 去重后的 key 列表（保持登记顺序，便于调试时对照） */
export function listAppStorageKeys(keys: readonly string[]): string[] {
  return Array.from(new Set(keys.filter((key) => typeof key === 'string' && key.length > 0)))
}

/** 判断某个 key 当前是否真的存有数据（存储不可用时视为无） */
export function hasStoredValue(
  key: string,
  storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): boolean {
  if (!storage) return false
  try {
    return storage.getItem(key) !== null
  } catch {
    return false
  }
}

/**
 * 删除登记的 key，返回实际清掉的 key 列表。
 * 存储不可用（隐私模式 / 被禁用）或单项抛错时静默跳过，不打断交互。
 */
export function clearAppStorage(
  keys: readonly string[],
  storage: Storage | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): string[] {
  if (!storage) return []
  const cleared: string[] = []
  for (const key of listAppStorageKeys(keys)) {
    try {
      if (storage.getItem(key) === null) continue
      storage.removeItem(key)
      cleared.push(key)
    } catch {
      // 忽略单项异常，继续清理其余 key
    }
  }
  return cleared
}
