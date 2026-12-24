#!/usr/bin/env node
/**
 * 从 data-crawl/meishichina_recipe_details.jsonl.gz 生成 src/data/meishichina-import.json。
 *
 * 用法：node scripts/import-meishichina.mjs
 *
 * 流程：
 * 1. 读取抓取详情（每行一道菜的原始字段：title / groups / info / steps）
 * 2. 清洗菜名与简介，过滤食材/步骤不足、营养异常的记录
 * 3. 按食材名查每 100g 的 P/C/F，按用量折算克数 → 整锅量 ÷ 人均 400g 拆份
 * 4. 与主库同名 / 同 id 去重（主库优先）
 *
 * 营养是估算值（nutritionQuality: 'estimated'），不是实验室检测。
 */

import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = path.join(root, 'data-crawl', 'meishichina_recipe_details.jsonl.gz')
const out = path.join(root, 'src', 'data', 'meishichina-import.json')
const mainJson = path.join(root, 'public', 'data', 'meals.json')

// 每 100g 可食部的 P/C/F（与 import-howtocook 口径一致）
const NUT = [
  [/五花肉|猪五花|猪夹心/, [10, 0, 35]], [/猪蹄|猪肘|猪尾/, [17, 0, 20]],
  [/排骨|猪排|肋排/, [18, 0, 18]], [/猪肉|肉末|里脊|肉馅|肉丝|肉片|猪/, [20, 0, 10]],
  [/牛腩|牛腱|牛肉|牛排|肥牛|牛柳/, [26, 0, 15]], [/羊肉|羊排|羊腿/, [25, 0, 20]],
  [/鸡翅|鸡爪|凤爪/, [20, 0, 15]], [/鸡腿|鸡胸|鸡肉|鸡/, [27, 0, 8]],
  [/鸭|鹅/, [19, 0, 18]], [/火腿|腊肉|香肠|培根|腊肠/, [18, 25, 30]],
  [/鱼|鲈|鳕|三文|带鱼|鳝|鲳|鲅|龙利|巴沙/, [20, 0, 5]], [/虾|虾仁|皮皮虾|小龙虾/, [20, 0, 2]],
  [/蟹|蟹肉/, [18, 0, 3]], [/贝|蛤|蚬|蛏|蚝|牡蛎|扇贝|鲍/, [12, 4, 2]],
  [/鱿鱼|墨鱼|章鱼|海参/, [17, 3, 1]],
  [/鸡蛋|蛋液|蛋黄|蛋白|鸭蛋|鹌鹑蛋/, [13, 1, 10]],
  [/牛奶|酸奶|淡奶/, [3, 5, 3]], [/淡奶油|奶油|黄油/, [2, 3, 60]],
  [/芝士|奶酪|马苏里拉|马斯卡彭|芝士片/, [20, 2, 30]],
  [/面粉|高筋|低筋|中筋|面包粉/, [10, 74, 1]], [/糯米粉|粘米粉|澄面|淀粉|生粉|玉米淀粉/, [7, 78, 0]],
  [/米饭|大米|糙米|糯米|香米|米/, [7, 78, 1]], [/面条|挂面|意面|面/, [10, 70, 1]],
  [/粉丝|粉条|米粉|河粉|凉粉|粉/, [2, 80, 0]], [/面包|吐司/, [8, 50, 4]],
  [/饼干|消化饼/, [7, 70, 15]], [/燕麦|麦片/, [13, 66, 7]], [/玉米/, [3, 19, 1]],
  [/土豆|马铃薯|洋芋/, [2, 17, 0]], [/红薯|紫薯|芋头|山药|地瓜/, [2, 20, 0]],
  [/南瓜/, [1, 6, 0]], [/番茄|西红柿/, [1, 4, 0]],
  [/豆腐|豆干|腐竹|豆皮|千张|油豆腐|豆泡/, [8, 2, 5]],
  [/黄豆|红豆|绿豆|鹰嘴豆|豆浆|豆/, [20, 60, 5]], [/豆沙|红豆沙/, [5, 55, 1]],
  [/椰蓉|椰丝|椰浆|椰奶/, [5, 50, 30]], [/坚果|花生|核桃|杏仁|腰果|芝麻|松子/, [20, 20, 50]],
  [/冰糖|红糖|白糖|砂糖|糖粉|蜂蜜|麦芽糖|糖/, [0, 100, 0]],
  [/食用油|橄榄油|玉米油|花生油|植物油|色拉油|油/, [0, 0, 100]],
  [/蔬菜|青菜|生菜|菠菜|白菜|西兰花|黄瓜|萝卜|藕|菌|菇|木耳|海带|瓜|笋|椒|菜|苗|芽|豆角|茄子/, [2, 5, 0]],
  [/酱油|生抽|老抽|蚝油|豆瓣酱|酱|豆豉|鱼露/, [5, 5, 2]],
  [/盐|水|清水|料酒|啤酒|咖啡|茶|醋|姜|蒜|葱|花椒|八角|桂皮|香叶|辣椒|胡椒/, [0, 0, 0]],
]

