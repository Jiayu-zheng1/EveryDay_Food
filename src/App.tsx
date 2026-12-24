import { useEffect, useMemo, useRef, useState } from 'react'
import Header from './components/Header'
import Hero from './components/Hero'
import DailyPlanner from './components/DailyPlanner'
import CategoryTabs from './components/CategoryTabs'
import MealTypeChips from './components/MealTypeChips'
import CuisineChips, { CUISINE_META } from './components/CuisineChips'
import MethodChips from './components/MethodChips'
import FlavorChips from './components/FlavorChips'
import MealCard from './components/MealCard'
import MealModal from './components/MealModal'
import AnnouncementModal from './components/AnnouncementModal'
import Footer from './components/Footer'
import SponsorModal from './components/SponsorModal'
import GoalsModule from './components/GoalsModule'
import Reveal from './components/Reveal'
import ScrollProgress from './components/ScrollProgress'
import BackToTop from './components/BackToTop'
import TableBar from './components/TableBar'
import NewYearDinner from './components/NewYearDinner'
import TableModule, { CHECKED_STORAGE_KEY } from './components/TableModule'
import DataResetModal from './components/DataResetModal'
import RecentMeals from './components/RecentMeals'
import type { StorageItem } from './components/DataResetModal'
import useMeals from './hooks/useMeals'
import useDailyPlanner from './hooks/useDailyPlanner'
import useNutrition from './hooks/useNutrition'
import useFamilyTable from './hooks/useFamilyTable'
import useRecentMeals from './hooks/useRecentMeals'
import { NUTRITION_STORAGE_KEY } from './hooks/useNutrition'
import { clearAppStorage, hasStoredValue } from './lib/appStorage'
import { PLAN_STORAGE_KEY } from './lib/planCache'
import { RECENT_STORAGE_KEY } from './lib/recentMeals'
import { TABLE_STORAGE_KEY } from './lib/familyTable'
import { getCategoryMeta } from './api/meals'
import type {
  Category,
  CategoryFilter,
  CategoryMeta,
  Cuisine,
  CuisineFilter,
  FlavorFilter,
  Meal,
  MealTypeFilter,
  MethodFilter,
  ModuleKey,
  SortKey,
} from './types'

/**
 * 页面容器：负责数据获取与状态管理，展示组件一律通过 props 接收数据
 * 数据全部来自 src/api/meals.js（v1 返回本地数据，将来可直接换真实接口）
 * 热量计算 / BMI / 智能搭配来自 src/lib/nutrition.js（纯算法，可换服务端实现）
 */

/** 合法模块 hash 值 → 模块 key（U11：手写 hash 路由，不引 react-router） */
const MODULE_HASHES: Record<string, ModuleKey> = {
  home: 'home',
  library: 'library',
  goals: 'goals',
  newyear: 'newyear',
  table: 'table',
}

