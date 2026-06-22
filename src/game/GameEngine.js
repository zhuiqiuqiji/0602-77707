import {
  COURT_RADIUS,
  BALL_RADIUS,
  BALL_FRICTION,
  BALL_MIN_SPEED,
  BALL_MAX_SPEED,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_ARM_RANGE,
  PLAYER_HIT_POWER,
  AI_REACTION_DELAY,
  AI_MOVE_SPEED,
  PLAYER_COLORS,
  PLAYER_NAMES,
  GAME_STATE
} from './constants.js'
import {
  getOctagonVertices,
  circleOctagonCollision,
  circleCircleCollision,
  clamp,
  distance,
  normalize,
  randomInRange,
  getRandomPositionInOctagon
} from './utils.js'

export class GameEngine {
  constructor(canvas, playerCount = 4, isHumanPlayer = true) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.cx = canvas.width / 2
    this.cy = canvas.height / 2

    this.playerCount = playerCount
    this.isHumanPlayer = isHumanPlayer
    this.state = GAME_STATE.MENU
    this.winner = null
    this.round = 1

    this.octagonVertices = getOctagonVertices(this.cx, this.cy, COURT_RADIUS)
    this.players = []
    this.eliminatedPlayers = []
    this.ball = null
    this.keys = {}
    this.animationId = null
    this.lastTime = 0

    this.hitCooldowns = {}
    this.aiStates = {}

