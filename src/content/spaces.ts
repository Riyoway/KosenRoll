import type { ExamTopic } from './exams'
import { courses, tracks, type Effect, type Option, type Space } from '../game/types'

const fixed = (effect: Effect, label?: string, cost?: number): Option => ({
  label,
  cost,
  result: { kind: 'fixed', effect },
})
const check = (pass: Effect, fail: Effect, label?: string, cost?: number): Option => ({
  label,
  cost,
  result: { kind: 'skill', pass, fail },
})
const exam = (topic: ExamTopic): Option => ({ result: { kind: 'exam', topic } })
const chance = (bands: Effect[], label?: string, cost?: number): Option => ({
  label,
  cost,
  result: { kind: 'chance', bands },
})
const stop = { mandatory: true }
function space(
  id: number,
  title: string,
  options: Option | Option[],
  custom: Partial<Pick<Space, 'mandatory' | 'topic' | 'socialBonus'>> = {},
): Space {
  const year = [5, 10, 22, 34, 46].findIndex((end) => id <= end) + 1
  return {
    id,
    year,
    title,
    options: Array.isArray(options) ? options : [options],
    mandatory: false,
    ...custom,
  }
}

// Equal-width bands partition the six possible rolls. Negative cash is compulsory, cost is optional.
export const spaces: readonly Space[] = [
  space(1, '入学式', { result: { kind: 'start' } }),
  space(2, 'クラスメイトと仲良くなる', fixed({ social: 1, other: { social: 1 } })),
  space(
    3,
    'KUTCグランプリ',
    [fixed({ social: 2 }, '応援'), chance([{ social: 1 }, { social: 3 }], '出場')],
    { ...stop, topic: 'sports' },
  ),
  space(4, '前期期末考査', exam('sequence'), stop),
  space(5, '高専名張祭', [fixed({ social: 3 }, '屋台', 1000), fixed({ skill: 2 }, '技術展示')]),

  space(6, '新入生の案内', fixed({ social: 2 })),
  space(7, '実習課題の完成', fixed({ skill: 2 })),
  space(8, '名張祭のクラス企画', fixed({ cash: 1000, social: 2 })),
  space(9, '後期期末考査', exam('loops')),
  space(
    10,
    '専門コース選択',
    courses.map((course) => fixed({ course }, course)),
    { ...stop, topic: 'course' },
  ),

  space(11, '専門科目の教材購入', [fixed({ skill: 3 }, '購入', 2000), fixed({ skill: 1 }, '図書館')]),
  space(12, '専門実習', { result: { kind: 'puzzle' } }, stop),
  space(13, 'レポート再提出', fixed({ social: -2, skill: 1 })),
  space(14, '図書館での課題', fixed({ skill: 2 })),
  space(15, '夏休みの自主制作', [
    fixed({ skill: 1 }, '手持ちの材料'),
    check({ skill: 5 }, { skill: 2 }, '材料購入', 2000),
  ]),
  space(16, '試験前の勉強会', [
    fixed({ skill: 2 }, '自習'),
    fixed({ skill: 1, social: 1, other: { skill: 1 } }, '勉強会'),
  ]),
  space(17, '名張祭の準備', fixed({ cash: -1000, social: 2 })),
  space(
    18,
    '高専名張祭',
    [
      chance([{ cash: 2000 }, { cash: 6000 }, { cash: 10000 }], '模擬店', 2000),
      fixed({ skill: 4 }, '技術展示'),
      fixed({ social: 4 }, 'ステージ'),
    ],
    { ...stop, topic: 'festival', socialBonus: { atLeast: 6, effect: { social: 1 } } },
  ),
  space(19, '名張祭の片付け', fixed({ social: 2 })),
  space(20, '技術系コンテスト', check({ skill: 3, cash: 2000 }, { skill: 1 })),
  space(21, '新作ゲームの購入', [fixed({ social: 4 }, '購入', 2000), fixed({ skill: 2 }, '見送り')]),
  space(22, '後期期末考査', exam('conditions')),

  space(23, '後輩の実習を手伝う', fixed({ skill: 1, social: 1, other: { skill: 1 } })),
  space(24, 'KUTCグランプリ', { result: { kind: 'duel' } }, { topic: 'sports' }),
  space(25, 'インターンシップ説明会', fixed({ skill: 2 })),
  space(26, '応募書類の準備', fixed({ cash: -1000 })),
  space(27, '夏休みの予定', [
    fixed({ skill: 3 }, 'インターン'),
    fixed({ skill: 2, social: 1 }, '自主制作'),
    fixed({ social: 4 }, '旅行', 1000),
  ]),
  space(28, '前期期末考査', exam('variables')),
  space(29, '名張祭で作品を展示', fixed({ skill: 1, social: 1 }), {
    socialBonus: { atLeast: 6, effect: { skill: 1 } },
  }),
  space(30, '進路ガイダンス', [
    fixed({ skill: 2 }, '進路資料を調べる'),
    fixed({ skill: 1, social: 1 }, '先輩に相談'),
  ]),
  space(31, '資格試験', [
    check({ skill: 5 }, { skill: 1 }, '受験', 2000),
    fixed({ skill: 1 }, '勉強のみ'),
  ]),
  space(32, '労働条件の学習', fixed({ skill: 2 })),
  space(33, '後期期末考査', exam('lists')),
  space(
    34,
    '進路選択',
    [
      fixed({ cash: 4000, track: tracks[0] }, tracks[0]),
      fixed({ skill: 4, track: tracks[1] }, tracks[1]),
      fixed({ skill: 2, social: 2, track: tracks[2] }, tracks[2]),
    ],
    stop,
  ),

  space(35, '卒業研究テーマの決定', [
    fixed({ skill: 2 }, '手堅いテーマ'),
    check({ skill: 4 }, { skill: 1 }, '難しいテーマ'),
  ]),
  space(36, '面接・口頭試問の練習', fixed({ skill: 1, social: 1, other: { social: 1 } })),
  space(37, '就職先・進学先の決定', fixed({ cash: 3000, social: 2 })),
  space(38, '最後の夏休み', [fixed({ skill: 2 }, '卒研'), fixed({ social: 3 }, '外出', 1000)]),
  space(39, '前期期末考査', exam('functions')),
  space(40, '卒研中間発表', check({ skill: 3 }, { skill: 1 }), { topic: 'research' }),
  space(41, '最後の高専名張祭', fixed({ social: 2, other: { social: 2 } })),
  space(42, '卒研データのバックアップ忘れ', chance([{ skill: -2 }, {}])),
  space(43, '卒研の追い込み', fixed({ skill: 2, other: { skill: 1 } })),
  space(44, '後期期末考査', exam('debug')),
  space(45, '卒業研究発表', check({ skill: 4 }, { skill: 2 }), { ...stop, topic: 'research' }),
  space(46, '卒業式', { result: { kind: 'goal' } }, stop),
]
