import { describe, expect, it } from 'vitest'
import type { Meal } from '../types'
import {
  RECENT_LIMIT,
  clearRecentIds,
  loadRecentIds,
  pushRecentId,
  resolveRecentMeals,
  saveRecentIds,
} from './recentMeals'

function meal(id: string): Meal {
  return {
    id,
    name: `菜-${id}`,
    category: 'home',
    cuisine: 'generic',
    emoji: '🍲',
    kcal: 300,
    desc: '',
    ingredients: ['食材 100 克'],
    steps: ['炒熟'],
    nutrition: { protein: 20, carbs: 30, fat: 10 },
    per100g: { protein: 10, carbs: 15, fat: 5 },
    servingSize: { amount: 200, unit: 'g' },
    mealType: ['lunch'],
  }
}

function createMockStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial))
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
  }
}

describe('pushRecentId 最近浏览顺序', () => {
  it('新菜插到最前，重复浏览同一道菜只前移不重复记录', () => {
    let ids = pushRecentId([], 'a')
    ids = pushRecentId(ids, 'b')
    ids = pushRecentId(ids, 'a')
    expect(ids).toEqual(['a', 'b'])
  })

  it('超过上限时丢弃最旧的一条', () => {
    let ids: string[] = []
    for (let i = 0; i < RECENT_LIMIT + 5; i += 1) ids = pushRecentId(ids, `m${i}`)
    expect(ids.length).toBe(RECENT_LIMIT)
    expect(ids[0]).toBe(`m${RECENT_LIMIT + 4}`)
    expect(ids).not.toContain('m0')
  })

  it('空 id 与非法上限不会破坏已有记录', () => {
    expect(pushRecentId(['a'], '')).toEqual(['a'])
    expect(pushRecentId(['a', 'b'], 'c', 0)).toEqual(['a', 'b'])
  })
})

describe('recentMeals 持久化', () => {
  it('写入后能读回；损坏或非数组数据回退为空', () => {
    const storage = createMockStorage()
    saveRecentIds(['x', 'y'], storage)
    expect(loadRecentIds(storage)).toEqual(['x', 'y'])

    expect(loadRecentIds(createMockStorage({ 'moments-food-recent-v1': 'oops' }))).toEqual([])
    expect(loadRecentIds(createMockStorage({ 'moments-food-recent-v1': '{"a":1}' }))).toEqual([])
  })

  it('清除后为空；存储抛错时不抛异常', () => {
    const storage = createMockStorage()
    saveRecentIds(['x'], storage)
    clearRecentIds(storage)
    expect(loadRecentIds(storage)).toEqual([])

    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    } as unknown as Storage
    expect(loadRecentIds(broken)).toEqual([])
    expect(() => saveRecentIds(['x'], broken)).not.toThrow()
    expect(() => clearRecentIds(broken)).not.toThrow()
  })

  it('保存空列表等价于清空，不留空 key', () => {
    const storage = createMockStorage()
    saveRecentIds(['a'], storage)
    expect(storage.length).toBe(1)
    saveRecentIds([], storage)
    expect(storage.length).toBe(0)
  })

  it('恢复时按记录顺序给出菜品，找不到的 id 直接跳过', () => {
    const meals = [meal('a'), meal('b')]
    expect(resolveRecentMeals(meals, ['b', 'gone', 'a']).map((m) => m.id)).toEqual(['b', 'a'])
  })
})
