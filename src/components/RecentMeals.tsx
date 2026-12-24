import MealCard from './MealCard'
import Reveal from './Reveal'
import type { Category, CategoryMeta, Meal } from '../types'

interface RecentMealsProps {
  meals: Meal[]
  categoryMeta: Record<Category, CategoryMeta>
  onOpen: (meal: Meal) => void
  onAdd?: (meal: Meal) => void
  addedIds: Set<string>
  onClear: () => void
}

/**
 * 「最近看过」横滑条：记录打开过的菜品（最多 50 道，存在本机浏览器）。
 * 只存 id，因此菜谱更新或下架后不会展示过期内容；无可展示内容时整块不渲染。
 */
export default function RecentMeals({
  meals,
  categoryMeta,
  onOpen,
  onAdd,
  addedIds,
  onClear,
}: RecentMealsProps) {
  if (meals.length === 0) return null

  return (
    <section id="recent" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-6 sm:px-6">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-[-0.015em] text-snow sm:text-2xl">
              最近看过
            </h2>
            <p className="mt-1 text-[13px] text-mist">
              本机保存 {meals.length} 道，退出浏览器再回来仍在这里
            </p>
          </div>
          <button
            type="button"
            onClick={onClear}
            className="inline-flex min-h-[36px] cursor-pointer items-center rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-mist transition-colors hover:border-tangerine hover:text-tangerine"
          >
            清空记录
          </button>
        </div>
      </Reveal>

      {/* 横向滚动条：卡片宽度固定，手机也能一屏扫过 */}
      <div className="-mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:px-0">
        {meals.map((meal) => (
          <div key={meal.id} className="w-[268px] shrink-0 snap-start">
            <MealCard
              meal={meal}
              categoryMeta={categoryMeta}
              onOpen={onOpen}
              onAdd={onAdd}
              added={addedIds.has(meal.id)}
            />
          </div>
        ))}
      </div>
    </section>
  )
}
