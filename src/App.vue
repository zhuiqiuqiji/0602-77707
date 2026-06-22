<template>
  <div class="game-container" :style="{ background: currentThemeBg }">
    <canvas
      ref="gameCanvas"
      :width="canvasWidth"
      :height="canvasHeight"
      class="game-canvas"
    ></canvas>

    <div class="game-header" v-if="gameState === 'playing' || gameState === 'round_end' || gameState === 'game_over'">
      <div class="status-bar">
        <div class="round-info">
          <span class="label">回合</span>
          <span class="value">{{ round }}</span>
          <span class="sub">/{{ matchRounds }}</span>
        </div>
        <div class="players-info">
          <span class="label">存活</span>
          <span class="value alive">{{ aliveCount }}</span>
          <span class="divider">/</span>
          <span class="value total">{{ totalPlayers }}</span>
        </div>
        <div class="mode-info">
          <span class="mode-tag" :class="ballMode">{{ ballModeLabel }}</span>
          <span class="theme-tag" :class="courtTheme">{{ themeLabel }}</span>
        </div>
      </div>
      <div class="player-list">
        <div
          v-for="player in allPlayers"
          :key="player.id"
          class="player-chip"
          :class="{ eliminated: player.eliminated, human: player.isHuman }"
          :style="{ '--player-color': player.color }"
        >
          <span class="chip-dot"></span>
          <span class="chip-name">{{ player.name }}</span>
          <span v-if="player.isHuman" class="chip-tag">你</span>
          <span v-else class="chip-tag" :class="player.strategy">{{ strategyLabel(player.strategy) }}</span>
          <span v-if="player.wins > 0" class="chip-wins">{{ '★'.repeat(player.wins) }}</span>
        </div>
      </div>
    </div>

    <div class="controls-hint" v-if="gameState === 'playing' && isHumanPlaying">
      <div class="hint-box">
        <div class="hint-row">
          <span class="key-group">
            <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>
          </span>
          <span class="hint-text">移动</span>
        </div>
        <div class="hint-row">
          <kbd class="space">空格</kbd>
          <span class="hint-text">击球</span>
        </div>
      </div>
    </div>

    <Transition name="fade">
      <div v-if="gameState === 'round_end'" class="overlay">
        <div class="round-panel">
          <div class="round-badge">第 {{ round }} 回合结束</div>
          <h2 class="round-winner" :style="{ color: roundWinner?.color || '#fff' }">
            🏆 {{ roundWinner?.name || '无人' }} 获胜！
          </h2>
          <div class="round-scoreboard">
            <div v-for="player in sortedPlayers" :key="player.id" class="score-row" :style="{ '--pc': player.color }">
              <span class="score-dot"></span>
              <span class="score-name">{{ player.name }}</span>
              <span class="score-stars">{{ '★'.repeat(player.wins || 0) }}</span>
            </div>
          </div>
          <p class="round-next">即将开始第 {{ round + 1 }} 回合...</p>
          <button class="action-btn primary" @click="goNextRound">立即开始下一回合</button>
        </div>
      </div>
    </Transition>

    <Transition name="fade">
      <div v-if="gameState === 'menu'" class="overlay">
        <div class="menu-panel">
          <h1 class="game-title">
            <span class="title-main">嘎嘎球</span>
            <span class="title-sub">对战</span>
          </h1>
          <p class="game-desc">八角球场中手击嘎嘎球，击中对手膝盖以下淘汰对方，坚持到最后获胜！</p>

          <div class="settings-grid">
            <div class="setting-item">
              <label>🏟️ 球场主题</label>
              <div class="theme-options">
                <button
                  v-for="(t, key) in themes"
                  :key="key"
                  class="theme-btn"
                  :class="{ active: courtTheme === key }"
                  :style="{ background: `linear-gradient(135deg, ${t.courtGradient[0]}, ${t.courtGradient[2]})` }"
                  @click="courtTheme = key"
                >
                  <span class="theme-name">{{ t.name }}</span>
                </button>
              </div>
            </div>

            <div class="setting-item">
              <label>👥 玩家人数</label>
              <div class="player-options">
                <button
                  v-for="n in [2, 3, 4, 6, 8, 10, 12]"
                  :key="n"
                  class="player-btn"
                  :class="{ active: selectedPlayers === n }"
                  @click="selectedPlayers = n"
                >
                  {{ n }}
                </button>
              </div>
            </div>

            <div class="setting-item">
              <label>⚽ 球模式</label>
              <div class="ball-options">
                <button
                  v-for="(b, key) in ballModes"
                  :key="key"
                  class="ball-btn"
                  :class="{ active: ballMode === key }"
                  @click="ballMode = key"
                  :title="b.desc"
                >
                  <span class="ball-icon">{{ ballIcon(key) }}</span>
                  <span class="ball-name">{{ b.name }}</span>
                </button>
              </div>
            </div>

            <div class="setting-item">
              <label>🏆 赛事模式</label>
              <div class="match-options">
                <button
                  v-for="(m, key) in matchModes"
                  :key="key"
                  class="match-btn"
                  :class="{ active: matchMode === key }"
                  @click="matchMode = key"
                >
                  {{ m.name }}
                </button>
              </div>
            </div>

            <div class="setting-item full">
              <label>🎮 游戏模式</label>
              <div class="mode-options">
                <button
                  class="mode-btn"
                  :class="{ active: isHumanPlayer }"
                  @click="isHumanPlayer = true"
                >
                  🎯 我来参战（红方）
                </button>
                <button
                  class="mode-btn"
                  :class="{ active: !isHumanPlayer }"
                  @click="isHumanPlayer = false"
                >
                  👀 观战模式
                </button>
              </div>
            </div>
          </div>

          <button class="start-btn" @click="startGame">
            ⚡ 开始对战
          </button>

          <div class="rules-box">
            <h3>🎮 游戏规则</h3>
            <ul>
              <li>🎯 嘎嘎球击中对手膝盖以下 → 对手被淘汰</li>
              <li>✋ 球碰到身体上半部分会反弹，不算淘汰</li>
              <li>🤖 AI有三种策略：⚔️进攻 / 🛡️防守 / ⚖️均衡</li>
              <li>🏆 最后留在八角球场的玩家赢得回合</li>
              <li>👥 被淘汰后在球场外围观战</li>
            </ul>
          </div>
        </div>
      </div>
    </Transition>

    <Transition name="fade">
      <div v-if="gameState === 'game_over'" class="overlay">
        <div class="result-panel" :style="{ '--winner-color': winner?.color || '#22c55e' }">
          <div class="trophy">🏆</div>
          <h2 class="result-title">
            <span v-if="winner">{{ winner.name }} 赢得比赛！</span>
            <span v-else>比赛结束</span>
          </h2>
          <p class="result-sub">
            <span v-if="winner?.isHuman">🎉 恭喜你成为嘎嘎球王者！</span>
            <span v-else-if="winner">再接再厉，下次你就是冠军！</span>
          </p>

          <div class="scoreboard">
            <h4>最终排名</h4>
            <div class="score-rows">
              <div
                v-for="(p, i) in sortedPlayers"
                :key="p.id"
                class="score-row final"
                :class="{ winner: p.id === winner?.id }"
                :style="{ '--pc': p.color }"
              >
                <span class="rank">{{ i === 0 && p.id === winner?.id ? '👑' : `#${i + 1}` }}</span>
                <span class="score-dot"></span>
                <span class="score-name">{{ p.name }}</span>
                <span class="score-stars">{{ '★'.repeat(p.wins || 0) }}</span>
              </div>
            </div>
          </div>

          <div class="elimination-list">
            <h4>本局淘汰顺序</h4>
            <div class="elimination-items">
              <div
                v-for="(p, i) in eliminatedList"
                :key="p.id"
                class="elimination-item"
                :style="{ '--p-color': p.color }"
              >
                <span class="rank">#{{ i + 1 }}</span>
                <span class="dot"></span>
                <span class="name">{{ p.name }}</span>
              </div>
              <div
                v-if="winner"
                class="elimination-item winner"
                :style="{ '--p-color': winner.color }"
              >
                <span class="rank">👑</span>
                <span class="dot"></span>
                <span class="name">{{ winner.name }}</span>
              </div>
            </div>
          </div>

          <div class="result-actions">
            <button class="action-btn primary" @click="restartGame">🔁 再来一局</button>
            <button class="action-btn" @click="backToMenu">🏠 返回菜单</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { GameEngine } from './game/GameEngine.js'
