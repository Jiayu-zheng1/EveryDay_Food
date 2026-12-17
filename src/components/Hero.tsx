import type { Meal, ModuleKey } from '../types'

/** Hero 区的 props */
interface HeroProps {
  mealCount: number
  onNavigate: (module: ModuleKey) => void
  featuredMeal?: Meal
  onAddMeal?: (meal: Meal) => void
  onOpenMeal?: (meal: Meal) => void
  isAdded?: boolean
}

// 快捷入口卡配置：key 传给 onNavigate 切换全局模块
const QUICK_LINKS: Array<{ key: ModuleKey; title: string; desc: string; action: string }> = [
  { key: 'library', title: '菜谱库', desc: '八大菜系、三餐与做法多维检索', action: '逛菜谱' },
  { key: 'goals', title: '健康目标', desc: '测算 BMR / TDEE，按目标配餐', action: '定目标' },
  { key: 'newyear', title: '家宴聚餐', desc: '四菜一汤、硬菜凉菜一桌配齐', action: '去配宴' },
  { key: 'table', title: '我的餐桌', desc: '多菜食材自动归并成购物清单', action: '看餐桌' },
]

/**
 * 首页首屏：左标题 + 主行动，右「今日推荐」卡；下方四个模块快捷入口
 * 纯展示组件：特选菜与导航回调来自 App，无滚动视差与装饰光效
 */
export default function Hero({
  mealCount,
  onNavigate,
  featuredMeal,
  onAddMeal,
  onOpenMeal,
  isAdded = false,
}: HeroProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-4 pt-10 sm:px-6 sm:pt-14">
      <div className="grid items-start gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
        {/* 左侧：标题、说明、行动 */}
        <div>
          <h1 className="text-[34px] font-extrabold leading-[1.14] tracking-[-0.02em] text-snow sm:text-5xl lg:text-[56px]">
            今天吃什么？
            <span className="mt-2 block text-[0.72em] font-bold leading-snug text-grape">
              热量、营养与做法全替你算好了。
            </span>
          </h1>
          <p className="mt-5 max-w-[54ch] text-[15.5px] leading-[1.75] text-mist">
            八大菜系 <strong className="font-semibold text-snow">{mealCount}</strong> 道健康食谱，每道菜的蛋白质、碳水、脂肪都按食材算好。选个目标或直接生成今日三餐，照着做就好。
          </p>

          <div className="mt-6 flex flex-wrap gap-x-7 gap-y-2.5 text-[12.5px] text-mist">
            <span>
              <b className="mr-1 text-[15px] font-bold text-snow tabular-nums">{mealCount}</b>道食谱
            </span>
            <span>
              <b className="mr-1 text-[15px] font-bold text-snow tabular-nums">8</b>大分类
            </span>
            <span>
              <b className="mr-1 text-[15px] font-bold text-snow tabular-nums">14</b>种菜系
            </span>
            <span>
              <b className="mr-1 text-[15px] font-bold text-snow tabular-nums">20</b>种做法
            </span>
          </div>

          <div className="mt-7 flex flex-wrap gap-2.5">
            <a
              href="#daily"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-grape px-5 text-sm font-bold text-white shadow-[0_1px_2px_rgba(20,24,21,0.06)] transition-colors hover:bg-berry"
            >
              生成今日搭配
            </a>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-line bg-surface px-5 text-sm font-bold text-snow transition-colors hover:border-line-strong hover:bg-surface-2"
            >
              定个健康目标
            </button>
          </div>
        </div>

        {/* 右侧：今日推荐卡 */}
        <aside className="glass-card p-6" aria-labelledby="featured-title">
          <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
            <h2 id="featured-title" className="text-base font-bold text-snow">
              今日推荐
            </h2>
            {featuredMeal ? (
              <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-grape">
                每份 {featuredMeal.kcal} kcal
              </span>
            ) : (
              <span className="text-[11.5px] text-mist">加载中</span>
            )}
          </div>

          {featuredMeal ? (
            <>
              <div className="mt-4 flex items-start gap-3.5">
                <button
                  type="button"
                  onClick={() => onOpenMeal?.(featuredMeal)}
                  aria-label={`查看做法：${featuredMeal.name}`}
                  className="grid size-14 shrink-0 cursor-pointer place-items-center rounded-2xl bg-surface-2 text-3xl transition-colors hover:bg-accent-soft"
                >
                  {featuredMeal.emoji}
                </button>
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenMeal?.(featuredMeal)}
                    className="block cursor-pointer text-left text-[17px] font-bold leading-snug text-snow transition-colors hover:text-grape"
                  >
                    {featuredMeal.name}
                  </button>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-mist">
                    {featuredMeal.desc}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-surface-2 px-3 py-2">
                  <div className="text-[11px] text-mist">蛋白质</div>
                  <div className="mt-0.5 text-[15px] font-bold text-snow tabular-nums">
                    {featuredMeal.nutrition.protein} g
                  </div>
                </div>
                <div className="rounded-xl bg-surface-2 px-3 py-2">
                  <div className="text-[11px] text-mist">碳水</div>
                  <div className="mt-0.5 text-[15px] font-bold text-snow tabular-nums">
                    {featuredMeal.nutrition.carbs} g
                  </div>
                </div>
                <div className="rounded-xl bg-surface-2 px-3 py-2">
                  <div className="text-[11px] text-mist">脂肪</div>
                  <div className="mt-0.5 text-[15px] font-bold text-snow tabular-nums">
                    {featuredMeal.nutrition.fat} g
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
                <button
                  type="button"
                  onClick={() => onOpenMeal?.(featuredMeal)}
                  className="cursor-pointer text-xs font-bold text-grape transition-colors hover:text-berry"
                >
                  查看做法与食材 →
                </button>
                {onAddMeal && (
                  <button
                    type="button"
                    onClick={() => onAddMeal(featuredMeal)}
                    aria-pressed={isAdded}
                    className={`min-h-[36px] cursor-pointer rounded-[10px] px-3.5 text-xs font-bold transition-colors ${
                      isAdded
                        ? 'bg-grape text-white'
                        : 'border border-line bg-surface text-snow hover:border-grape hover:bg-accent-soft hover:text-grape'
                    }`}
                  >
                    {isAdded ? '已加入餐桌 ✓' : '加入餐桌 +'}
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="mt-4 h-44 animate-pulse rounded-xl bg-surface-2" aria-hidden="true" />
          )}
        </aside>
      </div>

      {/* 模块快捷入口 */}
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {QUICK_LINKS.map((link) => (
          <button
            key={link.key}
            type="button"
            onClick={() => onNavigate(link.key)}
            className="glass-card group flex cursor-pointer flex-col gap-1 p-4 text-left"
          >
            <span className="flex items-center justify-between gap-2 text-[15px] font-bold text-snow">
              {link.title}
              <span className="text-xs font-semibold text-mist transition-colors group-hover:text-grape">
                {link.action} →
              </span>
            </span>
            <span className="text-xs leading-relaxed text-mist">{link.desc}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
