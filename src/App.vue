<template>
  <div class="game-container">
    <canvas
      ref="gameCanvas"
      :width="canvasWidth"
      :height="canvasHeight"
      class="game-canvas"
    ></canvas>

    <div class="game-header" v-if="gameState === 'playing' || gameState === 'game_over'">
      <div class="status-bar">
        <div class="round-info">
          <span class="label">回合</span>
          <span class="value">{{ round }}</span>
        </div>
        <div class="players-info">
          <span class="label">存活</span>
          <span class="value alive">{{ aliveCount }}</span>
          <span class="divider">/</span>
          <span class="value total">{{ totalPlayers }}</span>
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
      <div v-if="gameState === 'menu'" class="overlay">
        <div class="menu-panel">
          <h1 class="game-title">
            <span class="title-main">嘎嘎球</span>
            <span class="title-sub">对战</span>
          </h1>
          <p class="game-desc">在八角形球场中，用手击打红色嘎嘎球，击中对手膝盖以下即可淘汰对方，坚持到最后获胜！</p>

          <div class="settings-section">
            <div class="setting-item">
              <label>玩家人数</label>
              <div class="player-options">
                <button
                  v-for="n in [2, 3, 4, 6, 8]"
                  :key="n"
                  class="player-btn"
                  :class="{ active: selectedPlayers === n }"
                  @click="selectedPlayers = n"
                >
                  {{ n }}人
                </button>
              </div>
            </div>
            <div class="setting-item">
              <label>游戏模式</label>
              <div class="mode-options">
                <button
                  class="mode-btn"
                  :class="{ active: isHumanPlayer }"
                  @click="isHumanPlayer = true"
                >
                  🎮 我来参战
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
            开始对战
          </button>

          <div class="rules-box">
            <h3>游戏规则</h3>
            <ul>
              <li>🎯 球击中对手膝盖以下部位，对手被淘汰</li>
              <li>✋ 球碰到身体时可以反弹，不算淘汰</li>
              <li>🏆 最后留在场上的玩家获胜</li>
              <li>👥 淘汰后在球场外观战</li>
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
            <span v-if="winner">{{ winner.name }} 获胜！</span>
            <span v-else>平局</span>
          </h2>
          <p class="result-sub">
            <span v-if="winner?.isHuman">恭喜你赢得了比赛！</span>
            <span v-else-if="winner">再接再厉！</span>
          </p>
          <div class="elimination-list">
            <h4>淘汰顺序</h4>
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
            <button class="action-btn primary" @click="restartGame">再来一局</button>
            <button class="action-btn" @click="backToMenu">返回菜单</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { GameEngine } from './game/GameEngine.js'
import { GAME_STATE, COURT_RADIUS } from './game/constants.js'
import { getOctagonVertices } from './game/utils.js'

const gameCanvas = ref(null)
const canvasWidth = ref(900)
const canvasHeight = ref(800)

const selectedPlayers = ref(4)
const isHumanPlayer = ref(true)
const gameState = ref(GAME_STATE.MENU)
const round = ref(1)
const allPlayers = ref([])
const winner = ref(null)
const eliminatedList = ref([])

let gameEngine = null

const totalPlayers = computed(() => allPlayers.value.length)
const aliveCount = computed(() => allPlayers.value.filter(p => !p.eliminated).length)
const isHumanPlaying = computed(() => isHumanPlayer.value && gameState.value === GAME_STATE.PLAYING)

function updateGameInfo() {
  if (!gameEngine) return
  allPlayers.value = [...gameEngine.players]
  winner.value = gameEngine.winner
  eliminatedList.value = [...gameEngine.eliminatedPlayers]
  gameState.value = gameEngine.state
  round.value = gameEngine.round
}

let infoTimer = null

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

  if (gameEngine) {
    gameEngine.destroy()
  }

  gameEngine = new GameEngine(gameCanvas.value, selectedPlayers.value, isHumanPlayer.value)
  gameEngine.initGame()
  gameEngine.start()
  updateGameInfo()
  startInfoPolling()
}

