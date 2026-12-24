import { useEffect, useState } from 'react'
import type { ModuleKey } from '../types'

interface HeaderProps {
  activeModule: ModuleKey
  tableCount: number
  onNavigate: (module: ModuleKey) => void
  onOpenSponsor?: () => void
  /** 打开「清除本地数据」弹窗（不传则不渲染该入口） */
  onOpenReset?: () => void
}

/** 模块导航 tab 配置：key 与 App.activeModule 一一对应 */
const TABS: Array<{ key: ModuleKey; label: string }> = [
  { key: 'home', label: '今日搭配' },
  { key: 'goals', label: '健康目标' },
  { key: 'library', label: '菜谱库' },
  { key: 'newyear', label: '家宴聚餐' },
  { key: 'table', label: '我的餐桌' },
]

const GITHUB_URL = 'https://github.com/Jiayu-zheng1/EveryDay_Food'

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  )
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * 顶部导航：白色吸顶细边栏；桌面端导航居中，手机端横向滚动
 * 保留滚动监听（离线提示 / 安装提示 / 赞助入口），模块切换由 App 管理
 */
export default function Header({
  activeModule,
  tableCount,
  onNavigate,
  onOpenSponsor,
  onOpenReset,
}: HeaderProps) {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isOffline, setIsOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false))

  useEffect(() => {
    const onOffline = () => setIsOffline(true)
    const onOnline = () => setIsOffline(false)
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
    }
  }, [])

  const renderTab = (tab: (typeof TABS)[number], mobile = false) => {
    const active = activeModule === tab.key
    return (
      <button
        key={tab.key}
        type="button"
        role="tab"
        aria-selected={active}
        onClick={() => onNavigate(tab.key)}
        className={`whitespace-nowrap rounded-[10px] px-3.5 py-2 text-[13px] font-semibold transition-colors duration-150 ${
          active
            ? 'bg-accent-soft font-bold text-grape'
            : 'text-mist hover:bg-surface-2 hover:text-snow'
        } ${mobile ? 'text-[12.5px] px-3 py-1.5' : ''}`}
      >
        {tab.label}
        {tab.key === 'table' && tableCount > 0 && (
          <span className="ml-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-grape px-1.5 py-px text-[10px] font-bold text-white tabular-nums">
            {tableCount}
          </span>
        )}
      </button>
    )
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="flex h-16 items-center gap-4">
          {/* 品牌：点击回首页 */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault()
              onNavigate('home')
            }}
            className="flex shrink-0 items-center gap-2.5"
          >
            <span className="grid size-9 place-items-center rounded-[10px] bg-grape text-[16px] font-black leading-none text-white">
              食
            </span>
            <span className="leading-tight">
              <span className="block text-[17px] font-extrabold tracking-tight text-snow">每日食光</span>
              <span className="hidden text-[9.5px] font-semibold tracking-[0.14em] text-mist sm:block">
                EVERYDAY FOOD
              </span>
            </span>
          </a>

          {/* 桌面端模块导航 */}
          <nav
            role="tablist"
            aria-label="模块导航"
            className="mx-auto hidden items-center gap-0.5 md:flex"
          >
            {TABS.map((tab) => renderTab(tab))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
            {onOpenSponsor && (
              <button
                type="button"
                onClick={onOpenSponsor}
                className="hidden min-h-[36px] items-center rounded-[10px] border border-line bg-surface px-3 text-xs font-semibold text-snow/80 transition-colors hover:border-line-strong hover:bg-surface-2 lg:inline-flex"
              >
                支持一下
              </button>
            )}

            {onOpenReset && (
              <button
                type="button"
                onClick={onOpenReset}
                title="清除保存在本机的搭配、最近浏览与餐桌数据"
                className="hidden min-h-[36px] items-center rounded-[10px] border border-line bg-surface px-3 text-xs font-semibold text-snow/80 transition-colors hover:border-tangerine hover:text-tangerine sm:inline-flex"
              >
                清除本地数据
              </button>
            )}

            {installPrompt && (
              <button
                type="button"
                onClick={async () => {
                  await installPrompt.prompt()
                  const choice = await installPrompt.userChoice
                  if (choice.outcome === 'accepted') setInstallPrompt(null)
                }}
                className="inline-flex min-h-[36px] items-center rounded-[10px] border border-line bg-surface px-3 text-xs font-semibold text-snow/80 transition-colors hover:border-accent hover:text-grape"
              >
                安装到桌面
              </button>
            )}

            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="GitHub：Jiayu-zheng1/EveryDay_Food —— 创作不易，如果对你有帮助，可以帮忙 star 一下，谢谢！"
              aria-label="GitHub 仓库 Jiayu-zheng1/EveryDay_Food"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-xs font-semibold text-snow/80 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-snow"
            >
              <GithubIcon className="size-3.5" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>
        </div>

        {/* 手机端模块导航：横向滚动 */}
        <nav
          role="tablist"
          aria-label="模块导航（移动端）"
          className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
        >
          {TABS.map((tab) => renderTab(tab, true))}
        </nav>
      </div>

      {isOffline && (
        <div className="border-t border-line bg-amber-soft px-4 py-1.5 text-center text-xs font-medium text-tangerine">
          当前处于离线状态，已为您加载离线缓存食谱
        </div>
      )}
    </header>
  )
}
