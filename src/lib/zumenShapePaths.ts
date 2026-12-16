/**
 * 矩形サイズ (w x h) の外周に沿って、外側に膨らむ雲マーク（リビジョンクラウド）のSVGパスを生成
 */
export function buildCloudPath(w: number, h: number, pitch = 24): string {
  const width = Math.max(24, w);
  const height = Math.max(24, h);
  const p = Math.max(10, Math.min(60, pitch));

  const nx = Math.max(2, Math.round(width / p));
  const ny = Math.max(2, Math.round(height / p));
  const dx = width / nx;
  const dy = height / ny;

  const rxX = dx * 0.55;
  const ryX = dx * 0.48;
  const rxY = dy * 0.48;
  const ryY = dy * 0.55;

  let d = `M 0 0`;
  // 上辺 (左 -> 右)
  for (let i = 0; i < nx; i++) {
    const x2 = (i + 1) * dx;
    d += ` A ${rxX.toFixed(1)} ${ryX.toFixed(1)} 0 0 1 ${x2.toFixed(1)} 0`;
  }
  // 右辺 (上 -> 下)
  for (let i = 0; i < ny; i++) {
    const y2 = (i + 1) * dy;
    d += ` A ${rxY.toFixed(1)} ${ryY.toFixed(1)} 0 0 1 ${width.toFixed(1)} ${y2.toFixed(1)}`;
  }
  // 下辺 (右 -> 左)
  for (let i = 0; i < nx; i++) {
    const x2 = width - (i + 1) * dx;
    d += ` A ${rxX.toFixed(1)} ${ryX.toFixed(1)} 0 0 1 ${x2.toFixed(1)} ${height.toFixed(1)}`;
  }
  // 左辺 (下 -> 上)
  for (let i = 0; i < ny; i++) {
    const y2 = height - (i + 1) * dy;
    d += ` A ${rxY.toFixed(1)} ${ryY.toFixed(1)} 0 0 1 0 ${y2.toFixed(1)}`;
  }
  d += " Z";
  return d;
}

/**
 * 矩形サイズ (w x h) の外周に沿って、外向きに尖ったギザギザマークのSVGパスを生成
 */
export function buildZigzagPath(w: number, h: number, pitch = 20): string {
  const width = Math.max(24, w);
  const height = Math.max(24, h);
  const p = Math.max(8, Math.min(60, pitch));

  const nx = Math.max(2, Math.round(width / p));
  const ny = Math.max(2, Math.round(height / p));
  const dx = width / nx;
  const dy = height / ny;
  const ampX = Math.max(5, Math.min(18, dx * 0.38));
  const ampY = Math.max(5, Math.min(18, dy * 0.38));

  let d = `M 0 0`;
  // 上辺
  for (let i = 0; i < nx; i++) {
    const xm = (i + 0.5) * dx;
    const x2 = (i + 1) * dx;
    d += ` L ${xm.toFixed(1)} ${(-ampX).toFixed(1)} L ${x2.toFixed(1)} 0`;
  }
  // 右辺
  for (let i = 0; i < ny; i++) {
    const ym = (i + 0.5) * dy;
    const y2 = (i + 1) * dy;
    d += ` L ${(width + ampY).toFixed(1)} ${ym.toFixed(1)} L ${width.toFixed(1)} ${y2.toFixed(1)}`;
  }
  // 下辺
  for (let i = 0; i < nx; i++) {
    const xm = width - (i + 0.5) * dx;
    const x2 = width - (i + 1) * dx;
    d += ` L ${xm.toFixed(1)} ${(height + ampX).toFixed(1)} L ${x2.toFixed(1)} ${height.toFixed(1)}`;
  }
  // 左辺
  for (let i = 0; i < ny; i++) {
    const ym = height - (i + 0.5) * dy;
    const y2 = height - (i + 1) * dy;
    d += ` L ${(-ampY).toFixed(1)} ${ym.toFixed(1)} L 0 ${y2.toFixed(1)}`;
  }
  d += " Z";
  return d;
}
