import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Only the public build passes the already-published revision. Derive ranges from
// the exact source being built, so editing a comment cannot shift a link.
function sourceLinks(sha: string | undefined) {
  if (!sha) return {}
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid source revision')
  function link(file: string, start: string, end = start) {
    const path = `src/game/${file}.ts`
    const lines = readFileSync(path, 'utf8').split(/\r?\n/)
    const find = (name: string) => lines.findIndex((s) => s.startsWith(`export function ${name}(`))
    const from = find(start),
      last = find(end)
    const to = lines.findIndex((line, i) => i > last && line === '}')
    if (from < 0 || last < from || to < last) throw new Error(`Source link out of date: ${path}`)
    return `https://github.com/Riyoway/KosenRoll/blob/${sha}/${path}#L${from + 1}-L${to + 1}`
  }
  return {
    roll: link('rules', 'roll', 'destination'),
    event: link('events', 'settle'),
    exam: link('events', 'gradeExam'),
    puzzle: link('minigame', 'runLights', 'evaluate'),
  }
}

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'offline-game',
      apply: 'build',
      writeBundle({ dir = 'dist' }) {
        const script = readFileSync('src/app/sw.js', 'utf8')
        const files = readdirSync(dir, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
          .filter((file) => !file.startsWith('.') && file !== 'sw.js' && !file.endsWith('.map'))
          .sort()
        const hash = createHash('sha256').update(script)
        for (const file of files) hash.update(file).update(readFileSync(join(dir, file)))
        writeFileSync(
          join(dir, 'sw.js'),
          `const version = ${JSON.stringify(hash.digest('hex'))}\nconst files = ${JSON.stringify(files)}\n${script}`,
        )
      },
    },
    {
      name: 'third-party-notices',
      apply: 'build',
      generateBundle() {
        const source = ['react', 'react-dom', 'scheduler', 'three', '@fontsource/zen-maru-gothic']
          .map((name) => `${name}\n\n${readFileSync(`node_modules/${name}/LICENSE`, 'utf8')}`)
          .join('\n\n')
        const audio = readFileSync('src/app/sfx-license.txt', 'utf8')
        this.emitFile({
          type: 'asset',
          fileName: 'THIRD-PARTY-NOTICES.txt',
          source: `${source}\n\n${audio}`,
        })
      },
    },
  ],
  define: { 'import.meta.env.SOURCE_LINKS': JSON.stringify(sourceLinks(process.env.SOURCE_REVISION)) },
})
