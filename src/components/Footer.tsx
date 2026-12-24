import { useState } from 'react'
import SponsorModal from './SponsorModal'

interface FooterProps {
  /** 打开「清除本地数据」弹窗（移动端顶栏放不下，从这里进） */
  onOpenReset?: () => void
}

/**
 * 页脚：版权信息 + star 支持引导 + 请作者喝杯奶茶赞助弹窗
 */
export default function Footer({ onOpenReset }: FooterProps) {
  const [showSponsor, setShowSponsor] = useState(false)

  return (
    <footer className="mt-10 border-t border-line px-4 py-8 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2.5 text-center">
        <div className="flex items-center gap-2 text-[15px] font-extrabold text-snow">
          <span className="grid size-6 place-items-center rounded-lg bg-grape text-[11px] font-black leading-none text-white">
            食
          </span>
          每日食光
        </div>
        <p className="text-xs text-mist">减脂 · 增肌 · 维持 · 营养 —— 每一道菜的热量都替你算好了</p>
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-mist">
          <span>开源不易，整理 11,000+ 道菜谱与热量倾注了大量心血。</span>
          <button
            type="button"
            onClick={() => setShowSponsor(true)}
            className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3 text-xs font-semibold text-tangerine transition-colors hover:border-tangerine hover:bg-amber-soft"
          >
            请作者喝杯奶茶
          </button>
          {onOpenReset && (
            <button
              type="button"
              onClick={onOpenReset}
              className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3 text-xs font-semibold text-mist transition-colors hover:border-tangerine hover:text-tangerine sm:hidden"
            >
              清除本地数据
            </button>
          )}
        </div>
        <p className="text-[11.5px] text-mist/80">© 2026 每日食光 · 内容仅供参考，具体饮食请结合自身情况</p>
      </div>

      {/* 赞助二维码弹窗：微信 / 支付宝双通道 */}
      <SponsorModal open={showSponsor} onClose={() => setShowSponsor(false)} />
    </footer>
  )
}
