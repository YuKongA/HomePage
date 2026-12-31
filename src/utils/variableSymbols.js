// Fast rounding to 1 decimal place without Number.prototype.toFixed string overhead
const round1 = (v) => Math.round(v * 10) / 10

export function normalizeIconPath(d) {
  const tokens = d.match(/[MLHVQZ]|[-+]?\d*\.?\d+/g) || []
  const cmds = []
  const nums = []
  let cx = 0
  let cy = 0
  let i = 0
  while (i < tokens.length) {
    const cmd = tokens[i++]
    if (cmd === 'M' || cmd === 'L') {
      cx = +tokens[i++]
      cy = +tokens[i++]
      cmds.push(cmd)
      nums.push(cx, cy)
    } else if (cmd === 'H') {
      cx = +tokens[i++]
      cmds.push('L')
      nums.push(cx, cy)
    } else if (cmd === 'V') {
      cy = +tokens[i++]
      cmds.push('L')
      nums.push(cx, cy)
    } else if (cmd === 'Q') {
      const x1 = +tokens[i++]
      const y1 = +tokens[i++]
      cx = +tokens[i++]
      cy = +tokens[i++]
      cmds.push('Q')
      nums.push(x1, y1, cx, cy)
    } else if (cmd === 'Z') {
      cmds.push('Z')
    }
  }
  return { cmds, nums }
}

export function buildInterpolatedPath(cmds, a, b, t) {
  let out = ''
  let n = 0
  for (let i = 0; i < cmds.length; i++) {
    const cmd = cmds[i]
    if (cmd === 'Z') {
      out += 'Z'
    } else if (cmd === 'Q') {
      const x1 = round1(a[n] + (b[n] - a[n]) * t)
      const y1 = round1(a[n + 1] + (b[n + 1] - a[n + 1]) * t)
      const x2 = round1(a[n + 2] + (b[n + 2] - a[n + 2]) * t)
      const y2 = round1(a[n + 3] + (b[n + 3] - a[n + 3]) * t)
      out += `Q${x1} ${y1} ${x2} ${y2}`
      n += 4
    } else {
      const x = round1(a[n] + (b[n] - a[n]) * t)
      const y = round1(a[n + 1] + (b[n + 1] - a[n + 1]) * t)
      out += `${cmd}${x} ${y}`
      n += 2
    }
  }
  return out
}

export function smoothQuarterPath(x, y, r, right = 320, bottom = 128) {
  const f = (v) => v.toFixed(2)
  // Exact tangent-continuous top-left G2 smooth corner (cornerSmoothing = 0.6)
  return [
    `M ${f(x)} ${f(bottom)}`,
    `L ${f(x)} ${f(y + 1.1777 * r)}`,
    `C ${f(x)} ${f(y + 0.9409 * r)} ${f(x)} ${f(y + 0.7599 * r)} ${f(x + 0.109 * r)} ${f(y + 0.546 * r)}`,
    `C ${f(x + 0.2049 * r)} ${f(y + 0.3578 * r)} ${f(x + 0.3578 * r)} ${f(y + 0.2049 * r)} ${f(x + 0.546 * r)} ${f(y + 0.109 * r)}`,
    `C ${f(x + 0.7599 * r)} ${f(y)} ${f(x + 0.9409 * r)} ${f(y)} ${f(x + 1.1777 * r)} ${f(y)}`,
    `L ${f(right)} ${f(y)}`,
  ].join(' ')
}