import {
  GAME_STATE,
  COURT_THEME,
  COURT_THEMES,
  BALL_MODE,
  BALL_MODES,
  MATCH_MODE,
  MATCH_MODES,
  AI_STRATEGY,
  COURT_RADIUS
} from './game/constants.js'
import { getOctagonVertices } from './game/utils.js'

const gameCanvas = ref(null)
const canvasWidth = ref(960)
const canvasHeight = ref(860)

const selectedPlayers = ref(4)
const isHumanPlayer = ref(true)
const courtTheme = ref(COURT_THEME.CLASSIC)
const ballMode = ref(BALL_MODE.NORMAL)
const matchMode = ref(MATCH_MODE.SINGLE)

const gameState = ref(GAME_STATE.MENU)
const round = ref(1)
const allPlayers = ref([])
const winner = ref(null)
const roundWinner = ref(null)
const eliminatedList = ref([])

let gameEngine = null
let infoTimer = null
let nextRoundTimer = null

const themes = COURT_THEMES
const ballModes = BALL_MODES
const matchModes = MATCH_MODES

const totalPlayers = computed(() => allPlayers.value.length)
const aliveCount = computed(() => allPlayers.value.filter(p => !p.eliminated).length)
const isHumanPlaying = computed(() => isHumanPlayer.value && gameState.value === GAME_STATE.PLAYING)
const matchRounds = computed(() => MATCH_MODES[matchMode.value]?.rounds || 1)
const ballModeLabel = computed(() => BALL_MODES[ballMode.value]?.name || '')
const themeLabel = computed(() => COURT_THEMES[courtTheme.value]?.name || '')
const currentThemeBg = computed(() => COURT_THEMES[courtTheme.value]?.bg || '')
const sortedPlayers = computed(() => [...allPlayers.value].sort((a, b) => (b.wins || 0) - (a.wins || 0)))