// 模糊单位 → 克数的粗略换算
const UNIT_GRAM = {
  斤: 500, 两: 50, 克: 1, g: 1, ml: 1, 毫升: 1, 个: 80, 只: 100, 条: 80, 根: 30, 片: 25, 瓣: 5,
  块: 30, 勺: 15, 汤匙: 15, 茶匙: 5, 杯: 240, 碗: 250, 把: 30, 颗: 10, 粒: 5, 包: 100, 袋: 100,
  张: 60, 头: 150, 棵: 150, 支: 30, 段: 50, 撮: 2, 小勺: 5, 大勺: 15,
}

const SEASON = /盐|油|醋|糖|酱|料酒|水|胡椒|花椒|八角|桂皮|香叶|姜|蒜|葱|辣椒|味精|鸡精/
const UNIT_RE = /(\d+(?:\.\d+)?)\s*(斤|两|克|g|ml|毫升|小勺|大勺|个|只|条|根|片|瓣|块|勺|汤匙|茶匙|杯|碗|把|颗|粒|包|袋|张|头|棵|支|段|撮)/

const CATEGORY_RULES = [
  [/食疗|药膳|养生|月子|孕妇|产妇/, 'therapy'],
  [/瘦身|减肥|减脂/, 'fat-loss'],
  [/增肌|健身/, 'muscle-gain'],
  [/烘焙|蛋糕|饼干|面包/, 'bakery'],
  [/甜品|冰品|慕斯|布丁/, 'bakery'],
  [/小吃|零食|街头/, 'snack'],
  [/饮品|果汁|糖水|茶饮/, 'snack'],
]

const METHOD_MAP = [
  ['炒', '炒'], ['蒸', '蒸'], ['煮', '煮'], ['炖', '炖'], ['烧', '红烧'], ['煎', '煎'], ['炸', '炸'],
  ['烤', '烤'], ['焖', '焖'], ['拌', '凉拌'], ['卤', '卤'], ['煲', '煲汤'], ['烩', '烩'],
  ['干锅', '干锅'], ['火锅', '火锅'], ['腌', '腌'], ['烘焙', '烘焙'], ['熬', '熬'],
  ['爆', '炒'], ['溜', '炒'], ['氽', '煮'],
]

const FLAVOR_MAP = [
  ['酸辣', '酸辣'], ['酸甜', '酸甜'], ['糖醋', '糖醋'], ['麻辣', '麻辣'], ['鱼香', '鱼香'], ['蒜香', '蒜香'],
  ['五香', '五香'], ['奶香', '奶香'], ['咖喱', '咖喱'], ['孜然', '孜然'], ['酱香', '酱香'], ['清淡', '清淡'],
  ['原味', '清淡'], ['咸鲜', '咸鲜'], ['甜', '甜'], ['辣', '辣'],
]

/** 整份营养取整，再按份量推导每 100g，保证两套口径自洽 */
function normalizeNutrition(meal) {
  const amount = meal.servingSize.amount
  const nutrition = {
    protein: Math.round(meal.nutrition.protein),
    carbs: Math.round(meal.nutrition.carbs),
    fat: Math.round(meal.nutrition.fat),
  }
  return {
    ...meal,
    nutrition,
    per100g: {
      protein: Math.round((nutrition.protein / amount) * 1000) / 10,
      carbs: Math.round((nutrition.carbs / amount) * 1000) / 10,
      fat: Math.round((nutrition.fat / amount) * 1000) / 10,
    },
    kcal: 4 * nutrition.protein + 4 * nutrition.carbs + 9 * nutrition.fat,
  }
}

