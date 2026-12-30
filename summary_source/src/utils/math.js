export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Индекс одного из 8 направлений по углу (радианы)
export function angle8(angle) {
  return ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
}