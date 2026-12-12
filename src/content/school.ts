import type { SchoolTopic } from '../game/types'

const events = 'https://www.ktc.ac.jp/life/events/'
export const facts: Record<SchoolTopic, { text: string; url: string }> = {
  sports: {
    text: 'KUTCグランプリでは、クラスやクラブでチームを組み、スポーツやゲームなどで競います。',
    url: events,
  },
  course: {
    text: '近大高専では、1・2年で基礎を学び、3年から4つの専門コースに分かれます。',
    url: 'https://www.ktc.ac.jp/course/',
  },
  festival: { text: '高専名張祭は、学生会を中心に学生たちがつくる文化祭です。', url: events },
  research: {
    text: '5年生は卒業研究に取り組み、調査や実験の成果を論文にまとめて発表します。',
    url: 'https://www.ktc.ac.jp/about/outline/policy/',
  },
}
