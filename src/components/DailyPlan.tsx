import type { Category, CategoryMeta, Meal, MealType, PlanSlot } from '../types'

/** 今日三餐搭配（结果区）的 props */
interface DailyPlanProps {
  plan: PlanSlot[]
  /** 数据加载中（全量食谱未就绪） */
  loading: boolean
  /** 人数：分量按每多一人每道菜 +200g 线性换算；kcal 按 × people 换算 */
  people: number
  /** 全天合计热量（单份，1 人份原始值） */
  totalKcal: number
  categoryMeta: Record<Category, CategoryMeta>
  /** 可选：点击某道菜打开做法详情弹窗 */
  onOpen?: (meal: Meal) => void
  /** 可选：每道菜旁的「加入餐桌」按钮（不传则不渲染） */
  onAdd?: (meal: Meal) => void
  addedIds?: Set<string>
  /** 可选：单道菜独立置换回调 */
  onReplaceDish?: (slot: MealType, mealId: string) => void
}

const MEAL_TYPE_OF_SLOT: Record<PlanSlot['slot'], MealType> = {
  早餐: 'breakfast',
  午餐: 'lunch',
  晚餐: 'dinner',
}

/**
 * 今日三餐搭配（结果区）：早餐 / 午餐 / 晚餐三张现代卡片 + 全天合计条
 * 人口数换算：每道菜分量 = servingSize.amount + (people - 1) × 200g；
 * 餐卡小计与全天合计 = 单份 kcal × people，单人份时隐藏换算说明
 */
