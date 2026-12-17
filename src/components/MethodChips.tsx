import type { MethodFilter } from '../types'
import { METHODS } from '../lib/tags'

/** 做法筛选 chips 的 props */
interface MethodChipsProps {
  active: MethodFilter
  onChange: (method: MethodFilter) => void
}

/** 做法筛选选项：全部 + METHODS 枚举（值即中文标签） */
const METHOD_CHIPS: MethodFilter[] = ['all', ...METHODS]

/**
 * 做法筛选 chips：与分类 / 餐次 / 菜系 / 口味筛选组合过滤
 * 圆角胶囊样式与 MealTypeChips 一致（无数量角标），超出换行
 */
export default function MethodChips({ active, onChange }: MethodChipsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {METHOD_CHIPS.map((method) => {
        const isActive = active === method
        return (
          <button
            key={method}
            onClick={() => onChange(method)}
            aria-pressed={isActive}
            className={`cursor-pointer rounded-[10px] px-3 py-1.5 text-xs font-semibold transition-colors ${
              isActive
                ? 'bg-accent-soft font-bold text-grape'
                : 'border border-line bg-surface text-mist hover:border-grape/40 hover:text-grape'
            }`}
          >
            {method === 'all' ? '全部' : method}
          </button>
        )
      })}
    </div>
  )
}
