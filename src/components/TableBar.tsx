import type { Meal, ModuleKey } from '../types'

/** 底部「我的餐桌」栏的 props */
interface TableBarProps {
  items: Meal[]
  kcalTotal: number
  proteinTotal: number
  carbsTotal: number
  fatTotal: number
  onRemove: (id: string) => void
  onClear: () => void
  /** 可选：传入时渲染「去我的餐桌」入口（向后兼容） */
  onNavigate?: (module: ModuleKey) => void
}

/**
 * 底部浮动「我的餐桌」栏：已选菜品 + 营养合计 + 清空 / 去清单
 * 固定底部居中；items 为空时不渲染；整体抬高避免遮挡右下角返回顶部按钮
 */
export default function TableBar({
  items,
  kcalTotal,
  proteinTotal,
  carbsTotal,
  fatTotal,
  onRemove,
  onClear,
  onNavigate,
}: TableBarProps) {
  if (items.length === 0) return null

  return (
    <div
      role="region"
      aria-label="我的餐桌"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4"
    >
      <div className="pointer-events-auto flex w-full max-w-3xl items-center justify-between gap-3 rounded-[18px] border border-line bg-surface px-4 py-2.5 shadow-[0_8px_24px_rgba(20,24,21,0.1),0_1px_3px_rgba(20,24,21,0.05)]">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* 状态与道数 */}
          <div className="flex shrink-0 items-center gap-2">
            <span className="size-2 rounded-full bg-grape" aria-hidden="true" />
            <p className="hidden text-xs font-bold text-snow sm:inline">我的餐桌</p>
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-grape tabular-nums">
              {items.length} 道
            </span>
          </div>

          <div className="h-5 w-px shrink-0 bg-line" />

          {/* 中间已选菜品横向滚动 */}
          <div className="flex flex-1 gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {items.map((meal) => (
              <span
                key={meal.id}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-[11.5px] font-semibold text-snow/85"
              >
                <span>{meal.name}</span>
                <button
                  type="button"
                  aria-label={`移除 ${meal.name}`}
                  onClick={() => onRemove(meal.id)}
                  className="cursor-pointer text-mist transition-colors hover:text-tangerine"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* 右侧：热量 + 清空 + 去清单 */}
        <div className="flex shrink-0 items-center gap-2.5">
          <span
            title={`蛋白质 ${proteinTotal}g · 碳水 ${carbsTotal}g · 脂肪 ${fatTotal}g`}
            className="hidden whitespace-nowrap text-xs font-semibold text-mist tabular-nums md:inline"
          >
            <strong className="text-[13px] font-bold text-snow">{kcalTotal}</strong> kcal
            <span className="ml-1.5 text-[10.5px]">
              P {proteinTotal}g · C {carbsTotal}g · F {fatTotal}g
            </span>
          </span>

          <button
            type="button"
            onClick={onClear}
            title="清空餐桌"
            className="cursor-pointer text-xs font-semibold text-mist transition-colors hover:text-tangerine"
          >
            清空
          </button>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('table')}
              className="min-h-[34px] cursor-pointer whitespace-nowrap rounded-[10px] bg-grape px-3.5 text-xs font-bold text-white transition-colors hover:bg-berry"
            >
              去清单 →
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
