export const COURT_RADIUS = 320
export const OCTAGON_SIDES = 8

export const BALL_RADIUS = 14
export const BALL_BIG_RADIUS = 22
export const BALL_FRICTION = 0.988
export const BALL_MIN_SPEED = 0.4
export const BALL_MAX_SPEED = 22
export const BALL_FAST_MAX_SPEED = 32
export const BALL_BOUNCE_DAMPING = 0.92
export const BALL_SPEED_TIER = {
  SLOW: 6,
  NORMAL: 12,
  FAST: 18,
  EXTREME: 25
}

export const PLAYER_RADIUS = 18
export const PLAYER_SPEED = 3.6
export const PLAYER_ARM_RANGE = 48
export const PLAYER_HIT_POWER = 13
export const PLAYER_HIT_POWER_MAX = 18
export const PLAYER_KNEE_HEIGHT_RATIO = 0.65

export const AI_REACTION_DELAY_BASE = 14
export const AI_MOVE_SPEED_BASE = 2.9
export const AI_STRATEGY = {
  AGGRESSIVE: 'aggressive',
  DEFENSIVE: 'defensive',
  BALANCED: 'balanced'
}

export const PLAYER_COLORS = [
  '#ef4444',
  '#3b82f6',
  '#22c55e',
  '#eab308',
  '#a855f7',
  '#f97316',
  '#14b8a6',
  '#ec4899',
  '#06b6d4',
  '#84cc16',
  '#f43f5e',
  '#6366f1'
]

export const PLAYER_NAMES = [
  '红方', '蓝方', '绿方', '黄方', '紫方', '橙方',
  '青方', '粉方', '靛方', '柠方', '玫方', '靛蓝'
]

export const COURT_THEME = {
  CLASSIC: 'classic',
  DESERT: 'desert',
  ICE: 'ice',
  NEON: 'neon'
}

export const COURT_THEMES = {
  [COURT_THEME.CLASSIC]: {
    name: '经典草皮',
    courtGradient: ['#4ade80', '#22c55e', '#16a34a'],
    courtBorder: '#15803d',
    centerDot: '#166534',
    lineColor: 'rgba(22, 101, 52, 0.2)',
    spectatorLine: 'rgba(148, 163, 184, 0.3)',
    ballColors: ['#fca5a5', '#ef4444', '#b91c1c', '#7f1d1d'],
    bg: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)'
  },
  [COURT_THEME.DESERT]: {
    name: '沙漠竞技场',
    courtGradient: ['#fcd34d', '#f59e0b', '#d97706'],
    courtBorder: '#92400e',
    centerDot: '#78350f',
    lineColor: 'rgba(120, 53, 15, 0.25)',
    spectatorLine: 'rgba(180, 140, 80, 0.35)',
    ballColors: ['#c4b5fd', '#8b5cf6', '#6d28d9', '#4c1d95'],
    bg: 'linear-gradient(135deg, #422006 0%, #713f12 50%, #78350f 100%)'
  },
  [COURT_THEME.ICE]: {
    name: '冰雪球场',
    courtGradient: ['#bae6fd', '#7dd3fc', '#38bdf8'],
    courtBorder: '#0369a1',
    centerDot: '#075985',
    lineColor: 'rgba(3, 105, 161, 0.2)',
    spectatorLine: 'rgba(125, 211, 252, 0.4)',
    ballColors: ['#fde68a', '#f59e0b', '#d97706', '#92400e'],
    bg: 'linear-gradient(135deg, #082f49 0%, #0c4a6e 50%, #0369a1 100%)'
  },
  [COURT_THEME.NEON]: {
    name: '霓虹赛场',
    courtGradient: ['#581c87', '#7e22ce', '#a21caf'],
    courtBorder: '#e879f9',
    centerDot: '#f0abfc',
    lineColor: 'rgba(232, 121, 249, 0.35)',
    spectatorLine: 'rgba(217, 70, 239, 0.5)',
    ballColors: ['#67e8f9', '#22d3ee', '#06b6d4', '#0891b2'],
    bg: 'linear-gradient(135deg, #0c0a1f 0%, #1a0a2e 50%, #2e1065 100%)'
  }
}

export const BALL_MODE = {
  NORMAL: 'normal',
  BIG: 'big',
  FAST: 'fast',
  DOUBLE: 'double'
}

export const BALL_MODES = {
  [BALL_MODE.NORMAL]: { name: '标准球', desc: '一球制，标准大小和速度' },
  [BALL_MODE.BIG]: { name: '巨型球', desc: '更大的球，更易击中' },
  [BALL_MODE.FAST]: { name: '极速球', desc: '球速更快，刺激翻倍' },
  [BALL_MODE.DOUBLE]: { name: '双球模式', desc: '两球同场，考验反应' }
}

export const MATCH_MODE = {
  SINGLE: 'single',
  BO3: 'bo3',
  TOURNAMENT: 'tournament'
}

export const MATCH_MODES = {
  [MATCH_MODE.SINGLE]: { name: '单局对决', rounds: 1 },
  [MATCH_MODE.BO3]: { name: '三局两胜', rounds: 3 },
  [MATCH_MODE.TOURNAMENT]: { name: '锦标赛', rounds: 5 }
}

export const GAME_STATE = {
  MENU: 'menu',
  PLAYING: 'playing',
  ROUND_END: 'round_end',
  GAME_OVER: 'game_over'
}
