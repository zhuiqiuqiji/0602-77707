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
  let closestVertex = null

  for (let i = 0; i < octagonVertices.length; i++) {
    const v1 = octagonVertices[i]
    const v2 = octagonVertices[(i + 1) % octagonVertices.length]

    const dist = pointToSegmentDistance(cx, cy, v1.x, v1.y, v2.x, v2.y)
    if (dist < minDist) {
      minDist = dist
      closestVertex = { v1, v2, edgeIndex: i }
    }
  }

  if (minDist < radius) {
    const dx = cx - (closestVertex.v1.x + closestVertex.v2.x) / 2
    const dy = cy - (closestVertex.v1.y + closestVertex.v2.y) / 2
    const dist = Math.sqrt(dx * dx + dy * dy) || 1
    const nx = dx / dist
    const ny = dy / dist
    const penetration = radius - minDist

    return {
      collided: true,
      normal: { x: nx, y: ny },
      penetration: penetration + 1
    }
  }

  return { collided: false }
}

export function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const lenSq = dx * dx + dy * dy

  if (lenSq === 0) {
    return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2)
  }

  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))

  const closestX = x1 + t * dx
  const closestY = y1 + t * dy

  return Math.sqrt((px - closestX) ** 2 + (py - closestY) ** 2)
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

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

export function distance(x1, y1, x2, y2) {
  return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2)
}

export function normalize(x, y) {
  const len = Math.sqrt(x * x + y * y) || 1
  return { x: x / len, y: y / len }
}

export function randomInRange(min, max) {
  return Math.random() * (max - min) + min
}

export function getRandomPositionInOctagon(cx, cy, innerRadius = COURT_RADIUS * 0.7) {
  const angle = Math.random() * Math.PI * 2
  const r = Math.random() * innerRadius
  return {
    x: cx + r * Math.cos(angle),
    y: cy + r * Math.sin(angle)
  }
}