    this.setupInput()
  }

  setupInput() {
    this._onKeyDown = (e) => {
      this.keys[e.key.toLowerCase()] = true
      if (e.key === ' ' && this.state === GAME_STATE.PLAYING) {
        this.tryHitBall(0)
      }
    }
    this._onKeyUp = (e) => {
      this.keys[e.key.toLowerCase()] = false
    }
    window.addEventListener('keydown', this._onKeyDown)
    window.addEventListener('keyup', this._onKeyUp)
  }

  initGame() {
    this.players = []
    this.eliminatedPlayers = []
    this.winner = null
    this.hitCooldowns = {}
    this.aiStates = {}

    for (let i = 0; i < this.playerCount; i++) {
      const angle = (Math.PI * 2 * i) / this.playerCount - Math.PI / 2
      const r = COURT_RADIUS * 0.6
      const pos = {
        x: this.cx + r * Math.cos(angle),
        y: this.cy + r * Math.sin(angle)
      }

      const player = {
        id: i,
        name: PLAYER_NAMES[i],
        color: PLAYER_COLORS[i],
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        radius: PLAYER_RADIUS,
        isHuman: i === 0 && this.isHumanPlayer,
        eliminated: false,
        facing: 0,
        armSwing: 0
      }

      this.players.push(player)
      this.hitCooldowns[i] = 0
      this.aiStates[i] = {
        targetAngle: 0,
        reactionTimer: Math.floor(Math.random() * AI_REACTION_DELAY),
        moveDirection: { x: 0, y: 0 }
      }
    }

    this.ball = {
      x: this.cx,
      y: this.cy,
      vx: randomInRange(-3, 3),
      vy: randomInRange(-3, 3),
      radius: BALL_RADIUS,
      lastHitBy: null,
      groundBounces: 0
    }

    this.state = GAME_STATE.PLAYING
  }

  tryHitBall(playerId) {
    if (this.hitCooldowns[playerId] > 0) return

    const player = this.players[playerId]
    if (!player || player.eliminated) return

    const dist = distance(player.x, player.y, this.ball.x, this.ball.y)
    if (dist > PLAYER_ARM_RANGE + this.ball.radius) return

    const dir = normalize(this.ball.x - player.x, this.ball.y - player.y)
    const power = PLAYER_HIT_POWER + Math.random() * 4

    this.ball.vx = dir.x * power
    this.ball.vy = dir.y * power
    this.ball.lastHitBy = playerId
    this.hitCooldowns[playerId] = 20
    player.armSwing = 10
  }

  updatePlayerInput() {
    const human = this.players[0]
    if (!human || human.eliminated) return

    let dx = 0, dy = 0
    if (this.keys['w'] || this.keys['arrowup']) dy -= 1
    if (this.keys['s'] || this.keys['arrowdown']) dy += 1
    if (this.keys['a'] || this.keys['arrowleft']) dx -= 1
    if (this.keys['d'] || this.keys['arrowright']) dx += 1

    if (dx !== 0 || dy !== 0) {
      const norm = normalize(dx, dy)
      human.vx = norm.x * PLAYER_SPEED
      human.vy = norm.y * PLAYER_SPEED
      human.facing = Math.atan2(dy, dx)
    } else {
      human.vx *= 0.8
      human.vy *= 0.8
    }
  }

  updateAI(playerId) {
    const player = this.players[playerId]
    if (!player || player.eliminated || player.isHuman) return

    const state = this.aiStates[playerId]
    state.reactionTimer--

    if (state.reactionTimer <= 0) {
      state.reactionTimer = Math.floor(Math.random() * AI_REACTION_DELAY) + 5

      const ball = this.ball
      const toBall = normalize(ball.x - player.x, ball.y - player.y)
      const distToBall = distance(player.x, player.y, ball.x, ball.y)

      const toCenter = normalize(this.cx - player.x, this.cy - player.y)

      if (distToBall > PLAYER_ARM_RANGE + 30) {
        state.moveDirection = toBall
      } else {
        state.moveDirection = toCenter
        state.moveDirection.x += randomInRange(-0.3, 0.3)
        state.moveDirection.y += randomInRange(-0.3, 0.3)
        state.moveDirection = normalize(state.moveDirection.x, state.moveDirection.y)
      }

      if (distToBall < PLAYER_ARM_RANGE + this.ball.radius + 5 && this.hitCooldowns[playerId] <= 0) {
        this.tryHitBall(playerId)
      }
    }

    player.vx = state.moveDirection.x * AI_MOVE_SPEED
    player.vy = state.moveDirection.y * AI_MOVE_SPEED

    if (Math.abs(player.vx) > 0.1 || Math.abs(player.vy) > 0.1) {
      player.facing = Math.atan2(player.vy, player.vx)
    }
  }

  updatePlayers(dt) {
    for (const player of this.players) {
      if (player.eliminated) continue

      player.x += player.vx * dt
      player.y += player.vy * dt

      const collision = circleOctagonCollision(player.x, player.y, player.radius, this.octagonVertices)
      if (collision.collided) {
        player.x += collision.normal.x * collision.penetration
        player.y += collision.normal.y * collision.penetration
        player.vx *= -0.3
        player.vy *= -0.3
      }

      for (const other of this.players) {
        if (other.id === player.id || other.eliminated) continue
        const pColl = circleCircleCollision(player.x, player.y, player.radius, other.x, other.y, other.radius)
        if (pColl.collided) {
          player.x -= pColl.normal.x * pColl.penetration * 0.5
          player.y -= pColl.normal.y * pColl.penetration * 0.5
        }
      }

      if (player.armSwing > 0) player.armSwing--
    }

    for (const id in this.hitCooldowns) {
      if (this.hitCooldowns[id] > 0) this.hitCooldowns[id]--
    }
  }

  updateBall(dt) {
    const ball = this.ball

    ball.vx *= Math.pow(BALL_FRICTION, dt)
    ball.vy *= Math.pow(BALL_FRICTION, dt)

    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy)
    if (speed < BALL_MIN_SPEED) {
      ball.vx += randomInRange(-0.5, 0.5)
      ball.vy += randomInRange(-0.5, 0.5)
    }
    if (speed > BALL_MAX_SPEED) {
      ball.vx = (ball.vx / speed) * BALL_MAX_SPEED
      ball.vy = (ball.vy / speed) * BALL_MAX_SPEED
    }

    ball.x += ball.vx * dt
    ball.y += ball.vy * dt

    const collision = circleOctagonCollision(ball.x, ball.y, ball.radius, this.octagonVertices)
    if (collision.collided) {
      ball.x += collision.normal.x * collision.penetration
      ball.y += collision.normal.y * collision.penetration

      const dot = ball.vx * collision.normal.x + ball.vy * collision.normal.y
      ball.vx -= 2 * dot * collision.normal.x
      ball.vy -= 2 * dot * collision.normal.y
      ball.vx *= 0.9
      ball.vy *= 0.9
      ball.groundBounces++
    }

    for (const player of this.players) {
      if (player.eliminated) continue

      const bColl = circleCircleCollision(ball.x, ball.y, ball.radius, player.x, player.y, player.radius)
      if (bColl.collided) {
        const kneeThreshold = player.radius * 0.65

        if (ball.y > player.y + kneeThreshold && ball.lastHitBy !== player.id) {
          this.eliminatePlayer(player.id)
        } else {
          ball.x -= bColl.normal.x * bColl.penetration
          ball.y -= bColl.normal.y * bColl.penetration

          const dot = ball.vx * bColl.normal.x + ball.vy * bColl.normal.y
          ball.vx -= 2 * dot * bColl.normal.x
          ball.vy -= 2 * dot * bColl.normal.y
          ball.vx *= 0.7
          ball.vy *= 0.7
        }
      }
    }
  }

  eliminatePlayer(playerId) {
    const player = this.players[playerId]
    if (!player || player.eliminated) return

    player.eliminated = true
    this.eliminatedPlayers.push(player)

    const angle = (Math.PI * 2 * this.eliminatedPlayers.length) / Math.max(this.playerCount, 8)
    const spectatorRadius = COURT_RADIUS + 80
    player.x = this.cx + spectatorRadius * Math.cos(angle)
    player.y = this.cy + spectatorRadius * Math.sin(angle)
    player.vx = 0
    player.vy = 0

    this.checkWinner()
  }

  checkWinner() {
    const alive = this.players.filter(p => !p.eliminated)
    if (alive.length <= 1) {
      this.winner = alive[0] || null
      this.state = GAME_STATE.GAME_OVER
    }
  }

  update(dt) {
    if (this.state !== GAME_STATE.PLAYING) return

    this.updatePlayerInput()

    for (let i = 1; i < this.players.length; i++) {
      this.updateAI(i)
    }

    this.updatePlayers(dt)
    this.updateBall(dt)
  }

  draw() {
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)

    this.drawCourt()
    this.drawSpectatorArea()
    this.drawPlayers()
    this.drawBall()
  }

  drawCourt() {
    const ctx = this.ctx

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(this.octagonVertices[0].x, this.octagonVertices[0].y)
    for (let i = 1; i < this.octagonVertices.length; i++) {
      ctx.lineTo(this.octagonVertices[i].x, this.octagonVertices[i].y)
    }
    ctx.closePath()

    const gradient = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, COURT_RADIUS)
    gradient.addColorStop(0, '#4ade80')
    gradient.addColorStop(0.7, '#22c55e')
    gradient.addColorStop(1, '#16a34a')
    ctx.fillStyle = gradient
    ctx.fill()

    ctx.strokeStyle = '#15803d'
    ctx.lineWidth = 3
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(this.cx, this.cy, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#166534'
    ctx.fill()

    ctx.strokeStyle = 'rgba(22, 101, 52, 0.2)'
    ctx.lineWidth = 1
    for (let r = 60; r < COURT_RADIUS; r += 60) {
      ctx.beginPath()
      for (let i = 0; i < this.octagonVertices.length; i++) {
        const v = this.octagonVertices[i]
        const angle = Math.atan2(v.y - this.cy, v.x - this.cx)
        const px = this.cx + r * Math.cos(angle)
        const py = this.cy + r * Math.sin(angle)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.stroke()
    }

    ctx.restore()
  }

  drawSpectatorArea() {
    const ctx = this.ctx
    ctx.save()
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)'
    ctx.lineWidth = 2
    ctx.setLineDash([5, 5])
    ctx.beginPath()
    ctx.arc(this.cx, this.cy, COURT_RADIUS + 60, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  drawPlayers() {
    const ctx = this.ctx

    for (const player of this.eliminatedPlayers) {
      this.drawPlayer(player, true)
    }

    for (const player of this.players) {
      if (player.eliminated) continue
      this.drawPlayer(player, false)
    }
  }

  drawPlayer(player, isSpectator) {
    const ctx = this.ctx
    ctx.save()
    ctx.translate(player.x, player.y)

    if (!isSpectator) {
      ctx.beginPath()
      ctx.arc(0, 0, PLAYER_ARM_RANGE, 0, Math.PI * 2)
      ctx.fillStyle = player.color + '15'
      ctx.fill()
      ctx.strokeStyle = player.color + '40'
      ctx.lineWidth = 1
      ctx.stroke()
    }

    ctx.rotate(player.facing)

    ctx.beginPath()
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2)

    if (isSpectator) {
      ctx.globalAlpha = 0.45
      ctx.fillStyle = player.color
    } else {
      const gradient = ctx.createRadialGradient(-5, -5, 0, 0, 0, player.radius)
      gradient.addColorStop(0, this.lightenColor(player.color, 30))
      gradient.addColorStop(1, player.color)
      ctx.fillStyle = gradient
    }
    ctx.fill()

    ctx.strokeStyle = isSpectator ? this.darkenColor(player.color, 20) : '#ffffff'
    ctx.lineWidth = isSpectator ? 1 : 2
    ctx.stroke()
    ctx.globalAlpha = 1

    const armAngle = player.armSwing > 0 ? -0.5 + (player.armSwing / 10) * 1.0 : -0.3
    ctx.beginPath()
    ctx.moveTo(0, 0)
    const armLen = PLAYER_ARM_RANGE * 0.7
    ctx.lineTo(Math.cos(armAngle) * armLen, Math.sin(armAngle) * armLen)
    ctx.strokeStyle = player.color
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(Math.cos(armAngle) * armLen, Math.sin(armAngle) * armLen, 6, 0, Math.PI * 2)
    ctx.fillStyle = this.lightenColor(player.color, 20)
    ctx.fill()

    ctx.restore()

    ctx.save()
    ctx.fillStyle = isSpectator ? 'rgba(255,255,255,0.5)' : '#ffffff'
    ctx.font = 'bold 12px Microsoft YaHei'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText(player.name, player.x, player.y + player.radius + 5)
    ctx.restore()
  }

  drawBall() {
    if (!this.ball) return
    const ctx = this.ctx
    const ball = this.ball

    ctx.save()
    ctx.translate(ball.x, ball.y)

    ctx.beginPath()
    ctx.arc(3, 3, ball.radius, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(0,0,0,0.25)'
    ctx.fill()

    ctx.beginPath()
    ctx.arc(0, 0, ball.radius, 0, Math.PI * 2)
    const gradient = ctx.createRadialGradient(-4, -4, 0, 0, 0, ball.radius)
    gradient.addColorStop(0, '#fca5a5')
    gradient.addColorStop(0.5, '#ef4444')
    gradient.addColorStop(1, '#b91c1c')
    ctx.fillStyle = gradient
    ctx.fill()

    ctx.strokeStyle = '#7f1d1d'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(-ball.radius * 0.8, 0)
    ctx.quadraticCurveTo(0, -ball.radius * 0.4, ball.radius * 0.8, 0)
    ctx.strokeStyle = 'rgba(127, 29, 29, 0.6)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.restore()
  }

  lightenColor(hex, amount) {
    const num = parseInt(hex.slice(1), 16)
    const r = Math.min(255, (num >> 16) + amount)
    const g = Math.min(255, ((num >> 8) & 0x00FF) + amount)
    const b = Math.min(255, (num & 0x0000FF) + amount)
    return `rgb(${r},${g},${b})`
  }

  darkenColor(hex, amount) {
    const num = parseInt(hex.slice(1), 16)
    const r = Math.max(0, (num >> 16) - amount)
    const g = Math.max(0, ((num >> 8) & 0x00FF) - amount)
    const b = Math.max(0, (num & 0x0000FF) - amount)
    return `rgb(${r},${g},${b})`
  }

  gameLoop = (timestamp) => {
    const deltaTime = timestamp - this.lastTime
    this.lastTime = timestamp

    const dt = Math.min(deltaTime / 16.67, 3)

    this.update(dt)
    this.draw()

    this.animationId = requestAnimationFrame(this.gameLoop)
  }

  start() {
    this.lastTime = performance.now()
    this.animationId = requestAnimationFrame(this.gameLoop)
  }

  stop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId)
      this.animationId = null
    }
  }

  destroy() {
    this.stop()
    window.removeEventListener('keydown', this._onKeyDown)
    window.removeEventListener('keyup', this._onKeyUp)
  }
}
