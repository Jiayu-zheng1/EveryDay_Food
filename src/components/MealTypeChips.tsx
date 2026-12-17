import type { MealTypeFilter } from '../types'

/** 餐次筛选 chips 的 props */
interface MealTypeChipsProps {
  active: MealTypeFilter
  onChange: (mealType: MealTypeFilter) => void
}

// 餐次筛选选项：全部 + 三餐
const MEAL_TYPE_CHIPS: Array<{ key: MealTypeFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'breakfast', label: '早餐' },
  { key: 'lunch', label: '午餐' },
  { key: 'dinner', label: '晚餐' },
]

/**
 * 餐次筛选 chips：与分类 tab 组合过滤（两者都满足才显示）
 * 纯展示组件：当前筛选与回调来自 props
 */
export default function MealTypeChips({ active, onChange }: MealTypeChipsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {MEAL_TYPE_CHIPS.map((chip) => {
        const isActive = active === chip.key
        return (
          <button
            key={chip.key}
            onClick={() => onChange(chip.key)}
            aria-pressed={isActive}
            className={`cursor-pointer rounded-[10px] px-3 py-1.5 text-xs font-semibold transition-colors ${
              isActive
                ? 'bg-accent-soft font-bold text-grape'
                : 'border border-line bg-surface text-mist hover:border-grape/40 hover:text-grape'
            }`}
          >
            {chip.label}
          </button>
        )
      })}
    </div>
  )
}
