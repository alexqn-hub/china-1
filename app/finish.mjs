// Post-build: name the template, put the Hallmark stamp first in the CSS, and point
// the few colour and font literals Tailwind ships in its reset at the page's tokens.
import { readFileSync, renameSync, writeFileSync } from 'node:fs'

const out = '../mebrief/templates/index.html'
const css = readFileSync('src/index.css', 'utf8')
const stamp = css.slice(0, css.indexOf('@import')).trim()

let html = readFileSync(out, 'utf8')
  .replace(/var\(--default-font-family,[^;}]*?\)(?=[;}])/g, 'var(--font-body)')
  .replace(/var\(--default-mono-font-family,[^;}]*?\)(?=[;}])/g, 'var(--font-outlier)')
  .replace(/--tw-ring-offset-color:#fff/g, '--tw-ring-offset-color:var(--color-paper)')
  .replace('<style rel="stylesheet" crossorigin>', `<style rel="stylesheet" crossorigin>${stamp}\n`)
if (!html.includes(stamp)) html = html.replace(/<style([^>]*)>/, `<style$1>${stamp}\n`)
writeFileSync(out, html)
renameSync(out, '../mebrief/templates/app.html')