function strategyLabel(s) {
  if (s === AI_STRATEGY.AGGRESSIVE) return '⚔️'
  if (s === AI_STRATEGY.DEFENSIVE) return '🛡️'
  return '⚖️'
}

function ballIcon(key) {
  if (key === BALL_MODE.BIG) return '🔴'
  if (key === BALL_MODE.FAST) return '💨'
  if (key === BALL_MODE.DOUBLE) return '⚽⚽'
  return '⚽'
}

function updateGameInfo() {
  if (!gameEngine) return
  allPlayers.value = [...gameEngine.players]
  winner.value = gameEngine.winner
  eliminatedList.value = [...gameEngine.eliminatedPlayers]
  round.value = gameEngine.round

  const prevState = gameState.value
  gameState.value = gameEngine.state

  if (prevState === GAME_STATE.PLAYING && gameState.value === GAME_STATE.ROUND_END) {
    roundWinner.value = gameEngine.winner
    scheduleNextRound()
  }
}

function scheduleNextRound() {
  clearTimeout(nextRoundTimer)
  nextRoundTimer = setTimeout(() => {
    if (gameEngine && gameEngine.state === GAME_STATE.ROUND_END) {
      goNextRound()
    }
  }, 3500)
}

function goNextRound() {
  clearTimeout(nextRoundTimer)
  stopInfoPolling()
  if (gameEngine) {
    gameEngine.nextRound()
    startInfoPolling()
  }
}

function startInfoPolling() {
  infoTimer = setInterval(updateGameInfo, 50)
}

function stopInfoPolling() {
  if (infoTimer) {
    clearInterval(infoTimer)
    infoTimer = null
  }
}

function startGame() {
  if (!gameCanvas.value) return
  stopInfoPolling()
  clearTimeout(nextRoundTimer)

  if (gameEngine) {
    gameEngine.destroy()
  }

  gameEngine = new GameEngine(gameCanvas.value, {
    playerCount: selectedPlayers.value,
    isHumanPlayer: isHumanPlayer.value,
    courtTheme: courtTheme.value,
    ballMode: ballMode.value,
    matchMode: matchMode.value
  })
  gameEngine.initGame()
  gameEngine.start()
  updateGameInfo()
  startInfoPolling()
}

