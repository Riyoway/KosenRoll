import type { ExamTopic } from '../content/exams'
export const courses = ['機械システム', '電気電子', '制御情報', '都市環境'] as const
export const tracks = ['就職', '大学編入', '専攻科'] as const
export type Course = (typeof courses)[number]
export type Track = (typeof tracks)[number]
export type Stats = { cash: number; skill: number; social: number }
export type Player = Stats & {
  id: number
  color: string
  position: number
  course: Course | null
  track: Track | null
  rerollToken: boolean
  finishOrder: number | null
}
export type Effect = Partial<Stats> & {
  other?: Partial<Stats>
  course?: Course
  track?: Track
}
export type Test = { kind: 'skill'; pass: Effect; fail: Effect }
export type Outcome =
  | { kind: 'fixed'; effect: Effect }
  | { kind: 'exam'; topic: ExamTopic }
  | Test
  | { kind: 'chance'; bands: readonly Effect[] }
  | { kind: 'duel' }
  | { kind: 'puzzle' }
  | { kind: 'goal' }
  | { kind: 'start' }
export type Option = {
  label?: string
  cost?: number
  result: Outcome
}
export type SchoolTopic = 'sports' | 'course' | 'festival' | 'research'
export type Space = {
  id: number
  year: number
  title: string
  mandatory: boolean
  options: readonly Option[]
  topic?: SchoolTopic
  socialBonus?: { atLeast: number; effect: Effect }
}
