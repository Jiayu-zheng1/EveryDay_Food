import type { Meal } from '../types'
import raw from './meishichina-import.json'

/**
 * 美食天下抓取菜谱（约 9,800 道，来自食材页详情，见 data-crawl/）。
 *
 * 数据由 scripts/import-meishichina.mjs 生成；营养按食材克数与份量估算，
 * 已标记 nutritionQuality: 'estimated'，详情页会显示估算与来源提示。
 * 每条记录带 source.url 指回原菜谱，版权归原作者所有（不随 MIT 授权）。
 */
export const meishichinaMeals = raw as unknown as Meal[]