export default function DailyPlan({
  plan,
  loading,
  people,
  totalKcal,
  categoryMeta,
  onOpen,
  onAdd,
  addedIds,
  onReplaceDish,
}: DailyPlanProps) {
  const portionLabel = (meal: Meal): string => {
    // 每多一人每道菜 +200g（线性增量，不按人数翻倍）；1 人时即原始单份量
    const amount = meal.servingSize.amount + (people - 1) * 200
    const unit = meal.servingSize.unit
    return people > 1 ? `${people} 人份 · 每份 ${amount}${unit}` : `每份 ${amount}${unit}`
  }

  // 全天三大营养素合计（单份；展示时按 people 换算）
  const macroTotal = plan.reduce(
    (acc, item) => {
      for (const meal of item.meals) {
        acc.protein += meal.nutrition.protein
        acc.carbs += meal.nutrition.carbs
        acc.fat += meal.nutrition.fat
      }
      return acc
    },
    { protein: 0, carbs: 0, fat: 0 }
  )

  return (
    <>
      {/* 三顿饭：key 随搭配变化，换一批时重新挂载 */}
      <div
        key={plan.map((item) => item.meals.map((m) => m.id).join('-')).join('|') || 'loading'}
        className="mt-5 grid items-start gap-4 md:grid-cols-3"
      >
        {loading
          ? [0, 1, 2].map((i) => (
              <div key={i} className="h-48 animate-pulse rounded-[20px] border border-line bg-surface" />
            ))
          : plan.map((item) => {
              // 该餐小计（单份，所有菜原始 kcal 求和）
              const subtotal = item.meals.reduce((s, m) => s + m.kcal, 0)
              const first = item.meals[0]
              const meta = first ? categoryMeta[first.category] : null
              return (
                <article key={item.slot} className="glass-card flex flex-col p-5">
                  {/* 顶部：餐次 + 本餐热量 */}
                  <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                    <h3 className="flex items-baseline gap-2 text-[16px] font-extrabold text-snow">
                      {item.slot}
                      {meta && (
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-bold ${meta.chip}`}>
                          {meta.label}
                        </span>
                      )}
                    </h3>
                    <span className="shrink-0 text-[12.5px] text-mist tabular-nums">
                      <b className="text-[15px] font-bold text-snow">{subtotal * people}</b> kcal
                    </span>
                  </div>

                  {/* 该餐的多道菜 */}
                  {item.meals.length === 0 ? (
                    <p className="mt-3 text-xs text-mist">该餐暂无匹配菜谱，试试调整筛选或换一批</p>
                  ) : (
                    <ul className="flex-1">
                      {item.meals.map((meal) => {
                        const added = addedIds?.has(meal.id) ?? false
                        return (
                          <li
                            key={meal.id}
                            className={`relative border-b border-surface-2 py-3 last:border-b-0 ${
                              onOpen ? 'cursor-pointer' : ''
                            }`}
                          >
                            {/* 拉伸按钮：覆盖整行打开做法详情 */}
                            {onOpen && (
                              <button
                                type="button"
                                aria-label={`查看做法：${meal.name}`}
                                onClick={() => onOpen(meal)}
                                className="absolute inset-0 z-[1] cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-grape"
                              />
                            )}

                            <div className="flex items-baseline justify-between gap-3">
                              <span className="flex min-w-0 items-center gap-2">
                                <span aria-hidden="true" className="shrink-0 text-lg leading-none">
                                  {meal.emoji}
                                </span>
                                <span className="truncate text-[15px] font-bold leading-snug text-snow">
                                  {meal.name}
                                </span>
                              </span>
                              <span className="shrink-0 text-[13px] font-bold text-snow tabular-nums">
                                {meal.kcal}
                                <small className="ml-0.5 text-[10.5px] font-medium text-mist">kcal</small>
                              </span>
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pl-7 text-[11.5px] text-mist tabular-nums">
                              <span>{portionLabel(meal)}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                P {meal.nutrition.protein} · C {meal.nutrition.carbs} · F{' '}
                                {meal.nutrition.fat}
                              </span>
                            </div>

                            <div className="relative z-10 mt-2 flex items-center gap-1.5 pl-7">
                              {onReplaceDish && (
                                <button
                                  type="button"
                                  aria-label={`换一道：${meal.name}`}
                                  title="单道换菜"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    onReplaceDish(MEAL_TYPE_OF_SLOT[item.slot], meal.id)
                                  }}
                                  className="cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-snow/70 transition-colors hover:border-grape hover:bg-accent-soft hover:text-grape"
                                >
                                  换一道
                                </button>
                              )}
                              {onAdd && (
                                <button
                                  type="button"
                                  aria-label={added ? `已加入餐桌：${meal.name}` : `加入餐桌：${meal.name}`}
                                  aria-pressed={added}
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    onAdd(meal)
                                  }}
                                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                                    added
                                      ? 'bg-grape text-white'
                                      : 'border border-line bg-surface text-snow/70 hover:border-grape hover:bg-accent-soft hover:text-grape'
                                  }`}
                                >
                                  {added ? '已加入 ✓' : '加入餐桌 +'}
                                </button>
                              )}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}

                  {/* 该餐小计 */}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-[11.5px] text-mist">
                    <span>小计</span>
                    <span className="font-bold text-snow tabular-nums">
                      {subtotal * people} kcal
                      {people > 1 && (
                        <span className="ml-1 font-normal text-mist">（单份 {subtotal} kcal）</span>
                      )}
                    </span>
                  </div>
                </article>
              )
            })}
      </div>

      {/* 全天合计条 */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-surface-2 px-5 py-3.5">
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[12.5px] text-mist">
          <span>
            全天合计（{people} 人份）
            <b className="ml-2 text-[20px] font-extrabold text-snow tabular-nums">
              {loading ? '--' : totalKcal * people}
            </b>
            <span className="ml-1 text-[11.5px]">kcal</span>
          </span>
          {people > 1 && (
            <span className="text-[11.5px]">
              单份 {totalKcal} kcal · 每道菜每多 1 人 +200g
            </span>
          )}
          {!loading && plan.length > 0 && (
            <span className="text-[11.5px] tabular-nums">
              蛋白 {macroTotal.protein * people} g · 碳水 {macroTotal.carbs * people} g · 脂肪{' '}
              {macroTotal.fat * people} g
            </span>
          )}
        </div>
        {onAdd && (
          <button
            type="button"
            onClick={() => {
              plan.forEach((item) => item.meals.forEach((m) => onAdd(m)))
            }}
            className="min-h-[36px] cursor-pointer rounded-[10px] border border-line bg-surface px-3.5 text-xs font-bold text-snow transition-colors hover:border-grape hover:bg-accent-soft hover:text-grape"
          >
            一键将三餐全部加入餐桌 →
          </button>
        )}
      </div>
    </>
  )
}
