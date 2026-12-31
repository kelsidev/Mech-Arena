// Определения волн для Mech Arena.
//
// Каждая волна — объект с параметрами спавна. Порядок = порядок волн в забеге.
// Длина массива = число волн за забег (используется WaveManager как totalWaves).
//
// Поля:
//   enemies   — количество врагов в волне (обязательно)
//   hpMult    — множитель HP врага (от CONFIG.enemyMaxHp)
//   speedMult — множитель скорости врага (от CONFIG.enemySpeed)
//   isBoss    — флаг боссовой волны (метаданные для HUD/звука/победы)
//   label     — короткая метка для HUD/логов
//   pauseAfter — (опционально) пауза после этой волны, сек.
//                Если не задано — используется CONFIG.waveIntermission.
//
// Заметка: поведение босса (спец. Enemy, фазы и т.п.) пока не реализовано —
// isBoss прокидывается в колбэк onWaveStart(waveNum, def), чтобы UI/звук
// могли реагировать. Когда появится класс босса — добавить сюда поле `enemyType`
// и учесть его в SpawnManager._createEnemy.

export const WAVE_DEFINITIONS = [
  { enemies: 3,  hpMult: 1.00, speedMult: 1.00, label: 'Разведка'  },
  { enemies: 4,  hpMult: 1.25, speedMult: 1.05, label: 'Патруль'  },
  { enemies: 5,  hpMult: 1.50, speedMult: 1.10, label: 'Зачистка' },
  { enemies: 6,  hpMult: 1.75, speedMult: 1.15, label: 'Штурм'    },
  { enemies: 7,  hpMult: 2.00, speedMult: 1.20, label: 'Натиск'   },
  { enemies: 8,  hpMult: 2.25, speedMult: 1.25, label: 'Оцепление' },
  { enemies: 9,  hpMult: 2.50, speedMult: 1.30, label: 'Прорыв'   },
  { enemies: 10, hpMult: 2.75, speedMult: 1.35, label: 'Лавина'   },
  { enemies: 11, hpMult: 3.00, speedMult: 1.40, label: 'Стена'    },
  { enemies: 12, hpMult: 3.50, speedMult: 1.50, label: 'БОСС', isBoss: true, pauseAfter: 4.0 },
];