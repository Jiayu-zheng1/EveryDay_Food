import { describe, expect, it } from 'vitest'
import type { Meal } from '../types'
import {
  isStalePlan,
  loadSavedPlan,
  saveSavedPlan,
  serializePlan,
  clearSavedPlan,
  hydratePlan,
} from './planCache'
import type { PlanSlot } from '../types'

function meal(id: string, name = `菜-${id}`): Meal {
  return {
    id,
    name,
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

const plan: PlanSlot[] = [
  { slot: '早餐', meals: [meal('a'), meal('b')] },
  { slot: '午餐', meals: [meal('c')] },
  { slot: '晚餐', meals: [meal('d'), meal('e')] },
]

const meals = ['a', 'b', 'c', 'd', 'e'].map((id) => meal(id))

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

const META = {
  date: '2026-01-02',
  people: 2,
  mealCounts: { breakfast: 2, lunch: 3, dinner: 3 },
  customActive: true,
}

describe('planCache 序列化与恢复', () => {
  it('只存菜品 id，不存整份菜谱对象', () => {
    const saved = serializePlan(plan, META)
    expect(saved.slots).toEqual([
      { slot: '早餐', mealIds: ['a', 'b'] },
      { slot: '午餐', mealIds: ['c'] },
      { slot: '晚餐', mealIds: ['d', 'e'] },
    ])
    expect(JSON.stringify(saved)).not.toContain('食材 100 克')
  })

  it('恢复时按 id 还原成完整 PlanSlot（顺序与餐次保持一致）', () => {
    const hydrated = hydratePlan(meals, serializePlan(plan, META))
    expect(hydrated?.map((s) => s.slot)).toEqual(['早餐', '午餐', '晚餐'])
    expect(hydrated?.[0].meals.map((m) => m.id)).toEqual(['a', 'b'])
    expect(hydrated?.[2].meals[0].name).toBe('菜-d')
  })

  it('菜库改版后消失的菜被丢弃，整桌都找不到时返回 null', () => {
    const saved = serializePlan(plan, META)
    const partial = hydratePlan([meal('a'), meal('c')], saved)
    expect(partial?.flatMap((s) => s.meals.map((m) => m.id))).toEqual(['a', 'c'])
    expect(hydratePlan([meal('z')], saved)).toBeNull()
    expect(hydratePlan(meals, null)).toBeNull()
  })
})

describe('planCache 读写与失效', () => {
  it('写入后能读回，版本不符或 JSON 损坏时安全返回 null', () => {
    const storage = createMockStorage()
    saveSavedPlan(serializePlan(plan, META), storage)
    expect(loadSavedPlan(storage)?.slots.length).toBe(3)

    const broken = createMockStorage({ 'moments-food-plan-v1': '{oops' })
    expect(loadSavedPlan(broken)).toBeNull()

    const wrongVersion = createMockStorage({
      'moments-food-plan-v1': JSON.stringify({ version: 99, slots: [] }),
    })
    expect(loadSavedPlan(wrongVersion)).toBeNull()
  })

  it('清除后再次读取为 null；写入抛错时不打断交互', () => {
    const storage = createMockStorage()
    saveSavedPlan(serializePlan(plan, META), storage)
    clearSavedPlan(storage)
    expect(loadSavedPlan(storage)).toBeNull()

    const brokenStorage = {
      ...createMockStorage(),
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    } as Storage
    expect(() => clearSavedPlan(brokenStorage)).not.toThrow()
    expect(() => loadSavedPlan(brokenStorage)).not.toThrow()
  })

  it('跨天判定：保存日期不是今天则为历史搭配', () => {
    const saved = serializePlan(plan, META)
    expect(isStalePlan(saved, '2026-01-02')).toBe(false)
    expect(isStalePlan(saved, '2026-01-03')).toBe(true)
    expect(isStalePlan(null, '2026-01-03')).toBe(false)
  })
})
