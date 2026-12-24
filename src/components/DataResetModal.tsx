import { useEffect, useRef } from 'react'

/** 本地数据项：label 用于展示，key 为对应的 localStorage key，present 表示当前是否真的存有数据 */
export interface StorageItem {
  label: string
  key: string
  present: boolean
}

interface DataResetModalProps {
  open: boolean
  items: StorageItem[]
  onClose: () => void
  /** 确认清空：App 负责调 clearAppStorage 并把各模块内存状态一并重置 */
  onConfirm: () => void
}

/**
 * 清除本地数据弹窗：列出本应用写过的 localStorage key，确认后一次性清空。
 * 只清登记在案的 key（见 lib/appStorage），不会碰同源下的其他站点数据。
 */
export default function DataResetModal({ open, items, onClose, onConfirm }: DataResetModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const confirmRef = useRef<HTMLButtonElement | null>(null)

  // 弹窗期间锁定背景滚动、ESC 关闭、焦点收进弹窗
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const previouslyFocused = document.activeElement as HTMLElement | null
    confirmRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const dialog = dialogRef.current
      if (!dialog) return
      const focusables = dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      previouslyFocused?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="清除本地数据"
        tabIndex={-1}
        className="glass-card relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-white/10 bg-ink-2/95 p-5 text-left shadow-2xl focus:outline-none sm:p-6 animate-modal-in"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="absolute right-4 top-4 grid size-8 cursor-pointer place-items-center rounded-full bg-white/5 text-lg leading-none text-mist transition-colors hover:bg-white/10 hover:text-snow"
        >
          ×
        </button>

        <div className="text-2xl">🧹</div>
        <h3 className="mt-2 text-lg font-black text-snow">清除本地数据</h3>
        <p className="mt-2 text-xs leading-relaxed text-mist">
          以下内容只存在你这台设备的浏览器里，清除后无法恢复：今日搭配、最近浏览、我的餐桌、购物清单打卡、健康目标与筛选条件。
        </p>

        <ul className="mt-4 space-y-1.5">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-white/5 px-3 py-2 text-xs text-snow"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`size-1.5 shrink-0 rounded-full ${item.present ? 'bg-tangerine' : 'bg-white/20'}`}
                />
                <span className="truncate font-semibold">{item.label}</span>
              </span>
              <span className="shrink-0 text-[10px] text-mist">
                {item.present ? '有数据' : '无'}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] cursor-pointer rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-mist transition-colors hover:border-line-strong hover:text-snow"
          >
            取消
          </button>
          <button
            ref={confirmRef}
            type="button"
            disabled={!items.some((item) => item.present)}
            onClick={() => {
              onConfirm()
              onClose()
            }}
            className="min-h-[38px] cursor-pointer rounded-xl bg-tangerine px-4 text-xs font-bold text-white transition-colors hover:bg-berry disabled:cursor-not-allowed disabled:opacity-40"
          >
            确认清除
          </button>
        </div>
      </div>
    </div>
  )
}
