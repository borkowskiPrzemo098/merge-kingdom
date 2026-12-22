// Postacie rysowane w kodzie i droga na mapie: wspólne dla królestwa w Phaserze i w partii.
export interface Look { skin: string; hair: string; coat: string; coat2: string; hat: string; crown?: boolean }
export const LOOK: Look[] = [
  { skin: '#f6cfa4', hair: '#7a4320', coat: '#3f7fc4', coat2: '#2d5f97', hat: '#e2b04a' },
  { skin: '#eab98a', hair: '#3b2414', coat: '#c8452f', coat2: '#96301f', hat: '' },
  { skin: '#f9d9b8', hair: '#d9862f', coat: '#5a9b3c', coat2: '#40752a', hat: '#8a5729' },
  { skin: '#b97a4b', hair: '#241509', coat: '#e6a02c', coat2: '#b87716', hat: '' },
  { skin: '#f3c79c', hair: '#c9c2b4', coat: '#7d8a99', coat2: '#5a6673', hat: '#5a6673' },
  { skin: '#8f5a35', hair: '#1c1008', coat: '#2f9c93', coat2: '#1f736c', hat: '#f1e3c0' },
];
/** Mała postać rysowana w kodzie: duża głowa, płaszcz, kapelusz. Cień jest częścią obrazka. */
export function person(t: { getContext(): CanvasRenderingContext2D; refresh(): void }, i: number, look?: Look) {
  const c = t.getContext(), L = look ?? LOOK[i], el = (x: number, y: number, rx: number, ry: number, f: string) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  el(36, 93, 21, 6, 'rgba(30,45,10,.35)');
  el(28, 88, 7, 5, '#4a2c14'); el(44, 88, 7, 5, '#4a2c14');
  const g = c.createLinearGradient(16, 0, 56, 0); g.addColorStop(0, L.coat); g.addColorStop(1, L.coat2); c.fillStyle = g;
  c.beginPath(); c.moveTo(27, 48); c.quadraticCurveTo(12, 66, 15, 85); c.quadraticCurveTo(36, 93, 57, 85); c.quadraticCurveTo(60, 66, 45, 48); c.closePath(); c.fill();
  el(15, 68, 5.5, 7, L.coat); el(57, 68, 5.5, 7, L.coat2); el(14, 75, 4.5, 4.5, L.skin); el(58, 75, 4.5, 4.5, L.skin);
  c.fillStyle = 'rgba(255,243,216,.9)'; c.fillRect(17, 70, 38, 4);
  el(36, 33, 20, 20, L.hair); el(36, 37, 16.5, 16, L.skin);
  el(30, 38, 2.4, 3.2, '#3a2413'); el(43, 38, 2.4, 3.2, '#3a2413'); el(25, 44, 3.6, 2.4, 'rgba(226,110,80,.4)'); el(47, 44, 3.6, 2.4, 'rgba(226,110,80,.4)');
  c.strokeStyle = '#8a4a2a'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(36.5, 43, 4, 0.3, 2.8); c.stroke();
  if (L.hat) { el(36, 23, 25, 6.5, L.hat); c.fillStyle = L.hat; c.beginPath(); c.ellipse(36, 20, 15, 14, 0, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(70,41,15,.45)'; c.fillRect(21, 17, 30, 3.5); }
  else { c.fillStyle = L.hair; c.beginPath(); c.ellipse(36, 27, 17.5, 11, 0, Math.PI, 0); c.fill(); }
  if (L.crown) { c.fillStyle = '#ffc233'; c.strokeStyle = '#a8650a'; c.lineWidth = 1.6; c.lineJoin = 'round'; c.beginPath(); c.moveTo(22, 21); c.lineTo(20, 6); c.lineTo(28, 13); c.lineTo(36, 3); c.lineTo(44, 13); c.lineTo(52, 6); c.lineTo(50, 21); c.closePath(); c.fill(); c.stroke(); el(36, 16, 2.4, 2.4, '#d43b2a'); el(27, 17, 1.8, 1.8, '#3a86c8'); el(45, 17, 1.8, 1.8, '#3a86c8'); }
  t.refresh();
}

/** Droga na mapie, od polany do królewskiego wzgórza. */
export const ROAD: [number, number][] = [[715, 1470], [652, 1370], [650, 1320], [722, 1245], [735, 1180], [690, 1108], [612, 1040], [640, 1000], [692, 950], [778, 880], [760, 830], [672, 762], [650, 712], [758, 640], [770, 592], [702, 545], [612, 500], [612, 465], [700, 430], [788, 388], [806, 330]];
export const REACH: Record<string, number> = { las: 6, jezioro: 6, wzgorza: 11, kwiaty: 14, gory: 17, zamek: 20 };
