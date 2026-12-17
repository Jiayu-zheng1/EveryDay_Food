import type { Category, CategoryMeta, Meal } from '../types'

/** 食物卡片的 props */
interface MealCardProps {
  meal: Meal
  categoryMeta: Record<Category, CategoryMeta>
  onOpen: (meal: Meal) => void
  /** 不传则不渲染「加入餐桌」按钮 */
  onAdd?: (meal: Meal) => void
  added?: boolean
}

/**
 * 食物卡片：现代白底细边圆角卡
 * 顶部为分类徽章与热量，中部菜名与简介，底部三大营养素浅面分栏 + 加入餐桌
 * 打开详情按钮以拉伸层覆盖全卡，与「加入餐桌」按钮互为兄弟节点，避免嵌套交互
 */
export default function MealCard({
  meal,
  categoryMeta,
  onOpen,
  onAdd,
  added = false,
}: MealCardProps) {
  const meta = categoryMeta[meal.category]
  return (
    <div className="group glass-card relative flex h-full w-full flex-col gap-3 p-5 text-left">
      {/* 拉伸链接：透明按钮覆盖全卡 */}
      <button
        type="button"
        onClick={() => onOpen(meal)}
        aria-label={`查看食谱：${meal.name}`}
        className="absolute inset-0 z-10 cursor-pointer rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-grape"
      />

      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.chip}`}>
          {meta.label}
        </span>
        <span className="shrink-0 text-sm font-bold text-snow tabular-nums">
          {meal.kcal}
          <small className="ml-0.5 text-[11px] font-medium text-mist">kcal</small>
        </span>
      </div>

      <div>
        <h2 className="flex items-start gap-2 text-[17px] font-bold leading-snug text-snow transition-colors group-hover:text-grape">
          <span aria-hidden="true" className="shrink-0 text-lg leading-6">
            {meal.emoji}
          </span>
          <span>{meal.name}</span>
        </h2>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-mist">{meal.desc}</p>
      </div>

      {/* 营养素紧凑分栏 */}
      <div className="mt-auto grid grid-cols-3 gap-1.5 rounded-[10px] bg-surface-2 px-3 py-2 text-[11px] text-mist">
        <span>
          蛋白
          <b className="block text-[13px] font-bold text-snow tabular-nums">{meal.nutrition.protein} g</b>
        </span>
        <span>
          碳水
          <b className="block text-[13px] font-bold text-snow tabular-nums">{meal.nutrition.carbs} g</b>
        </span>
        <span>
          脂肪
          <b className="block text-[13px] font-bold text-snow tabular-nums">{meal.nutrition.fat} g</b>
        </span>
      </div>

      {onAdd && (
        <button
          type="button"
          aria-label={added ? `已加入餐桌：${meal.name}` : `加入餐桌：${meal.name}`}
          aria-pressed={added}
          onClick={(e) => {
            e.stopPropagation()
            onAdd(meal)
          }}
          className={`relative z-20 min-h-[38px] w-full cursor-pointer rounded-[10px] border text-xs font-bold transition-colors ${
            added
              ? 'border-grape bg-grape text-white'
              : 'border-line bg-surface text-snow/80 hover:border-grape hover:bg-accent-soft hover:text-grape'
          }`}
        >
          {added ? '已加入餐桌 ✓' : '加入餐桌'}
        </button>
      )}
    </div>
  )
}