function restartGame() {
  stopInfoPolling()
  if (gameEngine) {
    gameEngine.stop()
    gameEngine.playerCount = selectedPlayers.value
    gameEngine.isHumanPlayer = isHumanPlayer.value
    gameEngine.round = gameEngine.round + 1
    gameEngine.initGame()
    gameEngine.start()
    startInfoPolling()
  }
}

function backToMenu() {
  stopInfoPolling()
  if (gameEngine) {
    gameEngine.destroy()
    gameEngine = null
  }
  gameState.value = GAME_STATE.MENU
  allPlayers.value = []
  winner.value = null
  eliminatedList.value = []
}

function resizeCanvas() {
  const maxW = Math.min(window.innerWidth - 40, 900)
  const maxH = Math.min(window.innerHeight - 40, 800)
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

onMounted(() => {
  resizeCanvas()
  window.addEventListener('resize', resizeCanvas)
})

onUnmounted(() => {
  stopInfoPolling()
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
}

.game-canvas {
  display: block;
  border-radius: 16px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
}

.game-header {
  position: absolute;
  top: 20px;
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
  gap: 24px;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(10px);
  padding: 10px 24px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.round-info, .players-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.label {
  color: rgba(255, 255, 255, 0.6);
  font-size: 13px;
}

.value {
  font-weight: bold;
  font-size: 18px;
  color: #ffffff;
}

.value.alive {
  color: #4ade80;
}

.value.total {
  color: rgba(255, 255, 255, 0.5);
}

.divider {
  color: rgba(255, 255, 255, 0.3);
  margin: 0 2px;
}

.player-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  max-width: 700px;
}

.player-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
  padding: 6px 12px;
  border-radius: 20px;
  border: 1px solid var(--player-color);
  font-size: 12px;
  color: white;
  transition: all 0.3s;
}

.player-chip.eliminated {
  opacity: 0.4;
  text-decoration: line-through;
  filter: grayscale(0.6);
}

.player-chip.human {
  border-width: 2px;
  box-shadow: 0 0 10px var(--player-color);
}

.chip-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--player-color);
}

.chip-tag {
  background: var(--player-color);
  padding: 1px 6px;
  border-radius: 8px;
  font-size: 10px;
  font-weight: bold;
}

.controls-hint {
  position: absolute;
  bottom: 24px;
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
  padding: 12px 24px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.hint-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.key-group {
  display: flex;
  gap: 3px;
}

kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 8px;
  background: linear-gradient(180deg, #3a3a4a 0%, #2a2a3a 100%);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  color: white;
  font-size: 12px;
  font-weight: bold;
  font-family: monospace;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.3);
}

kbd.space {
  min-width: 80px;
}

.hint-text {
  color: rgba(255, 255, 255, 0.8);
  font-size: 13px;
}

.overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 20px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.menu-panel {
  background: linear-gradient(160deg, rgba(30, 41, 59, 0.95) 0%, rgba(15, 23, 42, 0.98) 100%);
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 24px;
  padding: 40px 48px;
  max-width: 500px;
  width: 100%;
  box-shadow: 0 25px 80px rgba(0, 0, 0, 0.6);
  text-align: center;
}

.game-title {
  margin-bottom: 16px;
  line-height: 1;
}

