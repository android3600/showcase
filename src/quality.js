// 품질 단계 판정: 기준은 데스크톱이고, 폰에서는 부드럽게 돌아가는 것을 우선한다

/**
 * @param {{ width: number, coarsePointer: boolean }} device
 * @returns {'high' | 'low'}
 */
export function pickQualityTier({ width, coarsePointer }) {
  return coarsePointer || width < 768 ? 'low' : 'high';
}