/** 按菜名的粗略图标（与主库 emoji 用法一致） */
function emojiOf(name) {
  for (const [pat, emoji] of [
    [/蛋糕|面包|吐司|饼干|曲奇|挞|派|塔|布丁|慕斯|麻薯/, '🍰'],
    [/奶茶|饮|茶|酒|咖啡|汁/, '🥤'],
    [/面|粉|米线|意面/, '🍜'],
    [/饭|粥/, '🍚'],
    [/鱼|虾|蟹|鳝|蚝/, '🐟'],
    [/鸡/, '🍗'],
    [/牛|羊|猪|肉|排/, '🍖'],
    [/蛋/, '🥚'],
    [/豆腐|豆/, '🫘'],
    [/汤|羹/, '🍲'],
  ]) {
    if (pat.test(name)) return emoji
  }
  return '🍲'
}

/** 作者水印类标签（【初味日记】【私房菜】），不能当菜名 */
const AUTHOR_TAG = /日记|私房|手作|出品|原创|系列|第\s*\d+|初味|厨房|小厨|美食家/i

/**
 * 菜名清洗：抓取的标题常带营销前缀与装饰，按「尽量取菜名本体」的规则剥离：
 * 1. 【韩式泡菜肥牛卷】→ 取括号内；若是作者水印则只删标签
 * 2. 「京味小吃：春笋汤」→ 冒号后是菜名
 * 3. 「糖醋里脊（附做法）」→ 去尾部括号；括号很短而前面是泛称时改用括号内
 * 4. 去开头表情符号、结尾「的做法」、#话题标签
 */
