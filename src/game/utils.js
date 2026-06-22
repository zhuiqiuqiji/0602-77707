import { OCTAGON_SIDES, COURT_RADIUS } from './constants.js'

export function getOctagonVertices(cx, cy, radius) {
  const vertices = []
  for (let i = 0; i < OCTAGON_SIDES; i++) {
    const angle = (Math.PI * 2 * i) / OCTAGON_SIDES - Math.PI / 2
    vertices.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle)
    })
  }
  return vertices
}

export function circleOctagonCollision(cx, cy, radius, octagonVertices) {
  let minDist = Infinity
  let closestPoint = null
  let closestEdge = null

  for (let i = 0; i < octagonVertices.length; i++) {
    const v1 = octagonVertices[i]
    const v2 = octagonVertices[(i + 1) % octagonVertices.length]

    const { distance, closestX, closestY, t } = pointToSegmentDistanceEx(cx, cy, v1.x, v1.y, v2.x, v2.y)
    if (distance < minDist) {
      minDist = distance
      closestPoint = { x: closestX, y: closestY }
      closestEdge = { v1, v2, edgeIndex: i, t }
    }
  }

  if (minDist < radius) {
    const dx = cx - closestPoint.x
    const dy = cy - closestPoint.y
    const dist = Math.sqrt(dx * dx + dy * dy) || 1
    const nx = dx / dist
    const ny = dy / dist
    const penetration = radius - minDist + 0.5

    const edgeDx = closestEdge.v2.x - closestEdge.v1.x
    const edgeDy = closestEdge.v2.y - closestEdge.v1.y
    const edgeLen = Math.sqrt(edgeDx * edgeDx + edgeDy * edgeDy) || 1

    return {
      collided: true,
      normal: { x: nx, y: ny },
      tangent: { x: -edgeDy / edgeLen, y: edgeDx / edgeLen },
      penetration
    }
  }

  return { collided: false }
}

export function pointToSegmentDistanceEx(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy

  if (lenSq === 0) {
    return {
      distance: Math.sqrt((px - x1) ** 2 + (py - y1) ** 2),
      closestX: x1,
      closestY: y1,
      t: 0
    }
  }

  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))

  const closestX = x1 + t * dx
  const closestY = y1 + t * dy

  return {
    distance: Math.sqrt((px - closestX) ** 2 + (py - closestY) ** 2),
    closestX,
    closestY,
    t
  }
}

export function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
  return pointToSegmentDistanceEx(px, py, x1, y1, x2, y2).distance
}

export function circleCircleCollision(x1, y1, r1, x2, y2, r2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const dist = Math.sqrt(dx * dx + dy * dy)
  const minDist = r1 + r2

  if (dist < minDist) {
    const overlap = minDist - dist
    const nx = dist > 0 ? dx / dist : 1
    const ny = dist > 0 ? dy / dist : 0
    return { collided: true, normal: { x: nx, y: ny }, penetration: overlap }
  }
  return { collided: false }
}

export function reflectVelocity(vx, vy, nx, ny, damping = 1) {
  const dot = vx * nx + vy * ny
  return {
    vx: (vx - 2 * dot * nx) * damping,
    vy: (vy - 2 * dot * ny) * damping
  }
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

export function distance(x1, y1, x2, y2) {
  return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
}

export function distanceSq(x1, y1, x2, y2) {
  return (x2 - x1) ** 2 + (y2 - y1) ** 2
}

export function normalize(x, y) {
  const len = Math.sqrt(x * x + y * y) || 1
  return { x: x / len, y: y / len }
}

export function randomInRange(min, max) {
  return Math.random() * (max - min) + min
}

export function lerp(a, b, t) {
  return a + (b - a) * t
}

export function angleBetween(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1)
}

export function angleDiff(a, b) {
  let diff = a - b
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return diff
}

export function getEvenSpacedPositions(cx, cy, count, radius) {
  const positions = []
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2
    positions.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle)
    })
  }
  return positions
}

export function getRandomPositionInOctagon(cx, cy, innerRadius = COURT_RADIUS * 0.7, minDist = 0, avoidList = []) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const angle = Math.random() * Math.PI * 2
    const r = Math.random() * innerRadius
    const x = cx + r * Math.cos(angle)
    const y = cy + r * Math.sin(angle)

    let valid = true
    for (const p of avoidList) {
      if (distance(x, y, p.x, p.y) < minDist) {
        valid = false
        break
      }
    }
    if (valid) return { x, y }
  }
  return { x: cx, y: cy }
}

export function hslToRgb(h, s, l) {
  let r, g, b
  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1 / 3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1 / 3)
  }
  return `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`
}
