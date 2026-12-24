import { describe, expect, it } from 'vitest'
import { clearAppStorage, hasStoredValue, listAppStorageKeys } from './appStorage'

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

describe('hasStoredValue 数据探测', () => {
  it('有值返回 true，缺 key 返回 false，存储抛错也返回 false', () => {
    const storage = createMockStorage({ a: '1' })
    expect(hasStoredValue('a', storage)).toBe(true)
    expect(hasStoredValue('b', storage)).toBe(false)

    const broken = {
      getItem: () => {
        throw new Error('denied')
      },
    } as unknown as Storage
    expect(hasStoredValue('a', broken)).toBe(false)
  })
})

describe('clearAppStorage 清理本地数据', () => {
  it('只清本应用登记的 key，别站数据与无关 key 保留', () => {
    const storage = createMockStorage({
      'moments-food-table-v1': '{"version":1,"items":[]}',
      'moments-food-nutrition-v1': '{}',
      'other-app': 'keep-me',
    })
    const cleared = clearAppStorage(['moments-food-table-v1', 'moments-food-nutrition-v1'], storage)
    expect(cleared).toEqual(['moments-food-table-v1', 'moments-food-nutrition-v1'])
    expect(storage.getItem('other-app')).toBe('keep-me')
    expect(storage.getItem('moments-food-table-v1')).toBeNull()
  })

  it('返回实际清掉的 key 列表（不存在的不计入）', () => {
    const storage = createMockStorage({ a: '1' })
    expect(clearAppStorage(['a', 'missing'], storage)).toEqual(['a'])
  })

  it('存储抛错时不中断，返回空列表', () => {
    const broken = {
      removeItem: () => {
        throw new Error('denied')
      },
    } as unknown as Storage
    expect(() => clearAppStorage(['a'], broken)).not.toThrow()
    expect(clearAppStorage(['a'], broken)).toEqual([])
  })

  it('key 列表去重，避免重复删除', () => {
    expect(listAppStorageKeys(['a', 'a', 'b'])).toEqual(['a', 'b'])
  })
})