function restartGame() {
  stopInfoPolling()
  clearTimeout(nextRoundTimer)
  if (gameEngine) {
    gameEngine.stop()
    gameEngine.playerCount = selectedPlayers.value
    gameEngine.isHumanPlayer = isHumanPlayer.value
    gameEngine.courtTheme = courtTheme.value
    gameEngine.ballMode = ballMode.value
    gameEngine.matchMode = matchMode.value
    gameEngine.round = 1
    gameEngine.roundScores = {}
    gameEngine.initGame()
    gameEngine.start()
    startInfoPolling()
  }
}

function backToMenu() {
  stopInfoPolling()
  clearTimeout(nextRoundTimer)
  if (gameEngine) {
    gameEngine.destroy()
    gameEngine = null
  }
  gameState.value = GAME_STATE.MENU
  allPlayers.value = []
  winner.value = null
  eliminatedList.value = []
  roundWinner.value = null
  round.value = 1
}

function resizeCanvas() {
  const maxW = Math.min(window.innerWidth - 40, 960)
  const maxH = Math.min(window.innerHeight - 40, 860)
  canvasWidth.value = maxW
  canvasHeight.value = maxH

  if (gameEngine) {
    gameEngine.canvas.width = maxW
    gameEngine.canvas.height = maxH
    gameEngine.cx = maxW / 2
    gameEngine.cy = maxH / 2
    gameEngine.octagonVertices = getOctagonVertices(gameEngine.cx, gameEngine.cy, COURT_RADIUS)
  }
}

watch([courtTheme, ballMode, matchMode], () => {
  document.body.style.background = COURT_THEMES[courtTheme.value]?.bg || ''
})

onMounted(() => {
  resizeCanvas()
  window.addEventListener('resize', resizeCanvas)
  document.body.style.background = COURT_THEMES[courtTheme.value]?.bg || ''
})

onUnmounted(() => {
  stopInfoPolling()
  clearTimeout(nextRoundTimer)
  if (gameEngine) {
    gameEngine.destroy()
  }
  window.removeEventListener('resize', resizeCanvas)
})
</script>

<style scoped>
.game-container {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  transition: background 0.5s ease;
}

.game-canvas {
  display: block;
  border-radius: 18px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
}

.game-header {
  position: absolute;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  z-index: 10;
  pointer-events: none;
}

