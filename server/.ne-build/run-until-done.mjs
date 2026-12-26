import { spawn } from 'child_process'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function run(script) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(__dirname, script)], {
      cwd: path.resolve(__dirname, '..'),
      stdio: 'inherit',
    })
    child.on('exit', (code) => resolve(code ?? 1))
  })
}

for (let i = 1; i <= 40; i += 1) {
  console.log(`run ${i}`)
  await run('translate-ui.mjs')
  const countCode = await run('count-progress.mjs')
  if (countCode === 0) {
    console.log('complete')
    process.exit(0)
  }
}

console.log('stopped before complete')
process.exit(1)