.title-main {
  display: block;
  font-size: 48px;
  font-weight: 900;
  background: linear-gradient(135deg, #f97316 0%, #ef4444 50%, #ec4899 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  letter-spacing: 4px;
}

.title-sub {
  display: block;
  font-size: 28px;
  color: #94a3b8;
  font-weight: 300;
  letter-spacing: 12px;
  margin-top: 4px;
}

.game-desc {
  color: #94a3b8;
  font-size: 14px;
  line-height: 1.7;
  margin-bottom: 28px;
}

.settings-section {
  margin-bottom: 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.setting-item {
  text-align: left;
}

.setting-item label {
  display: block;
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
  text-transform: uppercase;
  letter-spacing: 1px;
}

.player-options, .mode-options {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.player-btn, .mode-btn {
  flex: 1;
  min-width: 70px;
  padding: 10px 14px;
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.15);
  border-radius: 10px;
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.player-btn:hover, .mode-btn:hover {
  background: rgba(71, 85, 105, 0.8);
  transform: translateY(-1px);
}

.player-btn.active, .mode-btn.active {
  background: linear-gradient(135deg, #3b82f6 0%, #6366f1 100%);
  border-color: #60a5fa;
  color: white;
  box-shadow: 0 4px 15px rgba(59, 130, 246, 0.4);
}

.start-btn {
  width: 100%;
  padding: 16px 32px;
  background: linear-gradient(135deg, #f97316 0%, #ef4444 100%);
  border: none;
  border-radius: 12px;
  color: white;
  font-size: 18px;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 6px 25px rgba(249, 115, 22, 0.4);
  letter-spacing: 2px;
  margin-bottom: 24px;
}

.start-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 35px rgba(249, 115, 22, 0.5);
}

.start-btn:active {
  transform: translateY(0);
}

.rules-box {
  background: rgba(15, 23, 42, 0.6);
  border-radius: 12px;
  padding: 16px 20px;
  text-align: left;
}

.rules-box h3 {
  color: #f1f5f9;
  font-size: 14px;
  margin-bottom: 10px;
  color: #fbbf24;
}

.rules-box ul {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rules-box li {
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.5;
}

.result-panel {
  background: linear-gradient(160deg, rgba(30, 41, 59, 0.95) 0%, rgba(15, 23, 42, 0.98) 100%);
  border: 2px solid var(--winner-color);
  border-radius: 24px;
  padding: 40px 48px;
  max-width: 450px;
  width: 100%;
  box-shadow: 0 0 60px var(--winner-color), 0 25px 80px rgba(0, 0, 0, 0.6);
  text-align: center;
}

.trophy {
  font-size: 72px;
  margin-bottom: 8px;
  animation: bounce 1s infinite;
}

@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}

.result-title {
  font-size: 32px;
  color: var(--winner-color);
  margin-bottom: 8px;
  text-shadow: 0 0 20px var(--winner-color);
}

.result-sub {
  color: #94a3b8;
  font-size: 14px;
  margin-bottom: 24px;
}

.elimination-list {
  background: rgba(15, 23, 42, 0.6);
  border-radius: 12px;
  padding: 16px 20px;
  margin-bottom: 24px;
  text-align: left;
}

.elimination-list h4 {
  color: #64748b;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-bottom: 12px;
}

.elimination-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.elimination-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  font-size: 13px;
  color: #94a3b8;
}

.elimination-item.winner {
  color: var(--p-color);
  font-weight: bold;
  font-size: 15px;
}

.elimination-item .rank {
  width: 30px;
  color: #64748b;
  font-family: monospace;
}

.elimination-item.winner .rank {
  color: var(--p-color);
}

.elimination-item .dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--p-color);
}

.elimination-item.winner .dot {
  box-shadow: 0 0 10px var(--p-color);
}

.result-actions {
  display: flex;
  gap: 12px;
}

.action-btn {
  flex: 1;
  padding: 14px 20px;
  background: rgba(51, 65, 85, 0.6);
  border: 1px solid rgba(148, 163, 184, 0.15);
  border-radius: 10px;
  color: #cbd5e1;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.action-btn:hover {
  background: rgba(71, 85, 105, 0.8);
  transform: translateY(-1px);
}

.action-btn.primary {
  background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
  border-color: #4ade80;
  color: white;
  box-shadow: 0 4px 15px rgba(34, 197, 94, 0.4);
}

.action-btn.primary:hover {
  box-shadow: 0 6px 25px rgba(34, 197, 94, 0.5);
}
</style>