.status-bar {
  display: flex;
  gap: 20px;
  align-items: center;
  background: rgba(0, 0, 0, 0.58);
  backdrop-filter: blur(12px);
  padding: 10px 22px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.round-info, .players-info {
  display: flex;
  align-items: center;
  gap: 6px;
}

.label {
  color: rgba(255, 255, 255, 0.55);
  font-size: 12px;
}

.value {
  font-weight: bold;
  font-size: 18px;
  color: #ffffff;
}

.value.alive { color: #4ade80; }
.value.total { color: rgba(255, 255, 255, 0.45); }
.sub { color: rgba(255, 255, 255, 0.35); font-size: 14px; }
.divider { color: rgba(255, 255, 255, 0.25); margin: 0 2px; }

.mode-info { display: flex; gap: 8px; }

.mode-tag, .theme-tag {
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 600;
  color: white;
}

.mode-tag.normal { background: linear-gradient(135deg, #64748b, #475569); }
.mode-tag.big { background: linear-gradient(135deg, #ef4444, #dc2626); }
.mode-tag.fast { background: linear-gradient(135deg, #f59e0b, #d97706); }
.mode-tag.double { background: linear-gradient(135deg, #8b5cf6, #7c3aed); }

.theme-tag.classic { background: linear-gradient(135deg, #22c55e, #16a34a); }
.theme-tag.desert { background: linear-gradient(135deg, #f59e0b, #d97706); }
.theme-tag.ice { background: linear-gradient(135deg, #38bdf8, #0ea5e9); }
.theme-tag.neon { background: linear-gradient(135deg, #a21caf, #86198f); }

.player-list {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  justify-content: center;
  max-width: 800px;
}

.player-chip {
  display: flex;
  align-items: center;
  gap: 5px;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
  padding: 5px 10px;
  border-radius: 18px;
  border: 1px solid var(--player-color);
  font-size: 11px;
  color: white;
  transition: all 0.3s;
}

.player-chip.eliminated {
  opacity: 0.35;
  text-decoration: line-through;
  filter: grayscale(0.7);
}

.player-chip.human {
  border-width: 2px;
  box-shadow: 0 0 10px var(--player-color);
}

.chip-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--player-color);
}

.chip-tag {
  font-size: 10px;
  opacity: 0.85;
}

.chip-wins {
  color: #fbbf24;
  font-size: 10px;
  letter-spacing: 1px;
}

.controls-hint {
  position: absolute;
  bottom: 22px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  pointer-events: none;
}

.hint-box {
  display: flex;
  gap: 20px;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(10px);
  padding: 11px 22px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.hint-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.key-group { display: flex; gap: 3px; }

kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 7px;
  background: linear-gradient(180deg, #3a3a4a 0%, #2a2a3a 100%);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  color: white;
  font-size: 11px;
  font-weight: bold;
  font-family: monospace;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.3);
}

kbd.space { min-width: 75px; }

.hint-text {
  color: rgba(255, 255, 255, 0.8);
  font-size: 12px;
}

.overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 20px;
  overflow-y: auto;
}

.fade-enter-active, .fade-leave-active { transition: opacity 0.3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.menu-panel {
  background: linear-gradient(160deg, rgba(30, 41, 59, 0.97) 0%, rgba(15, 23, 42, 0.99) 100%);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 24px;
  padding: 32px 38px;
  max-width: 680px;
  width: 100%;
  box-shadow: 0 25px 80px rgba(0, 0, 0, 0.6);
}

.game-title {
  margin-bottom: 10px;
  line-height: 1;
  text-align: center;
}

.title-main {
  display: block;
  font-size: 44px;
  font-weight: 900;
  background: linear-gradient(135deg, #f97316 0%, #ef4444 50%, #ec4899 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  letter-spacing: 4px;
}

.title-sub {
  display: block;
  font-size: 24px;
  color: #94a3b8;
  font-weight: 300;
  letter-spacing: 10px;
  margin-top: 4px;
}

.game-desc {
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.7;
  margin-bottom: 22px;
  text-align: center;
}

.settings-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 22px;
}

.setting-item {
  background: rgba(15, 23, 42, 0.5);
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.08);
}

.setting-item.full { grid-column: 1 / -1; }

.setting-item label {
  display: block;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 8px;
}

.theme-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}

.theme-btn {
  padding: 8px 10px;
  border: 2px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
  color: white;
  text-shadow: 0 1px 3px rgba(0,0,0,0.5);
}

.theme-btn.active {
  border-color: white;
  transform: scale(1.03);
  box-shadow: 0 0 15px rgba(255,255,255,0.3);
}

.theme-name {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
}

.player-options {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
}

.player-btn {
  padding: 8px 0;
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.15);
  border-radius: 8px;
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}

.player-btn:hover { background: rgba(71, 85, 105, 0.8); transform: translateY(-1px); }

.player-btn.active {
  background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%);
  border-color: #60a5fa;
  color: white;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
}

.ball-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}

.ball-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 6px;
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.15);
  border-radius: 8px;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.ball-btn:hover { background: rgba(71, 85, 105, 0.8); }

.ball-btn.active {
  background: linear-gradient(135deg, #8b5cf6, #6366f1);
  border-color: #a78bfa;
  color: white;
  box-shadow: 0 4px 12px rgba(139, 92, 246, 0.4);
}

.ball-icon { font-size: 14px; }

.match-options {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
}

.match-btn {
  padding: 8px 4px;
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.15);
  border-radius: 8px;
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.match-btn:hover { background: rgba(71, 85, 105, 0.8); }

.match-btn.active {
  background: linear-gradient(135deg, #22c55e, #16a34a);
  border-color: #4ade80;
  color: white;
  box-shadow: 0 4px 12px rgba(34, 197, 94, 0.4);
}

.mode-options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.mode-btn {
  padding: 12px;
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.15);
  border-radius: 10px;
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.mode-btn:hover { background: rgba(71, 85, 105, 0.8); transform: translateY(-1px); }

.mode-btn.active {
  background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%);
  border-color: #60a5fa;
  color: white;
  box-shadow: 0 4px 15px rgba(59, 130, 246, 0.4);
}

.start-btn {
  width: 100%;
  padding: 14px 28px;
  background: linear-gradient(135deg, #f97316 0%, #ef4444 100%);
  border: none;
  border-radius: 12px;
  color: white;
  font-size: 17px;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 6px 22px rgba(249, 115, 22, 0.45);
  letter-spacing: 2px;
  margin-bottom: 18px;
}

.start-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(249, 115, 22, 0.55); }
.start-btn:active { transform: translateY(0); }

.rules-box {
  background: rgba(15, 23, 42, 0.55);
  border-radius: 12px;
  padding: 14px 18px;
}

.rules-box h3 {
  color: #fbbf24;
  font-size: 13px;
  margin-bottom: 8px;
}

.rules-box ul {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.rules-box li {
  color: #94a3b8;
  font-size: 12px;
  line-height: 1.5;
}

.round-panel {
  background: linear-gradient(160deg, rgba(30, 41, 59, 0.97) 0%, rgba(15, 23, 42, 0.99) 100%);
  border: 2px solid rgba(251, 191, 36, 0.5);
  border-radius: 22px;
  padding: 32px 40px;
  max-width: 420px;
  width: 100%;
  text-align: center;
  box-shadow: 0 0 40px rgba(251, 191, 36, 0.25);
}

.round-badge {
  display: inline-block;
  padding: 6px 16px;
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  color: #78350f;
  font-weight: bold;
  font-size: 13px;
  border-radius: 20px;
  margin-bottom: 14px;
}

.round-winner {
  font-size: 28px;
  margin-bottom: 18px;
  text-shadow: 0 0 15px currentColor;
}

.round-scoreboard {
  background: rgba(15, 23, 42, 0.6);
  border-radius: 12px;
  padding: 14px 18px;
  margin-bottom: 14px;
  text-align: left;
}

.score-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
  font-size: 13px;
  color: #cbd5e1;
}

.score-row .rank { width: 32px; color: #94a3b8; font-family: monospace; font-weight: bold; }
.score-row.final.winner { color: var(--pc); font-weight: bold; font-size: 15px; }
.score-row.final.winner .rank { color: var(--pc); font-size: 16px; }
.score-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--pc); }
.score-name { flex: 1; }
.score-stars { color: #fbbf24; letter-spacing: 1px; }

.round-next {
  color: #94a3b8;
  font-size: 13px;
  margin-bottom: 14px;
}

.result-panel {
  background: linear-gradient(160deg, rgba(30, 41, 59, 0.97) 0%, rgba(15, 23, 42, 0.99) 100%);
  border: 2px solid var(--winner-color);
  border-radius: 22px;
  padding: 30px 36px;
  max-width: 460px;
  width: 100%;
  text-align: center;
  box-shadow: 0 0 55px var(--winner-color), 0 25px 80px rgba(0, 0, 0, 0.6);
}

.trophy {
  font-size: 64px;
  margin-bottom: 4px;
  animation: bounce 1s infinite;
}

@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

.result-title {
  font-size: 28px;
  color: var(--winner-color);
  margin-bottom: 6px;
  text-shadow: 0 0 18px var(--winner-color);
}

.result-sub {
  color: #94a3b8;
  font-size: 13px;
  margin-bottom: 18px;
}

.scoreboard, .elimination-list {
  background: rgba(15, 23, 42, 0.6);
  border-radius: 12px;
  padding: 12px 16px;
  margin-bottom: 14px;
  text-align: left;
}

.scoreboard h4, .elimination-list h4 {
  color: #64748b;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-bottom: 8px;
}

.score-rows, .elimination-items {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.elimination-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0;
  font-size: 12px;
  color: #94a3b8;
}

.elimination-item.winner {
  color: var(--p-color);
  font-weight: bold;
  font-size: 14px;
}

.elimination-item .rank { width: 28px; color: #64748b; font-family: monospace; }
.elimination-item.winner .rank { color: var(--p-color); }
.elimination-item .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--p-color); }
.elimination-item.winner .dot { box-shadow: 0 0 8px var(--p-color); }

.result-actions {
  display: flex;
  gap: 10px;
  margin-top: 4px;
}

.action-btn {
  flex: 1;
  padding: 12px 18px;
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.15);
  border-radius: 10px;
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.action-btn:hover { background: rgba(71, 85, 105, 0.8); transform: translateY(-1px); }

.action-btn.primary {
  background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
  border-color: #4ade80;
  color: white;
  box-shadow: 0 4px 14px rgba(34, 197, 94, 0.4);
}

.action-btn.primary:hover { box-shadow: 0 6px 22px rgba(34, 197, 94, 0.5); }
</style>
