import {
  COURT_RADIUS,
  BALL_RADIUS,
  BALL_BIG_RADIUS,
  BALL_FRICTION,
  BALL_MIN_SPEED,
  BALL_MAX_SPEED,
  BALL_FAST_MAX_SPEED,
  BALL_BOUNCE_DAMPING,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_ARM_RANGE,
  PLAYER_HIT_POWER,
  PLAYER_HIT_POWER_MAX,
  AI_REACTION_DELAY_BASE,
  AI_MOVE_SPEED_BASE,
  AI_STRATEGY,
  PLAYER_COLORS,
  PLAYER_NAMES,
  GAME_STATE,
  COURT_THEME,
  COURT_THEMES,
  BALL_MODE,
  MATCH_MODES,
  MATCH_MODE
} from './constants.js'
import {
  getOctagonVertices,
  circleOctagonCollision,
  circleCircleCollision,
  reflectVelocity,
  clamp,
  distance,
  normalize,
  randomInRange,
  lerp,
  angleBetween,
  angleDiff,
  getEvenSpacedPositions,
  getRandomPositionInOctagon
} from './utils.js'

export class GameEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.cx = canvas.width / 2
    this.cy = canvas.height / 2

    this.playerCount = options.playerCount ?? 4
    this.isHumanPlayer = options.isHumanPlayer ?? true
    this.courtTheme = options.courtTheme ?? COURT_THEME.CLASSIC
    this.ballMode = options.ballMode ?? BALL_MODE.NORMAL
    this.matchMode = options.matchMode ?? MATCH_MODE.SINGLE

    this.state = GAME_STATE.MENU
    this.winner = null
    this.round = 1
    this.roundScores = {}

    this.octagonVertices = getOctagonVertices(this.cx, this.cy, COURT_RADIUS)
    this.players = []
    this.eliminatedPlayers = []
    this.balls = []
    this.keys = {}
    this.animationId = null
    this.lastTime = 0

    this.hitCooldowns = {}
    this.aiStates = {}
    this.particles = []
    this._onKeyDown = null
    this._onKeyUp = null

    this.setupInput()
  }

  get theme() {
    return COURT_THEMES[this.courtTheme] || COURT_THEMES[COURT_THEME.CLASSIC]
  }

  get ballRadius() {
    return this.ballMode === BALL_MODE.BIG ? BALL_BIG_RADIUS : BALL_RADIUS
  }

  get ballMaxSpeed() {
    return this.ballMode === BALL_MODE.FAST ? BALL_FAST_MAX_SPEED : BALL_MAX_SPEED
  }

  get matchConfig() {
    return MATCH_MODES[this.matchMode] || MATCH_MODES[MATCH_MODE.SINGLE]
  }

  setupInput() {
    this._onKeyDown = (e) => {
      this.keys[e.key.toLowerCase()] = true
      if (e.key === ' ' && this.state === GAME_STATE.PLAYING) {
        this.tryHitBall(0)
        e.preventDefault()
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
    this.balls = []
    this.hitCooldowns = {}
    this.aiStates = {}
    this.particles = []

    const strategies = Object.values(AI_STRATEGY)
    const positions = getEvenSpacedPositions(this.cx, this.cy, this.playerCount, COURT_RADIUS * 0.72)

    for (let i = 0; i < this.playerCount; i++) {
      const pos = positions[i]
      const strategy = strategies[i % strategies.length]

      const player = {
        id: i,
        name: PLAYER_NAMES[i % PLAYER_NAMES.length],
        color: PLAYER_COLORS[i % PLAYER_COLORS.length],
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        radius: PLAYER_RADIUS,
        isHuman: i === 0 && this.isHumanPlayer,
        eliminated: false,
        facing: 0,
        armSwing: 0,
        strategy,
        wins: this.roundScores[i] || 0
      }

      this.players.push(player)
      this.hitCooldowns[i] = 0
      this.aiStates[i] = {
        reactionTimer: Math.floor(Math.random() * AI_REACTION_DELAY_BASE) + 5,
        moveDirection: { x: 0, y: 0 },
        targetBall: null,
        dodgeDirection: null,
        dodgeTimer: 0
      }
    }

    this.spawnBalls()
    this.state = GAME_STATE.PLAYING
  }

  spawnBalls() {
    const count = this.ballMode === BALL_MODE.DOUBLE ? 2 : 1
    const r = this.ballRadius

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count - Math.PI / 2
      const dist = COURT_RADIUS * 0.25
      this.balls.push({
        id: i,
        x: this.cx + Math.cos(angle) * dist,
        y: this.cy + Math.sin(angle) * dist,
        vx: randomInRange(-4, 4),
        vy: randomInRange(-4, 4),
        radius: r,
        lastHitBy: null,
        bounceCount: 0
      })
    }
  }

  tryHitBall(playerId, ballIndex = null) {
    if (this.hitCooldowns[playerId] > 0) return

    const player = this.players[playerId]
    if (!player || player.eliminated) return

    let targetIdx = ballIndex
    if (targetIdx === null) {
      let closestDist = Infinity
      for (let i = 0; i < this.balls.length; i++) {
        const b = this.balls[i]
        const d = distance(player.x, player.y, b.x, b.y)
        if (d < closestDist) {
          closestDist = d
          targetIdx = i
        }
      }
    }

    const ball = this.balls[targetIdx]
    if (!ball) return

    const dist = distance(player.x, player.y, ball.x, ball.y)
    if (dist > PLAYER_ARM_RANGE + ball.radius) return

    const dir = normalize(ball.x - player.x, ball.y - player.y)
    const power = PLAYER_HIT_POWER + Math.random() * (PLAYER_HIT_POWER_MAX - PLAYER_HIT_POWER)

    ball.vx = dir.x * power
    ball.vy = dir.y * power
    ball.lastHitBy = playerId
    this.hitCooldowns[playerId] = 22
    player.armSwing = 12

    this.spawnHitParticles(ball.x, ball.y, player.color)
  }

  spawnHitParticles(x, y, color) {
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = randomInRange(2, 5)
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 30,
        maxLife: 30,
        color,
        size: randomInRange(2, 5)
      })
    }
  }

  spawnEliminationParticles(x, y, color) {
    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = randomInRange(3, 7)
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 45,
        maxLife: 45,
        color,
        size: randomInRange(3, 6)
      })
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= 0.94
      p.vy *= 0.94
      p.life -= dt
      if (p.life <= 0) this.particles.splice(i, 1)
    }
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
      human.vx *= 0.78
      human.vy *= 0.78
    }
  }

  getAIMoveSpeed(strategy) {
    switch (strategy) {
      case AI_STRATEGY.AGGRESSIVE: return AI_MOVE_SPEED_BASE * 1.15
      case AI_STRATEGY.DEFENSIVE: return AI_MOVE_SPEED_BASE * 0.85
      default: return AI_MOVE_SPEED_BASE
    }
  }

  getAIReactionDelay(strategy) {
    switch (strategy) {
      case AI_STRATEGY.AGGRESSIVE: return Math.floor(AI_REACTION_DELAY_BASE * 0.7)
      case AI_STRATEGY.DEFENSIVE: return Math.floor(AI_REACTION_DELAY_BASE * 1.2)
      default: return AI_REACTION_DELAY_BASE
    }
  }

  findThreateningBall(player) {
    let closestBall = null
    let closestTime = Infinity

    for (const ball of this.balls) {
      if (ball.lastHitBy === player.id) continue
      const dx = ball.x - player.x
      const dy = ball.y - player.y
      const dist = Math.sqrt(dx * dx + dy * dy)
      const relativeVx = ball.vx
      const relativeVy = ball.vy
      const dotProduct = dx * relativeVx + dy * relativeVy

      if (dotProduct < 0) {
        const approachSpeed = Math.sqrt(relativeVx * relativeVx + relativeVy * relativeVy)
        const timeToImpact = dist / Math.max(approachSpeed, 1)
        if (timeToImpact < closestTime && dist < COURT_RADIUS * 0.7) {
          closestTime = timeToImpact
          closestBall = ball
        }
      }
    }
    return closestBall
  }

  updateAI(playerId) {
    const player = this.players[playerId]
    if (!player || player.eliminated || player.isHuman) return

    const state = this.aiStates[playerId]
    state.reactionTimer--

    if (state.reactionTimer > 0) return
    state.reactionTimer = this.getAIReactionDelay(player.strategy) + Math.floor(Math.random() * 4)

    const strategy = player.strategy
    const moveSpeed = this.getAIMoveSpeed(strategy)

    if (state.dodgeTimer > 0) {
      state.dodgeTimer--
      if (state.dodgeDirection) {
        player.vx = state.dodgeDirection.x * moveSpeed * 1.3
        player.vy = state.dodgeDirection.y * moveSpeed * 1.3
      }
      return
    }

    if (strategy === AI_STRATEGY.DEFENSIVE) {
      const threat = this.findThreateningBall(player)
      if (threat && distance(player.x, player.y, threat.x, threat.y) < 120) {
        const perpX = -threat.vy
        const perpY = threat.vx
        const norm = normalize(perpX, perpY)
        state.dodgeDirection = norm
        state.dodgeTimer = 12
        player.vx = norm.x * moveSpeed * 1.4
        player.vy = norm.y * moveSpeed * 1.4
        return
      }
    }

    let nearestBall = null
    let nearestDist = Infinity
    for (const ball of this.balls) {
      const d = distance(player.x, player.y, ball.x, ball.y)
      if (d < nearestDist) {
        nearestDist = d
        nearestBall = ball
      }
    }

    if (!nearestBall) return

    let targetDir
    const hitRange = PLAYER_ARM_RANGE + nearestBall.radius + 10

    if (strategy === AI_STRATEGY.AGGRESSIVE) {
      const toBall = normalize(nearestBall.x - player.x, nearestBall.y - player.y)
      if (nearestDist > hitRange) {
        targetDir = toBall
      } else {
        targetDir = toBall
      }

      if (nearestDist < hitRange + 20 && this.hitCooldowns[playerId] <= 0) {
        this.tryHitBall(playerId)
      }
    } else if (strategy === AI_STRATEGY.DEFENSIVE) {
      const toCenter = normalize(this.cx - player.x, this.cy - player.y)
      const toBall = normalize(nearestBall.x - player.x, nearestBall.y - player.y)

      if (nearestDist < 100) {
        targetDir = normalize(-toBall.x + toCenter.x * 0.5, -toBall.y + toCenter.y * 0.5)
      } else if (nearestDist > 200) {
        targetDir = toCenter
      } else {
        targetDir = toCenter
      }

      if (nearestDist < hitRange && this.hitCooldowns[playerId] <= 0) {
        this.tryHitBall(playerId)
      }
    } else {
      const toBall = normalize(nearestBall.x - player.x, nearestBall.y - player.y)
      const toCenter = normalize(this.cx - player.x, this.cy - player.y)

      if (nearestDist > hitRange + 20) {
        targetDir = toBall
      } else if (nearestDist < hitRange - 10) {
        targetDir = normalize(-toBall.x + toCenter.x * 0.3, -toBall.y + toCenter.y * 0.3)
      } else {
        targetDir = normalize(toBall.x * 0.6 + toCenter.x * 0.4, toBall.y * 0.6 + toCenter.y * 0.4)
      }

      if (nearestDist < hitRange && this.hitCooldowns[playerId] <= 0 && Math.random() < 0.35) {
        this.tryHitBall(playerId)
      }
    }

    const noiseX = randomInRange(-0.15, 0.15)
    const noiseY = randomInRange(-0.15, 0.15)
    state.moveDirection = normalize(targetDir.x + noiseX, targetDir.y + noiseY)

    player.vx = state.moveDirection.x * moveSpeed
    player.vy = state.moveDirection.y * moveSpeed

    if (Math.abs(player.vx) > 0.1 || Math.abs(player.vy) > 0.1) {
      const targetFacing = Math.atan2(state.moveDirection.y, state.moveDirection.x)
      player.facing = lerp(player.facing, targetFacing, 0.15)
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
        const ref = reflectVelocity(player.vx, player.vy, collision.normal.x, collision.normal.y, 0.4)
        player.vx = ref.vx
        player.vy = ref.vy
      }

      for (const other of this.players) {
        if (other.id === player.id || other.eliminated) continue
        const pColl = circleCircleCollision(player.x, player.y, player.radius, other.x, other.y, other.radius)
        if (pColl.collided) {
          player.x -= pColl.normal.x * pColl.penetration * 0.5
          player.y -= pColl.normal.y * pColl.penetration * 0.5
          other.x += pColl.normal.x * pColl.penetration * 0.5
          other.y += pColl.normal.y * pColl.penetration * 0.5
        }
      }

      if (player.armSwing > 0) player.armSwing--
    }

    for (const id in this.hitCooldowns) {
      if (this.hitCooldowns[id] > 0) this.hitCooldowns[id] -= dt
    }
  }

  updateBalls(dt) {
    for (let bi = this.balls.length - 1; bi >= 0; bi--) {
      const ball = this.balls[bi]

      ball.vx *= Math.pow(BALL_FRICTION, dt)
      ball.vy *= Math.pow(BALL_FRICTION, dt)

      const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy)
      if (speed < BALL_MIN_SPEED) {
        ball.vx += randomInRange(-0.5, 0.5) * dt
        ball.vy += randomInRange(-0.5, 0.5) * dt
      }
      if (speed > this.ballMaxSpeed) {
        ball.vx = (ball.vx / speed) * this.ballMaxSpeed
        ball.vy = (ball.vy / speed) * this.ballMaxSpeed
      }

      ball.x += ball.vx * dt
      ball.y += ball.vy * dt

      const collision = circleOctagonCollision(ball.x, ball.y, ball.radius, this.octagonVertices)
      if (collision.collided) {
        ball.x += collision.normal.x * collision.penetration
        ball.y += collision.normal.y * collision.penetration
        const ref = reflectVelocity(ball.vx, ball.vy, collision.normal.x, collision.normal.y, BALL_BOUNCE_DAMPING)
        ball.vx = ref.vx
        ball.vy = ref.vy
        ball.bounceCount++
      }

      for (const player of this.players) {
        if (player.eliminated) continue

        const bColl = circleCircleCollision(ball.x, ball.y, ball.radius, player.x, player.y, player.radius)
        if (bColl.collided) {
          const kneeY = player.y + player.radius * 0.62

          if (ball.y > kneeY && ball.lastHitBy !== player.id) {
            this.spawnEliminationParticles(player.x, player.y, player.color)
            this.eliminatePlayer(player.id)
          } else {
            ball.x -= bColl.normal.x * bColl.penetration
            ball.y -= bColl.normal.y * bColl.penetration
            const ref = reflectVelocity(ball.vx, ball.vy, bColl.normal.x, bColl.normal.y, 0.8)
            ball.vx = ref.vx
            ball.vy = ref.vy
          }
        }
      }

      for (let bj = 0; bj < bi; bj++) {
        const other = this.balls[bj]
        const bbColl = circleCircleCollision(ball.x, ball.y, ball.radius, other.x, other.y, other.radius)
        if (bbColl.collided) {
          const v1 = { x: ball.vx, y: ball.vy }
          const v2 = { x: other.vx, y: other.vy }
          ball.vx = v2.x
          ball.vy = v2.y
          other.vx = v1.x
          other.vy = v1.y
          ball.x -= bbColl.normal.x * bbColl.penetration * 0.5
          ball.y -= bbColl.normal.y * bbColl.penetration * 0.5
          other.x += bbColl.normal.x * bbColl.penetration * 0.5
          other.y += bbColl.normal.y * bbColl.penetration * 0.5
        }
      }
    }
  }

  eliminatePlayer(playerId) {
    const player = this.players[playerId]
    if (!player || player.eliminated) return

    player.eliminated = true
    this.eliminatedPlayers.push(player)

    const angle = (Math.PI * 2 * this.eliminatedPlayers.length) / Math.max(this.playerCount + 1, 8) + Math.PI
    const spectatorRadius = COURT_RADIUS + 70
    player.x = this.cx + spectatorRadius * Math.cos(angle)
    player.y = this.cy + spectatorRadius * Math.sin(angle)
    player.vx = 0
    player.vy = 0

    this.checkRoundEnd()
  }

  checkRoundEnd() {
    const alive = this.players.filter(p => !p.eliminated)
    if (alive.length <= 1) {
      this.winner = alive[0] || null
      if (this.winner) {
        this.winner.wins = (this.winner.wins || 0) + 1
        this.roundScores[this.winner.id] = this.winner.wins
      }

      const winsNeeded = Math.ceil(this.matchConfig.rounds / 2)
      const hasMatchWinner = this.players.some(p => p.wins >= winsNeeded)

      if (hasMatchWinner || this.round >= this.matchConfig.rounds) {
        let topWins = 0
        let matchWinner = null
        for (const p of this.players) {
          if ((p.wins || 0) > topWins) {
            topWins = p.wins || 0
            matchWinner = p
          }
        }
        this.winner = matchWinner
        this.state = GAME_STATE.GAME_OVER
      } else {
        this.state = GAME_STATE.ROUND_END
      }
    }
  }

  nextRound() {
    this.round++
    this.initGame()
  }

  update(dt) {
    if (this.state !== GAME_STATE.PLAYING) return

    this.updatePlayerInput()

    for (let i = 1; i < this.players.length; i++) {
      this.updateAI(i)
    }

    this.updatePlayers(dt)
    this.updateBalls(dt)
    this.updateParticles(dt)
  }

  draw() {
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)

    this.drawCourt()
    this.drawSpectatorArea()
    this.drawPlayers()
    this.drawBalls()
    this.drawParticles()
  }

  drawCourt() {
    const ctx = this.ctx
    const theme = this.theme

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(this.octagonVertices[0].x, this.octagonVertices[0].y)
    for (let i = 1; i < this.octagonVertices.length; i++) {
      ctx.lineTo(this.octagonVertices[i].x, this.octagonVertices[i].y)
    }
    ctx.closePath()

    const gradient = ctx.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, COURT_RADIUS)
    gradient.addColorStop(0, theme.courtGradient[0])
    gradient.addColorStop(0.7, theme.courtGradient[1])
    gradient.addColorStop(1, theme.courtGradient[2])
    ctx.fillStyle = gradient
    ctx.fill()

    ctx.strokeStyle = theme.courtBorder
    ctx.lineWidth = 4
    ctx.stroke()

    if (this.courtTheme === COURT_THEME.NEON) {
      ctx.shadowColor = theme.courtBorder
      ctx.shadowBlur = 20
      ctx.stroke()
      ctx.shadowBlur = 0
    }

    ctx.beginPath()
    ctx.arc(this.cx, this.cy, 7, 0, Math.PI * 2)
    ctx.fillStyle = theme.centerDot
    ctx.fill()

    ctx.strokeStyle = theme.lineColor
    ctx.lineWidth = 1
    for (let r = 64; r < COURT_RADIUS; r += 64) {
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
    const theme = this.theme
    ctx.save()
    ctx.strokeStyle = theme.spectatorLine
    ctx.lineWidth = 2
    ctx.setLineDash([6, 6])
    ctx.beginPath()
    ctx.arc(this.cx, this.cy, COURT_RADIUS + 55, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  drawPlayers() {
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
      ctx.fillStyle = player.color + '18'
      ctx.fill()
      ctx.strokeStyle = player.color + '50'
      ctx.lineWidth = 1
      ctx.stroke()
    }

    ctx.rotate(player.facing)

    ctx.beginPath()
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2)

    if (isSpectator) {
      ctx.globalAlpha = 0.4
      ctx.fillStyle = player.color
    } else {
      const gradient = ctx.createRadialGradient(-5, -5, 0, 0, 0, player.radius)
      gradient.addColorStop(0, this.lightenColor(player.color, 40))
      gradient.addColorStop(1, player.color)
      ctx.fillStyle = gradient
    }
    ctx.fill()

    ctx.strokeStyle = isSpectator ? this.darkenColor(player.color, 20) : '#ffffff'
    ctx.lineWidth = isSpectator ? 1 : 2
    ctx.stroke()
    ctx.globalAlpha = 1

    const swingProgress = player.armSwing > 0 ? player.armSwing / 12 : 0
    const armAngle = -0.35 - swingProgress * 1.1
    ctx.beginPath()
    ctx.moveTo(0, 0)
    const armLen = PLAYER_ARM_RANGE * 0.72
    const handX = Math.cos(armAngle) * armLen
    const handY = Math.sin(armAngle) * armLen
    ctx.lineTo(handX, handY)
    ctx.strokeStyle = player.color
    ctx.lineWidth = 6
    ctx.lineCap = 'round'
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(handX, handY, 7, 0, Math.PI * 2)
    ctx.fillStyle = this.lightenColor(player.color, 25)
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.restore()

    ctx.save()
    ctx.fillStyle = isSpectator ? 'rgba(255,255,255,0.45)' : '#ffffff'
    ctx.font = 'bold 12px Microsoft YaHei'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillText(player.name, player.x, player.y + player.radius + 6)
    if (!isSpectator) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      ctx.font = '10px Microsoft YaHei'
      const strategyLabels = { [AI_STRATEGY.AGGRESSIVE]: '进攻', [AI_STRATEGY.DEFENSIVE]: '防守', [AI_STRATEGY.BALANCED]: '均衡' }
      const label = player.isHuman ? '你' : (strategyLabels[player.strategy] || '')
      if (label) ctx.fillText(label, player.x, player.y + player.radius + 20)
      if (player.wins > 0) {
        ctx.fillStyle = '#fbbf24'
        ctx.font = 'bold 11px Microsoft YaHei'
        ctx.fillText('★'.repeat(player.wins), player.x, player.y - player.radius - 16)
      }
    }
    ctx.restore()
  }

  drawBalls() {
    const theme = this.theme
    for (const ball of this.balls) {
      this.drawBall(ball, theme)
    }
  }

  drawBall(ball, theme) {
    const ctx = this.ctx
    const colors = theme.ballColors

    ctx.save()
    ctx.translate(ball.x, ball.y)

    ctx.beginPath()
    ctx.arc(3, 3, ball.radius, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(0,0,0,0.28)'
    ctx.fill()

    ctx.beginPath()
    ctx.arc(0, 0, ball.radius, 0, Math.PI * 2)
    const gradient = ctx.createRadialGradient(-4, -4, 0, 0, 0, ball.radius)
    gradient.addColorStop(0, colors[0])
    gradient.addColorStop(0.5, colors[1])
    gradient.addColorStop(1, colors[2])
    ctx.fillStyle = gradient
    ctx.fill()

    ctx.strokeStyle = colors[3]
    ctx.lineWidth = 2
    ctx.stroke()

    if (this.ballMode === BALL_MODE.FAST) {
      ctx.shadowColor = colors[1]
      ctx.shadowBlur = 12
      ctx.stroke()
      ctx.shadowBlur = 0
    }

    ctx.beginPath()
    ctx.moveTo(-ball.radius * 0.8, 0)
    ctx.quadraticCurveTo(0, -ball.radius * 0.45, ball.radius * 0.8, 0)
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(-ball.radius * 0.5, ball.radius * 0.3)
    ctx.quadraticCurveTo(0, ball.radius * 0.1, ball.radius * 0.5, ball.radius * 0.3)
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.restore()
  }

  drawParticles() {
    const ctx = this.ctx
    for (const p of this.particles) {
      const alpha = p.life / p.maxLife
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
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
    if (this._onKeyDown) window.removeEventListener('keydown', this._onKeyDown)
    if (this._onKeyUp) window.removeEventListener('keyup', this._onKeyUp)
  }
}