function cleanName(raw) {
  let n = raw.trim()

  const bracket = n.match(/【([^】]+)】/) || n.match(/\[([^\]]+)\]/)
  if (bracket) {
    if (AUTHOR_TAG.test(bracket[1])) {
      // 水印标签：只删标签，保留前面的菜名
      n = n.replace(/【[^】]+】|\[[^\]]+\]/g, '')
    } else {
      n = bracket[1] // 标题主体在括号里（营销语在前）
    }
  }

  const colon = n.match(/[：:](.+)$/)
  if (colon && colon[1].trim().length >= 2) n = colon[1].trim()

  // 去尾部括号：括号里是补充说明（做法/版本）就删；括号内才是菜名就用括号内
  const tailParen = n.match(/^(.+?)[（(]([^）)]+)[）)]\s*$/)
  if (tailParen) {
    const [, before, inside] = tailParen
    if (before.trim().length <= 6 && inside.trim().length >= 2) n = inside
    else n = before
  }
  // 去其它括号补充（只删括号本身与内容）
  n = n.replace(/[（(][^）)]*[）)]/g, '')

  // 长破折号前后常是「营销语——菜名」：取更像菜名的一段（更短且 2-12 字）
  if (/[—]|--/.test(n)) {
    const parts = n.split(/—+|-{2,}/).map((x) => x.trim()).filter(Boolean)
    const dish = parts.filter((x) => x.length >= 2 && x.length <= 12).sort((a, b) => a.length - b.length)[0]
    if (dish) n = dish
  }

  n = n
    .replace(/^[\s%\p{Emoji}\p{Emoji_Presentation}\uFE0F\u200d✅‼️#]+/u, '')
    .replace(/#[^#\s]+#?/g, '') // #妈妈的味道# 这类话题标签
    .replace(/的做法(教程)?$/, '')
    .replace(/的家常做法$/, '')
    .replace(/^[\s—\-·]+|[\s—\-·]+$/g, '')
    .replace(/\s+/g, '')
    .trim()
  return n
}

/** 简介清洗：作者随笔改写成中性模板文案，避免第一人称/感叹句混进菜谱简介 */
function summaryOf(desc, name, craft, flavor) {
  const d = (desc || '').replace(/\s+/g, ' ').trim().replace(/[“”"'「」]/g, '')
  if (d && !/^(我|今天|昨天|最近|这|9月|中午|晚上|周末|第一次|自从|本来)/.test(d)) {
    const first = d.split(/(?<=[。！？~])/)[0].trim()
    if (first.length >= 8 && first.length <= 46) return first
  }
  return `${name}，${craft}工艺、${flavor}口味的家常做法。`
}

/** 把一份抓取详情转成 Meal；不可用返回 null */
function toMeal(row) {
  const items = row.groups.flatMap((g) => g.items).filter((i) => i.name)
  const steps = row.steps.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean)
  if (items.length < 2 || steps.length < 2) return null

  let totalG = 0
  let P = 0
  let C = 0
  let F = 0
  for (const { name, amt } of items) {
    const m = (amt || '').match(UNIT_RE)
    const unit = m ? UNIT_GRAM[m[2]] : undefined
    let grams = m ? Number(m[1]) * (unit ?? 50) : null
    if (!(grams > 0 && grams < 5000)) {
      if (SEASON.test(name)) continue // 调料未给量：不计入，避免虚高
      grams = 80 // 主要食材未给量：按一小份估
    }
    const [p, c, f] = NUT.find(([pat]) => pat.test(name))?.[1] ?? [5, 10, 3]
    totalG += grams
    P += (p * grams) / 100
    C += (c * grams) / 100
    F += (f * grams) / 100
  }
  if (totalG < 120) return null

  // 整锅量 ÷ 人均 400g，得到「每份」口径（1-6 人）
  const servings = Math.max(1, Math.min(6, Math.round(totalG / 400) || 1))
  const amount = Math.round(totalG / servings)
  if (amount < 80 || amount > 900) return null
  const protein = P / servings
  const carbs = C / servings
  const fat = F / servings
  const kcal = 4 * protein + 4 * carbs + 9 * fat
  if (kcal <= 0 || kcal > 1100 || protein > 100 || carbs > 150 || fat > 90) return null

  const name = cleanName(row.title || '')
  if (name.length < 2) return null

  const craft = row.info?.['工艺'] || ''
  const flavor = row.info?.['口味'] || ''
  const methods = [...new Set(METHOD_MAP.filter(([k]) => craft.includes(k)).map(([, v]) => v))]
  const flavors = [...new Set(FLAVOR_MAP.filter(([k]) => flavor.includes(k) || craft.includes(k)).map(([, v]) => v))]
  const cue = `${(row.crumbs || []).slice(2, 4).join(' ')} ${Object.values(row.info || {}).join(' ')}`
  const category = CATEGORY_RULES.find(([pat]) => pat.test(cue))?.[1] ?? 'home'
  const mealType = /粥|馒头|花卷|包子|饼|面包|吐司|鸡蛋|豆浆|酸奶|燕麦|三明治/.test(name)
    ? ['breakfast']
    : category === 'bakery' || category === 'snack'
      ? ['breakfast', 'lunch']
      : ['lunch', 'dinner']

  return normalizeNutrition({
    id: `msc-${row.id}`,
    name,
    category,
    cuisine: 'generic',
    methods: methods.length ? methods : ['煮'],
    flavors: flavors.length ? flavors : ['咸鲜'],
    emoji: emojiOf(name),
    kcal: 0, // 由 normalizeNutrition 重算
    desc: summaryOf(row.desc, name, craft, flavor),
    ingredients: items.map((i) => `${i.name} ${i.amt}`.trim()).slice(0, 14),
    steps: steps.slice(0, 8),
    nutrition: { protein, carbs, fat },
    per100g: { protein: 0, carbs: 0, fat: 0 }, // 由 normalizeNutrition 重算
    servingSize: { amount, unit: 'g' },
    mealType,
    nutritionQuality: 'estimated',
    source: { name: '美食天下', url: row.url, license: '版权归原作者，标注来源引用' },
  })
}

/** 菜名归一：判断「同一道菜」时忽略括号备注与空白 */
function normalizeName(name) {
  return name.normalize('NFKC').replace(/[（(][^）)]*[）)]/g, '').replace(/\s+/g, '').trim()
}

function main() {
  const rows = zlib
    .gunzipSync(fs.readFileSync(src))
    .toString('utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line))

  // 主库已有的菜名 / id 不再重复收录（主库优先）
  const existing = (fs.existsSync(mainJson) ? JSON.parse(fs.readFileSync(mainJson, 'utf8')) : [])
    .filter((m) => !String(m.id).startsWith('msc-')) // 排除本脚本自己的产物，保证可重复运行
  const takenNames = new Set(existing.map((m) => normalizeName(m.name)))
  const takenIds = new Set(existing.map((m) => m.id))

  const seenIds = new Set()
  const bestByName = new Map()
  let dropped = 0
  for (const row of rows) {
    if (seenIds.has(row.id)) continue
    seenIds.add(row.id)
    const meal = toMeal(row)
    if (!meal) {
      dropped += 1
      continue
    }
    if (takenNames.has(normalizeName(meal.name)) || takenIds.has(meal.id)) {
      dropped += 1
      continue
    }
    const prev = bestByName.get(meal.name)
    if (!prev || meal.steps.length > prev.steps.length) bestByName.set(meal.name, meal)
  }

  const meals = [...bestByName.values()]
  fs.writeFileSync(out, JSON.stringify(meals))
  console.log(
    `[import-meishichina] 读取 ${rows.length} 条 → 写入 ${meals.length} 道（跳过 ${dropped}）→ ${path.relative(root, out)}`
  )
}

main()