/** 从 location.hash 解析模块；空值 / 非法值（如 #top、#daily 等页面锚点）回退首页 */
function moduleFromHash(hash: string): ModuleKey {
  return MODULE_HASHES[hash.replace(/^#/, '')] ?? 'home'
}

export default function App() {
  const { meals, loading } = useMeals()
  const nutrition = useNutrition()
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all')
  const [mealTypeFilter, setMealTypeFilter] = useState<MealTypeFilter>('all') // 菜谱库餐次筛选
  const [cuisineFilter, setCuisineFilter] = useState<CuisineFilter>('all') // 菜谱库地区筛选（年夜饭生成也按此优先）
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all') // 菜谱库做法筛选
  const [flavorFilter, setFlavorFilter] = useState<FlavorFilter>('all') // 菜谱库口味筛选
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false) // 菜谱库高级筛选折叠抽屉
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null)
  const table = useFamilyTable() // 家庭餐桌：加入 / 移除 / 清空 + 营养汇总
  // 最近浏览：只存 id，退出浏览器后回来仍在（按菜谱库当前数据源解析，扩展库的菜也能还原）
  const recent = useRecentMeals(meals)
  // 清除本地数据弹窗 + 餐桌模块重挂载版本（清空后强制丢弃其内存里的打卡状态）
  const [showResetData, setShowResetData] = useState(false)
  const [tableVersion, setTableVersion] = useState(0)
  // 已加入餐桌的菜 id 集合（MealCard 的 added 状态用）
  const tableItemIds = useMemo(() => new Set(table.items.map((m) => m.id)), [table.items])
  // 菜谱库浏览增强：关键词搜索 / 排序 / 分批渲染
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('default')
  const [visibleCount, setVisibleCount] = useState(24) // 首屏渲染数量，滚动到底步进 +24
  const sentinelRef = useRef<HTMLDivElement | null>(null) // 网格末尾哨兵：进入视口时加载更多
  // 模块化视图：home 首页 / library 菜谱库 / newyear 年夜饭 / table 我的餐桌
  // 与 URL hash 同步（#home/#library/#newyear/#table，U11 手写路由）：
  // 初始读 hash 定模块 → 刷新保持；导航写 hash → 链接可分享；监听 hashchange → 前进/后退同步
  const [activeModule, setActiveModule] = useState<ModuleKey>(() =>
    moduleFromHash(window.location.hash)
  )
  const [showHeaderSponsor, setShowHeaderSponsor] = useState(false)

  // 首页特选菜（优选高分代表菜）
  const featuredMeal = useMemo(() => {
    if (meals.length === 0) return undefined
    return (
      meals.find((m) => m.name.includes('三文鱼') || m.name.includes('鲈鱼') || m.name.includes('鸡胸')) ??
      meals[0]
    )
  }, [meals])

  // 首页精选食谱流（四大分类各取两道）
  const curatedMeals = useMemo(() => {
    if (meals.length === 0) return []
    const categories: Category[] = ['fat-loss', 'muscle-gain', 'maintain', 'nutrition']
    const result: Meal[] = []
    for (const cat of categories) {
      const match = meals.filter((m) => m.category === cat)
      if (match.length > 0) result.push(match[0])
      if (match.length > 1) result.push(match[1])
    }
    return result.slice(0, 8)
  }, [meals])
  // hash 变化（浏览器前进/后退、手改地址、外部链接）时同步模块状态；
  // 非模块 hash（#top / #calculator 等页面锚点）忽略，避免锚点滚动打断当前模块
  useEffect(() => {
    const onHashChange = () => setActiveModule(moduleFromHash(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // 今日搭配只做随机生成，与健康目标 / 智能搭配完全解耦（智能搭配只在健康目标页展示）
  const planner = useDailyPlanner({ meals })

  // 分类展示元信息（来自 API 模块，不直接 import 数据文件）
  const categoryMeta: Record<Category, CategoryMeta> = getCategoryMeta()

  // 菜谱库：分类 tab 与餐次 chips 组合过滤 → 关键词搜索 → 排序（默认保持原序）
  const visibleMeals = useMemo(() => {
    const q = search.trim()
    const filtered = meals.filter((meal) => {
      const categoryOk = activeCategory === 'all' || meal.category === activeCategory
      const typeOk =
        mealTypeFilter === 'all' || (meal.mealType ?? []).includes(mealTypeFilter)
      const cuisineOk =
        !cuisineFilter || cuisineFilter === 'all' || meal.cuisine === cuisineFilter
      const methodOk =
        methodFilter === 'all' || (meal.methods ?? []).includes(methodFilter)
      const flavorOk =
        flavorFilter === 'all' || (meal.flavors ?? []).includes(flavorFilter)
      if (!categoryOk || !typeOk || !cuisineOk || !methodOk || !flavorOk) return false
      // 中文直接 includes 匹配菜名、简介或食材（食材匹配支持「冰箱搜菜」）
      if (!q) return true
      return (
        (meal.name ?? '').includes(q) ||
        (meal.desc ?? '').includes(q) ||
        (meal.ingredients ?? []).some((ing) => ing.includes(q))
      )
    })
    if (sortKey === 'default') return filtered
    const sorted = [...filtered] // 复制后再排序，避免原地修改数据源
    if (sortKey === 'kcal-asc') sorted.sort((a, b) => a.kcal - b.kcal)
    else if (sortKey === 'kcal-desc') sorted.sort((a, b) => b.kcal - a.kcal)
    else if (sortKey === 'protein-desc')
      sorted.sort((a, b) => (b.nutrition?.protein ?? 0) - (a.nutrition?.protein ?? 0))
    return sorted
  }, [meals, activeCategory, mealTypeFilter, cuisineFilter, methodFilter, flavorFilter, search, sortKey])

  // 分批渲染：哨兵进入视口时追加 24 道；数据到底后停止观察
  // 依赖包含筛选/搜索/排序：网格 key 变化会整体重建（哨兵换成新元素），
  // 若只依赖 visibleCount/length，旧 observer 会一直盯着已脱离 DOM 的旧哨兵
  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    if (visibleCount >= visibleMeals.length) return // 已全部渲染，无需再观察
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) setVisibleCount((c) => c + 24)
      },
      { rootMargin: '300px' } // 提前 300px 触发，滚动体验更顺滑
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [visibleCount, visibleMeals.length, activeCategory, mealTypeFilter, cuisineFilter, methodFilter, flavorFilter, search, sortKey])

  // 筛选 / 搜索 / 排序变化时，从第一页重新分批渲染
  useEffect(() => {
    setVisibleCount(24)
  }, [activeCategory, mealTypeFilter, cuisineFilter, methodFilter, flavorFilter, search, sortKey])

  // 各分类的食物数量（tab 角标用）
  const counts = useMemo(() => {
    const result = { all: meals.length } as Record<CategoryFilter, number>
    for (const key of Object.keys(categoryMeta)) {
      result[key as Category] = meals.filter((meal) => meal.category === key).length
    }
    return result
  }, [meals, categoryMeta])

  // 各菜系的食物数量（地区筛选 chips 角标用）
  const cuisineCounts = useMemo(() => {
    const result = { all: meals.length } as Record<CuisineFilter, number>
    for (const key of Object.keys(CUISINE_META)) {
      if (key !== 'all') result[key as Cuisine] = meals.filter((m) => m.cuisine === key).length
    }
    return result
  }, [meals])

  // 跨分类同名变体数（U8）：全库按菜名统计，MealModal 展示「同款变体 N 个」供对比做法
  const nameVariantCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const meal of meals) {
      counts.set(meal.name, (counts.get(meal.name) ?? 0) + 1)
    }
    return counts
  }, [meals])

  // 统一打开详情入口：打开即记入「最近看过」（弹窗内切换变体同样记录）
  const openMeal = (meal: Meal) => {
    setSelectedMeal(meal)
    recent.record(meal.id)
  }

  // 本应用写过的 localStorage key：清除弹窗按此逐项列出并清空
  const storageItems: StorageItem[] = useMemo(() => {
    const defs = [
      { label: '今日三餐搭配', key: PLAN_STORAGE_KEY },
      { label: '最近看过', key: RECENT_STORAGE_KEY },
      { label: '我的餐桌', key: TABLE_STORAGE_KEY },
      { label: '购物清单打卡', key: CHECKED_STORAGE_KEY },
      { label: '健康目标与智能搭配', key: NUTRITION_STORAGE_KEY },
    ]
    return defs.map((item) => ({
      ...item,
      // 逐项探测是否真有数据：清除后即时变「无」，避免用户以为没清干净
      present: hasStoredValue(item.key),
    }))
    // showResetData 变化时重算：每次打开弹窗都反映最新状态
  }, [showResetData, table.items, recent.recentMeals, planner.plan])

  // 清除本地数据：先清 localStorage，再把各模块内存状态一并归零（各 reset 内部幂等）
  const handleClearAll = () => {
    clearAppStorage(storageItems.map((item) => item.key))
    table.clear()
    planner.reset()
    recent.clear()
    nutrition.reset()
    setTableVersion((v) => v + 1)
  }

  // 模块导航：切换视图、写入 URL hash（可分享 / 刷新保持）
  // scrollToId 传入时（如「今日搭配」入口 → #daily 搭配区）：等 React 提交新模块后平滑滚动到目标区，
  // 否则回到页面顶部（'instant' 立即回顶，不触发平滑滚动动画）
  const navigate = (module: ModuleKey, scrollToId?: string) => {
    setActiveModule(module)
    // 直接赋值 location.hash 触发 hashchange 事件，由监听器同步 state；
    // 已是当前 hash 则跳过赋值，避免无谓事件与历史记录
    if (window.location.hash !== `#${module}`) {
      window.location.hash = `#${module}`
    }
    if (scrollToId) {
      // 双 rAF：等新模块 DOM 挂载且布局稳定后再滚动（切换模块瞬间目标元素尚不存在）
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.getElementById(scrollToId)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          })
        })
      })
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }

  return (
    <div id="top" className="min-h-screen bg-ink font-sans text-snow relative">
      <ScrollProgress />
      <Header
        activeModule={activeModule}
        tableCount={table.items.length}
        onNavigate={(module) => navigate(module, module === 'home' ? 'daily' : undefined)}
        onOpenSponsor={() => setShowHeaderSponsor(true)}
        onOpenReset={() => setShowResetData(true)}
      />

      <main>
        {/* 首页模块：Hero（精简）+ 「生成今日搭配」功能区（热量计算器已移至健康目标模块） */}
        {activeModule === 'home' && (
          <>
            <Hero
              mealCount={meals.length}
              onNavigate={navigate}
              featuredMeal={featuredMeal}
              onAddMeal={table.add}
              onOpenMeal={openMeal}
              isAdded={featuredMeal ? tableItemIds.has(featuredMeal.id) : false}
            />

            <DailyPlanner
              people={planner.people}
              onPeopleChange={planner.setPeople}
              mealCounts={planner.mealCounts}
              onMealCountChange={planner.setMealCount}
              plan={planner.plan}
              loading={planner.loading}
              totalKcal={planner.totalKcal}
              categoryMeta={categoryMeta}
              onGenerate={planner.generate}
              onShuffle={planner.shuffle}
              onReset={planner.reset}
              stale={planner.stale}
              onOpen={openMeal}
              onAdd={table.add}
              addedIds={tableItemIds}
              onReplaceDish={planner.replaceDish}
              activeGoal={nutrition.submitted ? nutrition.results.goal : undefined}
              targetKcal={nutrition.submitted ? nutrition.results.targetKcal : undefined}
              onNavigateToGoals={() => navigate('goals')}
            />

            {/* 最近看过：本机保存的浏览历史，退出浏览器后仍在 */}
            <RecentMeals
              meals={recent.recentMeals}
              categoryMeta={categoryMeta}
              onOpen={openMeal}
              onAdd={table.add}
              addedIds={tableItemIds}
              onClear={recent.clear}
            />

            {/* 首页精选食谱流 */}
            {curatedMeals.length > 0 && (
              <section className="mx-auto max-w-6xl px-4 pb-6 pt-8 sm:px-6">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-extrabold tracking-[-0.015em] text-snow sm:text-[28px]">
                      精选好菜
                    </h2>
                    <p className="mt-1 text-[13px] text-mist">
                      从 {meals.length} 道食谱中精选高分好菜，点击查看做法与营养
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('library')}
                    className="inline-flex min-h-[40px] cursor-pointer items-center rounded-xl border border-line bg-surface px-4 text-xs font-bold text-snow/80 transition-colors hover:border-grape hover:bg-accent-soft hover:text-grape"
                  >
                    查看全部 {meals.length} 道食谱 →
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {curatedMeals.map((meal) => (
                    <MealCard
                      key={meal.id}
                      meal={meal}
                      categoryMeta={categoryMeta}
                      onOpen={openMeal}
                      onAdd={table.add}
                      added={tableItemIds.has(meal.id)}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* 健康目标模块：热量计算器（BMI / 每日目标 / 智能搭配）+ 智能搭配结果（本页下方）+ 目标菜谱浏览 */}
        {activeModule === 'goals' && (
          <GoalsModule
            meals={meals}
            form={nutrition.form}
            update={nutrition.update}
            results={nutrition.results}
            submitted={nutrition.submitted}
            mealSplit={nutrition.mealSplit}
            bmi={nutrition.bmi}
            suggestedGoal={nutrition.suggestedGoal}
            onSubmit={nutrition.submit}
            onGenerate={() => nutrition.generatePlan(meals)}
            hasSmartPlan={nutrition.smartPlan !== null}
            smartPlan={nutrition.smartPlan}
            error={nutrition.error}
            onReset={nutrition.reset}
            categoryMeta={categoryMeta}
            onOpen={openMeal}
            onAdd={table.add}
            addItemIds={tableItemIds}
          />
        )}

        {/* 菜谱库模块：分类 tab + 餐次 chips + 卡片网格（筛选/搜索/排序/分批渲染逻辑全部保留） */}
        {activeModule === 'library' && (
        <section id="library" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10 sm:px-6">
          <div>
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-extrabold tracking-[-0.015em] text-snow sm:text-[28px]">
                    菜谱库
                  </h1>
                  <p className="mt-1 text-[13px] text-mist">
                    独立浏览全部做法，支持分类、餐次、菜系、做法与口味组合筛选
                  </p>
                </div>
                <span className="shrink-0 text-[13px] text-mist">
                  共 <strong className="font-bold text-snow tabular-nums">{visibleMeals.length}</strong> 道
                </span>
              </div>
            </Reveal>

            <Reveal delay={100}>
              <div className="mt-6">
                {/* 搜索 + 排序：400 道里快速定位 */}
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <label className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 transition-colors focus-within:border-accent focus-within:shadow-[0_0_0_3px_rgba(31,107,79,0.12)] sm:max-w-sm">
                    <span aria-hidden="true" className="text-xs font-semibold text-mist">搜</span>
                    <input
                      name="meal-search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="搜索菜名、简介或食材…"
                      className="w-full bg-transparent text-sm text-snow placeholder:text-mist focus:outline-none"
                    />
                  </label>
                  <select
                    name="meal-sort"
                    value={sortKey}
                    onChange={(e) => setSortKey(e.target.value as SortKey)}
                    aria-label="排序方式"
                    className="shrink-0 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium text-snow focus:outline-none"
                  >
                    <option value="default">默认排序</option>
                    <option value="kcal-asc">热量从低到高</option>
                    <option value="kcal-desc">热量从高到低</option>
                    <option value="protein-desc">蛋白质从高到低</option>
                  </select>
                </div>
                <CategoryTabs
                  active={activeCategory}
                  counts={counts}
                  categoryMeta={categoryMeta}
                  onChange={setActiveCategory}
                />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <MealTypeChips active={mealTypeFilter} onChange={setMealTypeFilter} />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedFilters((prev) => !prev)}
                      aria-expanded={showAdvancedFilters}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-xs font-semibold transition-colors ${
                        showAdvancedFilters || (cuisineFilter !== 'all' || methodFilter !== 'all' || flavorFilter !== 'all')
                          ? 'border-grape bg-accent-soft font-bold text-grape'
                          : 'border-line bg-surface text-mist hover:border-line-strong hover:text-snow'
                      }`}
                    >
                      <span>菜系 · 做法 · 口味</span>
                      {(cuisineFilter !== 'all' || methodFilter !== 'all' || flavorFilter !== 'all') && (
                        <span className="grid size-4 place-items-center rounded-full bg-grape text-[10px] font-bold text-white">
                          {(cuisineFilter !== 'all' ? 1 : 0) + (methodFilter !== 'all' ? 1 : 0) + (flavorFilter !== 'all' ? 1 : 0)}
                        </span>
                      )}
                      <span className="text-[10px]">{showAdvancedFilters ? '▲' : '▼'}</span>
                    </button>
                    {(activeCategory !== 'all' || mealTypeFilter !== 'all' || cuisineFilter !== 'all' || methodFilter !== 'all' || flavorFilter !== 'all' || search.trim() !== '') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('')
                          setActiveCategory('all')
                          setMealTypeFilter('all')
                          setCuisineFilter('all')
                          setMethodFilter('all')
                          setFlavorFilter('all')
                        }}
                        className="cursor-pointer rounded-[10px] border border-line bg-surface px-3 py-2 text-xs font-semibold text-mist transition-colors hover:border-grape hover:text-grape"
                      >
                        清空筛选
                      </button>
                    )}
                  </div>
                </div>

                {/* 高级筛选抽屉（展开显示菜系/做法/口味） */}
                {showAdvancedFilters && (
                  <div className="glass-card mt-3 space-y-4 rounded-[18px] p-4">
                    <div>
                      <div className="mb-2 text-xs font-semibold text-mist">地区菜系</div>
                      <CuisineChips active={cuisineFilter} counts={cuisineCounts} onChange={setCuisineFilter} />
                    </div>
                    <div>
                      <div className="mb-2 text-xs font-semibold text-mist">烹饪做法</div>
                      <MethodChips active={methodFilter} onChange={setMethodFilter} />
                    </div>
                    <div>
                      <div className="mb-2 text-xs font-semibold text-mist">风味口感</div>
                      <FlavorChips active={flavorFilter} onChange={setFlavorFilter} />
                    </div>
                  </div>
                )}
              </div>
            </Reveal>

            {/* 卡片网格：手机单列 / 平板两列 / 桌面三列；key 随筛选+排序变化，切换时重播错峰渐入 */}
            {loading ? (
              <div
                key={`${activeCategory}-${mealTypeFilter}-${sortKey}`}
                className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="h-56 animate-pulse rounded-[20px] border border-line bg-surface"
                  />
                ))}
              </div>
            ) : visibleMeals.length === 0 ? (
              /* 空态：搜索 / 筛选无匹配结果 */
              <div className="mt-6 flex flex-col items-center gap-4 rounded-[20px] border border-line bg-surface px-6 py-16 text-center">
                <p className="text-sm font-semibold text-snow">没有找到匹配的食谱</p>
                <p className="text-xs text-mist">换个关键词，或者清空筛选条件再看看</p>
                <button
                  onClick={() => {
                    setSearch('')
                    setActiveCategory('all')
                    setMealTypeFilter('all')
                    setCuisineFilter('all')
                    setMethodFilter('all')
                    setFlavorFilter('all')
                  }}
                  className="min-h-[38px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-sm font-semibold text-snow transition-colors hover:border-grape hover:bg-accent-soft hover:text-grape"
                >
                  清空搜索
                </button>
              </div>
            ) : (
              <div
                key={`${activeCategory}-${mealTypeFilter}-${cuisineFilter}-${methodFilter}-${flavorFilter}-${sortKey}`}
                className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {visibleMeals.slice(0, visibleCount).map((meal, i) => (
                  <Reveal key={meal.id} delay={(i % 6) * 60}>
                    <MealCard
                      meal={meal}
                      categoryMeta={categoryMeta}
                      onOpen={openMeal}
                      onAdd={table.add}
                      added={tableItemIds.has(meal.id)}
                    />
                  </Reveal>
                ))}
                {/* 分批加载哨兵：进入视口时追加 24 道 */}
                <div ref={sentinelRef} aria-hidden="true" />
              </div>
            )}
          </div>
        </section>
        )}

        {/* 年夜饭模块：按地区优先配一桌，一键加入家庭餐桌 */}
        {activeModule === 'newyear' && (
          <NewYearDinner
            meals={meals}
            cuisineFilter={cuisineFilter}
            onAddAll={(dishes) => dishes.forEach(table.add)}
            onOpen={openMeal}
          />
        )}

        {/* 我的餐桌模块：完整列表（并行 worker 实现） */}
        {activeModule === 'table' && (
          <TableModule
            key={tableVersion}
            items={table.items}
            kcalTotal={table.kcalTotal}
            proteinTotal={table.proteinTotal}
            carbsTotal={table.carbsTotal}
            fatTotal={table.fatTotal}
            onRemove={table.remove}
            onClear={table.clear}
            onNavigate={navigate}
            onOpen={openMeal}
          />
        )}
      </main>

      {/* 家庭餐桌：底部汇总条，可移除 / 清空（table 模块内已有完整列表，避免重复显示） */}
      {activeModule !== 'table' && (
        <TableBar
          items={table.items}
          kcalTotal={table.kcalTotal}
          proteinTotal={table.proteinTotal}
          carbsTotal={table.carbsTotal}
          fatTotal={table.fatTotal}
          onRemove={table.remove}
          onClear={table.clear}
          onNavigate={navigate}
        />
      )}

      <Footer onOpenReset={() => setShowResetData(true)} />
      <BackToTop />

      {/* 详情弹窗：onAdd 支持从弹窗加入餐桌（移动端），variants 显示跨分类同名变体数 */}
      {selectedMeal && (
        <MealModal
          meal={selectedMeal}
          categoryMeta={categoryMeta}
          onClose={() => setSelectedMeal(null)}
          onAdd={table.add}
          variants={nameVariantCounts.get(selectedMeal.name) ?? 1}
          allMeals={meals}
          onSelectMeal={openMeal}
        />
      )}
      {/* 清除本地数据确认弹窗：顶栏 / 页脚入口共用 */}
      <DataResetModal
        open={showResetData}
        items={storageItems}
        onClose={() => setShowResetData(false)}
        onConfirm={handleClearAll}
      />
      {/* 首次进入公告弹窗：同一浏览器会话只弹出一次 */}
      <AnnouncementModal />
      {/* 顶栏唤起的赞助弹窗 */}
      <SponsorModal open={showHeaderSponsor} onClose={() => setShowHeaderSponsor(false)} />
    </div>
  )
}
