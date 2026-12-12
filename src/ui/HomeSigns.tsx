import { useState } from 'react'
import { playCue } from '../app/sound'
import { useSourceKey } from '../app/browser'
import { facts } from '../content/school'
import { Icon, Modal } from './controls'

const repo = 'https://github.com/Riyoway/KosenRoll'
const links: Partial<Record<'roll' | 'event' | 'puzzle' | 'exam', string>> = import.meta.env.SOURCE_LINKS
const topics = {
  roll: 'ルーレットと移動',
  event: 'イベントの処理',
  puzzle: '迷路とLED実習',
  exam: '期末考査の採点',
} as const

function External({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <Icon name="link" />
    </a>
  )
}

export function HomeSigns({ sound }: { sound: boolean }) {
  const [open, setOpen] = useState(false)
  useSourceKey(links.roll ?? repo)
  function credits(show: boolean) {
    if (sound) void playCue(show ? 'open' : 'close')
    setOpen(show)
  }
  return (
    <>
      <nav aria-label="案内板" className="home-signs">
        <button type="button" className="sign" onClick={() => credits(true)} aria-haspopup="dialog">
          クレジット
        </button>
        <a
          className="sign"
          href={repo}
          aria-label="GitHub リポジトリを開く"
          title="Riyoway/KosenRoll"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub <Icon name="link" />
        </a>
      </nav>
      {open && (
        <Modal name="クレジット" onClose={() => credits(false)}>
          <div className="credits">
            <h3>近大高専 人生ゲーム</h3>
            <dl>
              <div>
                <dt>企画</dt>
                <dd>F・C班</dd>
              </div>
              <div>
                <dt>制作</dt>
                <dd>C班</dd>
              </div>
              <div>
                <dt>効果音</dt>
                <dd>
                  <External href="https://caseportman.itch.io/cute-cozy-ui-sfx">
                    Case Portman Audio
                  </External>
                  <small>Cute & Cozy UI Audio Free Sample</small>
                </dd>
              </div>
              <div>
                <dt>書体</dt>
                <dd>Zen Maru Gothic</dd>
              </div>
              <div>
                <dt>開発</dt>
                <dd>React・Three.js・TypeScript・Vite</dd>
              </div>
            </dl>
            <h3>ソースコード</h3>
            <External href={repo}>Riyoway/KosenRoll</External>
            {(Object.keys(topics) as (keyof typeof topics)[]).map((id) => {
              const href = links[id]
              return href ? (
                <External href={href} key={id}>
                  {topics[id]}
                </External>
              ) : null
            })}
            <h3>学校紹介の出典</h3>
            <External href={facts.sports.url}>学校行事</External>
            <External href={facts.course.url}>学び・コース</External>
            <External href={facts.research.url}>教育方針</External>
            {import.meta.env.PROD && (
              <External href="./THIRD-PARTY-NOTICES.txt">ライセンス表記</External>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
