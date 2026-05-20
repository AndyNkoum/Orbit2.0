import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Orbit, Target, Info, Play, Pause, Trash2, Navigation2, Network, Eraser, Settings2, Settings, Zap, Sun } from 'lucide-react';

const ASTRO_TYPES = {
    SUN: { mass: 150, color: '#ffaa00', glow: 'rgba(255, 170, 0, 0.15)', radius: 8, name: 'Yellow Dwarf' },
    RED_GIANT: { mass: 300, color: '#ff3300', glow: 'rgba(255, 50, 0, 0.15)', radius: 24, name: 'Red Supergiant' },
    BLUE_GIANT: { mass: 450, color: '#0088ff', glow: 'rgba(0, 136, 255, 0.2)', radius: 14, name: 'Blue Giant' },
    WHITE_DWARF: { mass: 120, color: '#e8f0ff', glow: 'rgba(200, 220, 255, 0.2)', radius: 4, name: 'White Dwarf' },
    NEUTRON_STAR: { mass: 900, color: '#aaff88', glow: 'rgba(100, 255, 80, 0.25)', radius: 3, name: 'Neutron Star' },
    PULSAR: { mass: 700, color: '#00ffff', glow: 'rgba(0, 255, 255, 0.3)', radius: 4, name: 'Pulsar (Gamma)' },
    BLACK_HOLE: { mass: 1800, color: '#000000', glow: 'rgba(168, 85, 247, 0.4)', radius: 6, type: 'BLACK_HOLE', horizon: 25, name: 'Black Hole' },
    WORMHOLE: { mass: 250, color: '#00ffcc', glow: 'rgba(0, 255, 204, 0.2)', radius: 10, type: 'WORMHOLE', horizon: 15, name: 'Wormhole' },
    DARK_MATTER: { mass: 600, color: 'transparent', glow: 'rgba(80, 0, 200, 0.12)', radius: 2, type: 'DARK_MATTER', name: 'Dark Matter Halo' },
    ANTIMATTER: { mass: -400, color: '#ff00ff', glow: 'rgba(255, 0, 255, 0.25)', radius: 7, type: 'ANTIMATTER', name: 'Antimatter (Repulsive)' },
};

export default function App() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [mode, setMode] = useState('STAR');
    const [starType, setStarType] = useState('SUN');
    const [gravityG, setGravityG] = useState(5.0);
    const [cameraZoom, setCameraZoom] = useState(1.0);
    const [trailLength, setTrailLength] = useState(200);
    const [simSpeed, setSimSpeed] = useState(1.0);
    const [planetMass, setPlanetMass] = useState(1.0);
    const [paused, setPaused] = useState(false);
    const [planetCount, setPlanetCount] = useState(0);
    const [starCount, setStarCount] = useState(0);
    const [showDocs, setShowDocs] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [planetGravity, setPlanetGravity] = useState(false);

    const sRef = useRef({ gravityG, cameraZoom, trailLength, simSpeed, planetMass, paused, mode, planetGravity });
    useEffect(() => { sRef.current = { gravityG, cameraZoom, trailLength, simSpeed, planetMass, paused, mode, planetGravity }; }, [gravityG, cameraZoom, trailLength, simSpeed, planetMass, paused, mode, planetGravity]);

    const memRef = useRef({
        stars: [] as any[], planets: [] as any[], shockwaves: [] as any[], explosions: [] as any[],
        camera: { x: window.innerWidth / 2, y: window.innerHeight / 2 }, dragStart: null as any, dragCurrent: null as any,
    });

    const getNeonHue = () => [0, 30, 60, 120, 180, 240, 280, 320][Math.floor(Math.random() * 8)];

    const project3D = (wx: number, wy: number, wz: number, camX: number, camY: number, zoom: number, cx: number, cy: number) => {
        const focalLength = 600;
        const relX = (wx - camX) * zoom; const relY = (wy - camY) * zoom; const relZ = wz * zoom;
        const safeZ = Math.min(relZ, focalLength - 10);
        const scale = focalLength / (focalLength - safeZ);
        return { x: cx + relX * scale, y: cy + relY * scale, scale };
    };

    const unproject3D = (cssX: number, cssY: number, camX: number, camY: number, zoom: number, cx: number, cy: number) => {
        return { x: (cssX - cx) / zoom + camX, y: (cssY - cy) / zoom + camY };
    };

    useEffect(() => {
        const canvas = canvasRef.current; if (!canvas) return;
        const ctx = canvas.getContext('2d', { alpha: false })!;
        let frameId: number;

        const resize = () => {
            const dpr = window.devicePixelRatio || 1;
            canvas.width = window.innerWidth * dpr; canvas.height = window.innerHeight * dpr;
            ctx.scale(dpr, dpr);
        };
        window.addEventListener('resize', resize); resize();

        const render = () => {
            frameId = requestAnimationFrame(render);
            const { stars, planets, shockwaves, explosions, dragStart, dragCurrent, camera } = memRef.current;
            const { cameraZoom: zoom, gravityG: G, trailLength: maxH, simSpeed: speed, paused: isPaused, mode: currentMode, planetGravity: nBody } = sRef.current;
            const W = window.innerWidth, H = window.innerHeight, cx = W / 2, cy = H / 2;

            ctx.fillStyle = '#010103';
            ctx.fillRect(0, 0, W, H);

            if (!isPaused) {
                for (let i = shockwaves.length - 1; i >= 0; i--) {
                    const sw = shockwaves[i]; sw.prevRadius = sw.radius; sw.radius += 8 * speed;
                    for (let j = 0; j < planets.length; j++) {
                        const p = planets[j]; if (p.dead) continue;
                        const dx = p.x - sw.x, dy = p.y - sw.y, dist = Math.hypot(dx, dy);
                        if (dist <= sw.radius && dist >= sw.prevRadius && dist > 0.001) {
                            const force = 8.0 / p.mass; p.vx += (dx / dist) * force; p.vy += (dy / dist) * force; p.vz += (Math.random() - 0.5) * force;
                        }
                    }
                    if (sw.radius > sw.maxRadius) shockwaves.splice(i, 1);
                }

                const subSteps = Math.round(20 * speed); const dt = 0.025;
                for (let step = 0; step < subSteps; step++) {
                    for (let i = 0; i < planets.length; i++) {
                        const p = planets[i]; if (p.dead) continue;
                        let ax = 0, ay = 0, az = 0;

                        for (let k = i + 1; k < planets.length; k++) {
                            const p2 = planets[k]; if (p2.dead) continue;
                            const dx = p.x - p2.x, dy = p.y - p2.y, dz = p.z - p2.z;
                            const distSq = dx * dx + dy * dy + dz * dz;
                            const r = Math.max(1.5, (p.mass + p2.mass) * 0.8);
                            if (distSq < r * r) { p.dead = true; p2.dead = true; explosions.push({ x: (p.x + p2.x) / 2, y: (p.y + p2.y) / 2, z: (p.z + p2.z) / 2, radius: 0, maxRadius: 35, color: '#ffcc00' }); }
                        }
                        if (p.dead) continue;

                        for (let j = 0; j < stars.length; j++) {
                            const s = stars[j], astro = (ASTRO_TYPES as any)[s.type];
                            const dx = s.x - p.x, dy = s.y - p.y, dz = s.z - p.z;
                            const distSq = dx * dx + dy * dy + dz * dz + 10, dist = Math.sqrt(distSq);

                            if (dist < astro.radius * 0.5) { p.dead = true; explosions.push({ x: p.x, y: p.y, z: p.z, radius: 0, maxRadius: 40, color: '#ff3300' }); break; }
                            if (astro.type === 'BLACK_HOLE') {
                                if (dist < astro.horizon) { p.dead = true; break; }
                                if (dist < 200) { const drag = 1 - (0.005 * (1 - dist / 200)); p.vx *= drag; p.vy *= drag; p.vz *= drag; }
                            }
                            if (astro.type === 'WORMHOLE' && dist < astro.horizon) {
                                explosions.push({ x: p.x, y: p.y, z: p.z, radius: 0, maxRadius: 50, color: '#00ffcc' });
                                p.x = camera.x + (Math.random() - 0.5) * W * 0.8; p.y = camera.y + (Math.random() - 0.5) * H * 0.8; p.z = (Math.random() - 0.5) * 400; p.history = [];
                                explosions.push({ x: p.x, y: p.y, z: p.z, radius: 0, maxRadius: 50, color: '#00ffcc' }); break;
                            }
                            if (astro.type === 'PULSAR' && dist < 80 && Math.random() < 0.002) {
                                const kick = 0.5 / p.mass; p.vx += (-(dx / dist)) * kick; p.vy += (-(dy / dist)) * kick;
                            }
                            const force = (G * astro.mass) / distSq;
                            ax += (dx / dist) * force; ay += (dy / dist) * force; az += (dz / dist) * force;
                        }
                        
                        if (nBody) {
                             for (let k = 0; k < planets.length; k++) {
                                if(i === k) continue;
                                const p2 = planets[k]; if (p2.dead) continue;
                                const dx = p2.x - p.x, dy = p2.y - p.y, dz = p2.z - p.z;
                                const distSq = dx*dx + dy*dy + dz*dz + 5, dist = Math.sqrt(distSq);
                                const force = (G * p2.mass) / distSq;
                                ax += (dx/dist) * force; ay += (dy/dist) * force; az += (dz/dist) * force;
                            }
                        }

                        if (p.dead) continue;
                        p.vx += ax * dt; p.vy += ay * dt; p.vz += az * dt;
                        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
                        p.z = Math.max(-600, Math.min(600, p.z));
                        if (!isFinite(p.x) || !isFinite(p.y)) { p.dead = true; continue; }
                    }
                }

                for (let i = 0; i < planets.length; i++) {
                    const p = planets[i];
                    if (!p.dead) { p.history.push({ x: p.x, y: p.y, z: p.z }); if (p.history.length > maxH) p.history.shift(); }
                }
                memRef.current.planets = planets.filter(p => !p.dead);
            }

            for (let i = 0; i < memRef.current.planets.length; i++) {
                const p = memRef.current.planets[i]; if (p.history.length < 2) continue;
                ctx.beginPath();
                const curr = project3D(p.x, p.y, p.z, camera.x, camera.y, zoom, cx, cy);
                ctx.lineWidth = Math.max(0.5, curr.scale * 1.2);
                for (let h = 0; h < p.history.length; h++) {
                    const pt = project3D(p.history[h].x, p.history[h].y, p.history[h].z, camera.x, camera.y, zoom, cx, cy);
                    if (h === 0) { ctx.strokeStyle = `hsla(${p.hue}, 100%, 70%, 0)`; ctx.moveTo(pt.x, pt.y); }
                    else { ctx.strokeStyle = `hsla(${p.hue}, 100%, 70%, ${(h / p.history.length) * 0.7})`; ctx.lineTo(pt.x, pt.y); }
                }
                ctx.stroke();
            }

            for (let i = explosions.length - 1; i >= 0; i--) {
                const exp = explosions[i]; exp.radius += 2.5 * speed;
                const proj = project3D(exp.x, exp.y, exp.z, camera.x, camera.y, zoom, cx, cy);
                ctx.beginPath(); ctx.arc(proj.x, proj.y, exp.radius * zoom * proj.scale, 0, Math.PI * 2);
                ctx.fillStyle = exp.color; ctx.globalAlpha = Math.max(0, 1 - exp.radius / exp.maxRadius); ctx.fill(); ctx.globalAlpha = 1;
                if (exp.radius > exp.maxRadius) explosions.splice(i, 1);
            }

            for (let i = 0; i < shockwaves.length; i++) {
                const sw = shockwaves[i], proj = project3D(sw.x, sw.y, 0, camera.x, camera.y, zoom, cx, cy), alpha = Math.max(0, 1 - sw.radius / sw.maxRadius);
                ctx.beginPath(); ctx.arc(proj.x, proj.y, sw.radius * zoom * proj.scale, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(255, 0, 60, ${alpha})`; ctx.lineWidth = 4 * zoom; ctx.stroke();
                ctx.beginPath(); ctx.arc(proj.x, proj.y, Math.max(0.1, sw.radius - 12) * zoom * proj.scale, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(255, 120, 0, ${alpha * 0.4})`; ctx.lineWidth = 2 * zoom; ctx.stroke();
            }

            for (let i = 0; i < stars.length; i++) {
                const s = stars[i], astro = (ASTRO_TYPES as any)[s.type], proj = project3D(s.x, s.y, s.z, camera.x, camera.y, zoom, cx, cy), r = astro.radius * zoom * proj.scale;
                if (s.type === 'DARK_MATTER') {
                    const grad = ctx.createRadialGradient(proj.x, proj.y, 0, proj.x, proj.y, r * 10);
                    grad.addColorStop(0, 'rgba(80, 0, 200, 0.18)'); grad.addColorStop(0.5, 'rgba(40, 0, 120, 0.08)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
                    ctx.fillStyle = grad; ctx.fillRect(proj.x - r * 10, proj.y - r * 10, r * 20, r * 20);
                    ctx.beginPath(); ctx.arc(proj.x, proj.y, r * 2, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(130, 50, 255, 0.5)'; ctx.lineWidth = 1 * zoom; ctx.setLineDash([4, 6]); ctx.stroke(); ctx.setLineDash([]);
                } else if (s.type === 'BLACK_HOLE' || s.type === 'WORMHOLE' || s.type === 'ANTIMATTER') {
                    ctx.beginPath(); ctx.arc(proj.x, proj.y, r + (12 * zoom), 0, Math.PI * 2); ctx.strokeStyle = astro.glow; ctx.lineWidth = 5 * zoom; ctx.stroke();
                    ctx.beginPath(); ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2); ctx.fillStyle = astro.color === 'transparent' ? 'rgba(0,0,0,0)' : astro.color; ctx.fill();
                } else if (s.type === 'PULSAR' || s.type === 'NEUTRON_STAR') {
                    const t = Date.now() * 0.003; ctx.save(); ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.moveTo(proj.x, proj.y);
                    const bx = Math.cos(t) * 80 * zoom, by = Math.sin(t) * 80 * zoom; ctx.lineTo(proj.x + bx, proj.y + by); ctx.strokeStyle = astro.color; ctx.lineWidth = 6 * zoom; ctx.stroke();
                    ctx.beginPath(); ctx.moveTo(proj.x, proj.y); ctx.lineTo(proj.x - bx, proj.y - by); ctx.stroke(); ctx.restore();
                    ctx.beginPath(); ctx.arc(proj.x, proj.y, r * 3, 0, Math.PI * 2); ctx.fillStyle = astro.glow; ctx.fill();
                    ctx.beginPath(); ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2); ctx.fillStyle = astro.color; ctx.fill();
                } else {
                    ctx.beginPath(); ctx.arc(proj.x, proj.y, r * 3.5, 0, Math.PI * 2); ctx.fillStyle = astro.glow; ctx.fill();
                    ctx.beginPath(); ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2); ctx.fillStyle = astro.color; ctx.fill();
                    ctx.beginPath(); ctx.arc(proj.x, proj.y, r * 1.5 + Math.sin(Date.now() * 0.005 + i) * r * 0.3, 0, Math.PI * 2); ctx.strokeStyle = astro.glow.replace('0.15', '0.08'); ctx.lineWidth = 1 * zoom; ctx.stroke();
                }
            }

            for (let i = 0; i < memRef.current.planets.length; i++) {
                const p = memRef.current.planets[i], proj = project3D(p.x, p.y, p.z, camera.x, camera.y, zoom, cx, cy), r = Math.max(1, (1 + (p.mass - 1) * 0.4) * proj.scale * zoom);
                ctx.beginPath(); ctx.arc(proj.x, proj.y, r + 1, 0, Math.PI * 2); ctx.fillStyle = `hsla(${p.hue}, 100%, 80%, 0.2)`; ctx.fill();
                ctx.beginPath(); ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2); ctx.fillStyle = `hsl(${p.hue}, 100%, 75%)`; ctx.fill();
            }

            if (currentMode === 'PLANET' && dragStart && dragCurrent) {
                const pStart = project3D(dragStart.x, dragStart.y, 0, camera.x, camera.y, zoom, cx, cy);
                const pCurr = project3D(dragCurrent.x, dragCurrent.y, 0, camera.x, camera.y, zoom, cx, cy);
                ctx.beginPath(); ctx.moveTo(pStart.x, pStart.y); ctx.lineTo(pCurr.x, pCurr.y); ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
                ctx.beginPath(); ctx.moveTo(pStart.x, pStart.y); ctx.lineTo(pStart.x + (pStart.x - pCurr.x), pStart.y + (pStart.y - pCurr.y)); ctx.strokeStyle = 'rgba(0, 240, 255, 0.9)'; ctx.lineWidth = 2; ctx.stroke();
                ctx.beginPath(); ctx.arc(pStart.x, pStart.y, 5 * zoom, 0, Math.PI * 2); ctx.fillStyle = '#00f0ff'; ctx.fill();

                // Predictive Trajectory
                let lvx = 0, lvy = 0;
                const dist = Math.hypot(dragStart.x - dragCurrent.x, dragStart.y - dragCurrent.y);
                if (dist < 5) {
                    let bStar = null, maxF = 0;
                    stars.forEach(s => {
                        const dSq = Math.pow(dragStart.x - s.x, 2) + Math.pow(dragStart.y - s.y, 2) + Math.pow(0 - (s.z || 0), 2) + 10;
                        const f = Math.abs((ASTRO_TYPES as any)[s.type].mass) / dSq; if (f > maxF) { maxF = f; bStar = s; }
                    });
                    if (bStar) {
                        const rr = Math.hypot(dragStart.x - bStar.x, dragStart.y - bStar.y);
                        const vv = Math.sqrt((G * Math.abs((ASTRO_TYPES as any)[bStar.type].mass) * rr) / (rr * rr + 10));
                        const ang = Math.atan2(dragStart.y - bStar.y, dragStart.x - bStar.x);
                        lvx = Math.cos(ang + Math.PI / 2) * vv; lvy = Math.sin(ang + Math.PI / 2) * vv;
                    }
                } else { lvx = (dragStart.x - dragCurrent.x) * 0.12; lvy = (dragStart.y - dragCurrent.y) * 0.12; }

                let px = dragStart.x, py = dragStart.y, pz = 0, pvx = lvx, pvy = lvy, pvz = 0;
                const path = []; let d = false;
                for (let k = 0; k < 600; k++) {
                    let ax = 0, ay = 0, az = 0;
                    for (let s of stars) {
                        const dSq = Math.pow(s.x - px, 2) + Math.pow(s.y - py, 2) + Math.pow(s.z - pz, 2) + 10, dr = Math.sqrt(dSq);
                        const ast = (ASTRO_TYPES as any)[s.type];
                        if (dr < ast.radius * 0.5 || (ast.type === 'BLACK_HOLE' && dr < ast.horizon)) { d = true; break; }
                        if (ast.type !== 'DARK_MATTER' && ast.type !== 'ANTIMATTER') {
                            const ff = (G * ast.mass) / dSq; ax += ((s.x - px) / dr) * ff; ay += ((s.y - py) / dr) * ff; az += ((s.z - pz) / dr) * ff;
                        }
                    }
                    if (d) break;
                    pvx += ax * 0.025; pvy += ay * 0.025; pvz += az * 0.025; px += pvx * 0.025; py += pvy * 0.025; pz += pvz * 0.025;
                    if (k % 5 === 0) path.push({ x: px, y: py, z: pz });
                }
                ctx.beginPath();
                path.forEach((pt, idx) => {
                    const pr = project3D(pt.x, pt.y, pt.z, camera.x, camera.y, zoom, cx, cy);
                    if (idx === 0) ctx.moveTo(pr.x, pr.y); else ctx.lineTo(pr.x, pr.y);
                });
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
            }

            if (Math.random() < 0.05) { setPlanetCount(memRef.current.planets.length); setStarCount(memRef.current.stars.length); }
        };

        frameId = requestAnimationFrame(render);
        return () => { window.removeEventListener('resize', resize); cancelAnimationFrame(frameId); };
    }, []);

    const evPos = (e: any) => { const r = canvasRef.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

    const onPtrDown = (e: React.PointerEvent) => {
        if ((e.target as HTMLElement).closest('.ui-layer')) return;
        canvasRef.current?.setPointerCapture(e.pointerId);
        const { camera } = memRef.current, { cameraZoom: zoom, mode: currentMode, gravityG: G, planetMass: mass } = sRef.current;
        const scr = evPos(e), wld = unproject3D(scr.x, scr.y, camera.x, camera.y, zoom, window.innerWidth / 2, window.innerHeight / 2);

        if (currentMode === 'STAR') memRef.current.stars.push({ x: wld.x, y: wld.y, z: 0, type: starType });
        else if (currentMode === 'SUPERNOVA') memRef.current.shockwaves.push({ x: wld.x, y: wld.y, radius: 0, prevRadius: 0, maxRadius: 4000 });
        else if (currentMode === 'ASTEROID') {
            for (let i = 0; i < 12; i++) {
                const ang = (i / 12) * Math.PI * 2, sp = 40 + Math.random() * 20, v = 1.5 + Math.random();
                memRef.current.planets.push({ x: wld.x + Math.cos(ang) * sp, y: wld.y + Math.sin(ang) * sp, z: (Math.random() - 0.5) * 20, vx: Math.cos(ang + Math.PI / 2) * v, vy: Math.sin(ang + Math.PI / 2) * v, vz: (Math.random() - 0.5) * 0.2, history: [], hue: 30 + Math.random() * 20, dead: false, mass: 0.5 });
            }
        } else if (currentMode === 'SOLAR_SYSTEM') {
            memRef.current.stars.push({ x: wld.x, y: wld.y, z: 0, type: 'SUN' });
            for (let i = 1; i <= 6; i++) {
                const r = 50 * i + Math.random() * 5, v = Math.sqrt((G * ASTRO_TYPES.SUN.mass * r) / (r * r + 10)), ang = Math.random() * Math.PI * 2;
                memRef.current.planets.push({ x: wld.x + Math.cos(ang) * r, y: wld.y + Math.sin(ang) * r, z: (Math.random() - 0.5) * 10, vx: Math.cos(ang + Math.PI / 2) * v, vy: Math.sin(ang + Math.PI / 2) * v, vz: (Math.random() - 0.5) * 0.1, history: [], hue: getNeonHue(), dead: false, mass: 1.0 });
            }
        } else if (currentMode === 'GALAXY') {
            memRef.current.stars.push({ x: wld.x, y: wld.y, z: 0, type: 'BLACK_HOLE' });
            for (let i = 0; i < 200; i++) {
                const r = 50 + Math.random() * 600, v = Math.sqrt((G * ASTRO_TYPES.BLACK_HOLE.mass * r) / (r * r + 10)), ang = Math.random() * Math.PI * 2;
                memRef.current.planets.push({ x: wld.x + Math.cos(ang) * r, y: wld.y + Math.sin(ang) * r, z: (Math.random() - 0.5) * 40, vx: Math.cos(ang + Math.PI / 2) * v, vy: Math.sin(ang + Math.PI / 2) * v, vz: (Math.random() - 0.5) * 0.1, history: [], hue: getNeonHue(), dead: false, mass: Math.random() * 2 + 0.1 });
            }
        } else if (currentMode === 'ERASER') {
            const thr = 40 / zoom;
            let rm = false;
            const sIdx = memRef.current.stars.findIndex(s => Math.hypot(s.x - wld.x, s.y - wld.y) < thr);
            if (sIdx !== -1) { memRef.current.stars.splice(sIdx, 1); rm = true; }
            if (!rm) {
                const pIdx = memRef.current.planets.findIndex(p => Math.hypot(p.x - wld.x, p.y - wld.y) < thr);
                if (pIdx !== -1) memRef.current.planets.splice(pIdx, 1);
            }
        } else if (currentMode === 'PLANET') { memRef.current.dragStart = wld; memRef.current.dragCurrent = wld; }
        else if (currentMode === 'CAMERA') { memRef.current.dragStart = scr; }
    };

    const onPtrMove = (e: React.PointerEvent) => {
        const { camera } = memRef.current, { cameraZoom: zoom, mode: currentMode } = sRef.current;
        const scr = evPos(e);
        if (currentMode === 'PLANET' && memRef.current.dragStart) memRef.current.dragCurrent = unproject3D(scr.x, scr.y, camera.x, camera.y, zoom, window.innerWidth / 2, window.innerHeight / 2);
        else if (currentMode === 'CAMERA' && memRef.current.dragStart) {
            memRef.current.camera.x -= (scr.x - memRef.current.dragStart.x) / zoom;
            memRef.current.camera.y -= (scr.y - memRef.current.dragStart.y) / zoom;
            memRef.current.dragStart = scr;
        }
    };

    const onPtrUp = (e: React.PointerEvent) => {
        canvasRef.current?.releasePointerCapture(e.pointerId);
        const { mode: currentMode, gravityG: G, planetMass: mass } = sRef.current;
        if (currentMode === 'PLANET' && memRef.current.dragStart && memRef.current.dragCurrent) {
            const st = memRef.current.dragStart, en = memRef.current.dragCurrent;
            let vx = 0, vy = 0;
            if (Math.hypot(st.x - en.x, st.y - en.y) < 5) {
                let bStar = null, maxF = 0;
                memRef.current.stars.forEach(s => { const dSq = Math.pow(st.x - s.x, 2) + Math.pow(st.y - s.y, 2) + Math.pow(0 - (s.z || 0), 2) + 10; const f = Math.abs((ASTRO_TYPES as any)[s.type].mass) / dSq; if (f > maxF) { maxF = f; bStar = s; } });
                if (bStar) {
                    const rr = Math.hypot(st.x - bStar.x, st.y - bStar.y), vv = Math.sqrt((G * Math.abs((ASTRO_TYPES as any)[bStar.type].mass) * rr) / (rr * rr + 10)), ang = Math.atan2(st.y - bStar.y, st.x - bStar.x);
                    vx = Math.cos(ang + Math.PI / 2) * vv; vy = Math.sin(ang + Math.PI / 2) * vv;
                }
            } else { vx = (st.x - en.x) * 0.12; vy = (st.y - en.y) * 0.12; }
            memRef.current.planets.push({ x: st.x, y: st.y, z: 0, vx, vy, vz: (Math.random() - 0.5) * 0.5, history: [], hue: getNeonHue(), dead: false, mass });
        }
        memRef.current.dragStart = null; memRef.current.dragCurrent = null;
    };

    return (
        <div className="w-full h-screen overflow-hidden bg-[#010103] selection:bg-orange-500/30">
            <canvas ref={canvasRef} onPointerDown={onPtrDown} onPointerMove={onPtrMove} onPointerUp={onPtrUp} onPointerCancel={onPtrUp} onWheel={e => setCameraZoom(p => Math.max(0.1, Math.min(5.0, p - e.deltaY * 0.001)))} className="absolute inset-0 w-full h-full cursor-crosshair touch-none" />

            <div className="ui-layer absolute top-4 left-4 z-10 flex gap-4">
                <div className="bg-black/80 backdrop-blur-md border border-orange-500/30 p-4 rounded-2xl shadow-[0_0_30px_rgba(255,170,0,0.1)] flex flex-col gap-1 items-start">
                    <h1 className="text-orange-500 uppercase tracking-widest font-bold text-sm flex items-center gap-2">
                        <Orbit className="w-4 h-4" /> Andy Space Lab
                    </h1>
                    <div className="flex gap-4 text-[10px] text-zinc-400 font-mono">
                        <span className="flex items-center gap-1"><Sun className="w-3 h-3 text-yellow-500" /> {starCount}</span>
                        <span className="flex items-center gap-1"><Target className="w-3 h-3 text-cyan-500" /> {planetCount}</span>
                        {paused && <span className="text-red-500 font-bold animate-pulse">PAUSED</span>}
                    </div>
                </div>
            </div>

            <div className="ui-layer absolute top-4 right-4 z-10 flex gap-2">
                <button onClick={() => setPaused(!paused)} className="p-3 bg-black/80 backdrop-blur-md border border-zinc-800 rounded-xl text-zinc-300 hover:text-white hover:border-zinc-600 transition-colors">
                    {paused ? <Play className="w-5 h-5 text-green-400" /> : <Pause className="w-5 h-5 text-orange-400" />}
                </button>
                <button onClick={() => { memRef.current = { stars: [], planets: [], shockwaves: [], explosions: [], camera: memRef.current.camera, dragStart: null, dragCurrent: null }; setPlanetCount(0); setStarCount(0); }} className="p-3 bg-black/80 backdrop-blur-md border border-zinc-800 rounded-xl text-zinc-300 hover:text-red-400 hover:border-red-900/50 transition-colors">
                    <Trash2 className="w-5 h-5" />
                </button>
                <button onClick={() => setShowSettings(!showSettings)} className={`p-3 backdrop-blur-md border rounded-xl transition-colors ${showSettings ? 'bg-orange-500/20 border-orange-500 text-orange-400' : 'bg-black/80 border-zinc-800 text-zinc-300 hover:border-zinc-600 hover:text-white'}`}>
                    <Settings className="w-5 h-5" />
                </button>
                <button onClick={() => setShowDocs(true)} className="p-3 bg-black/80 backdrop-blur-md border border-zinc-800 rounded-xl text-zinc-300 hover:border-cyan-500/50 hover:text-cyan-400 transition-colors">
                    <Info className="w-5 h-5" />
                </button>
            </div>

            {showSettings && (
                <div className="ui-layer absolute top-20 right-4 z-10 w-72 bg-black/90 backdrop-blur-xl border border-zinc-800 rounded-2xl p-5 flex flex-col gap-4 shadow-2xl">
                    <h3 className="text-zinc-400 text-xs font-bold uppercase tracking-wider border-b border-zinc-800 pb-2 flex items-center gap-2"><Settings2 className="w-4 h-4" /> Parameters</h3>
                    
                    <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-[10px] text-zinc-400"><span>Gravity (G)</span><span>{gravityG.toFixed(1)}</span></div>
                        <input type="range" min="0.5" max="20" step="0.5" value={gravityG} onChange={e => setGravityG(parseFloat(e.target.value))} className="accent-orange-500" />
                    </div>
                    <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-[10px] text-zinc-400"><span>Time Dilation</span><span>{simSpeed.toFixed(1)}x</span></div>
                        <input type="range" min="0.1" max="4" step="0.1" value={simSpeed} onChange={e => setSimSpeed(parseFloat(e.target.value))} className="accent-orange-500" />
                    </div>
                    <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-[10px] text-zinc-400"><span>Planet Mass</span><span>{planetMass.toFixed(1)}</span></div>
                        <input type="range" min="0.5" max="5" step="0.5" value={planetMass} onChange={e => setPlanetMass(parseFloat(e.target.value))} className="accent-orange-500" />
                    </div>
                    <div className="flex flex-col gap-1">
                        <div className="flex justify-between text-[10px] text-zinc-400"><span>Trail Length</span><span>{trailLength}</span></div>
                        <input type="range" min="10" max="800" step="10" value={trailLength} onChange={e => setTrailLength(parseInt(e.target.value))} className="accent-orange-500" />
                    </div>
                    <label className="flex items-center gap-3 text-xs text-zinc-300 cursor-pointer pt-2 border-t border-zinc-800/50 mt-2">
                        <input type="checkbox" checked={planetGravity} onChange={e => setPlanetGravity(e.target.checked)} className="accent-orange-500 w-4 h-4 cursor-pointer rounded bg-zinc-900 border-zinc-700" />
                        Planet-Planet Gravity (N-Body)
                    </label>
                </div>
            )}

            <div className="ui-layer absolute bottom-6 left-1/2 -translate-x-1/2 w-[96vw] max-w-4xl bg-black/80 backdrop-blur-xl border border-zinc-800 rounded-2xl p-2 flex flex-col sm:flex-row gap-2 shadow-[0_0_50px_rgba(0,0,0,0.8)]">
                <div className="flex flex-1 gap-2 overflow-x-auto pb-1 sm:pb-0 hide-scrollbar">
                    {[
                        { id: 'STAR', icon: <Sun className="w-5 h-5"/>, label: 'Star', color: 'hover:border-orange-500/50 hover:bg-orange-500/10 hover:text-orange-400', active: 'border-orange-500 bg-orange-500/20 text-orange-400' },
                        { id: 'PLANET', icon: <Target className="w-5 h-5"/>, label: 'Launch', color: 'hover:border-cyan-500/50 hover:bg-cyan-500/10 hover:text-cyan-400', active: 'border-cyan-500 bg-cyan-500/20 text-cyan-400' },
                        { id: 'SOLAR_SYSTEM', icon: <Orbit className="w-5 h-5"/>, label: 'System', color: 'hover:border-emerald-500/50 hover:bg-emerald-500/10 hover:text-emerald-400', active: 'border-emerald-500 bg-emerald-500/20 text-emerald-400' },
                        { id: 'ASTEROID', icon: <Sparkles className="w-5 h-5"/>, label: 'Belt', color: 'hover:border-purple-500/50 hover:bg-purple-500/10 hover:text-purple-400', active: 'border-purple-500 bg-purple-500/20 text-purple-400' },
                        { id: 'GALAXY', icon: <Network className="w-5 h-5"/>, label: 'Galaxy', color: 'hover:border-indigo-500/50 hover:bg-indigo-500/10 hover:text-indigo-400', active: 'border-indigo-500 bg-indigo-500/20 text-indigo-400' }
                    ].map(btn => (
                        <button key={btn.id} onClick={() => setMode(btn.id)} className={`flex-1 min-w-[70px] flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl border border-transparent text-zinc-500 transition-all ${mode === btn.id ? btn.active : btn.color}`}>
                            {btn.icon}
                            <span className="text-[9px] font-bold uppercase tracking-wider">{btn.label}</span>
                        </button>
                    ))}
                    <div className="w-[1px] bg-zinc-800 my-1 mx-1 shrink-0 px-2"/>
                    {[
                        { id: 'SUPERNOVA', icon: <Zap className="w-5 h-5"/>, label: 'Nova', color: 'hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-400', active: 'border-red-500 bg-red-500/20 text-red-500' },
                        { id: 'CAMERA', icon: <Navigation2 className="w-5 h-5"/>, label: 'Pan', color: 'hover:border-zinc-400/50 hover:bg-zinc-400/10 hover:text-zinc-300', active: 'border-zinc-400 bg-zinc-400/20 text-zinc-200' },
                        { id: 'ERASER', icon: <Eraser className="w-5 h-5"/>, label: 'Erase', color: 'hover:border-pink-500/50 hover:bg-pink-500/10 hover:text-pink-400', active: 'border-pink-500 bg-pink-500/20 text-pink-400' }
                    ].map(btn => (
                        <button key={btn.id} onClick={() => setMode(btn.id)} className={`flex-1 min-w-[60px] flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl border border-transparent text-zinc-500 transition-all ${mode === btn.id ? btn.active : btn.color}`}>
                            {btn.icon}
                            <span className="text-[9px] font-bold uppercase tracking-wider">{btn.label}</span>
                        </button>
                    ))}
                </div>
                {mode === 'STAR' && (
                    <div className="border-t sm:border-t-0 sm:border-l border-zinc-800 pt-2 sm:pt-0 sm:pl-4 flex items-center min-w-[200px]">
                        <select className="w-full bg-zinc-900 border border-orange-500/30 text-orange-200 p-2.5 rounded-xl text-xs font-bold uppercase tracking-wider outline-none cursor-pointer hover:border-orange-500/80 transition-colors" value={starType} onChange={e => setStarType(e.target.value)}>
                            {Object.entries(ASTRO_TYPES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
                        </select>
                    </div>
                )}
            </div>

            {showDocs && (
                <div className="ui-layer fixed inset-0 z-50 bg-black/90 backdrop-blur-lg flex items-center justify-center p-4 overflow-y-auto" onClick={() => setShowDocs(false)}>
                    <div className="bg-[#050508] border border-orange-500/30 p-8 rounded-3xl max-w-2xl w-full text-zinc-300 shadow-2xl relative" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setShowDocs(false)} className="absolute top-6 right-6 text-zinc-500 hover:text-white"><Trash2 className="w-6 h-6 rotate-45"/></button>
                        <h2 className="text-orange-500 uppercase tracking-widest text-xl font-bold border-b border-zinc-800 pb-4 mb-6">Andy's Space Lab V2</h2>
                        <div className="bg-orange-500/10 border-l-4 border-orange-500 p-4 rounded-r-xl mb-8">
                            <p className="italic text-orange-200">I always liked planets. I actually would've worked for NASA, but my wife and kids said no. So I turned them down innit.<br/><span className="text-[10px] opacity-60">Now I'm unemployed</span></p>
                        </div>
                        <div className="space-y-6 text-sm leading-relaxed">
                            <section>
                                <h3 className="text-cyan-400 font-bold mb-2 flex items-center gap-2"><Sparkles className="w-4 h-4"/> New: Orbit Prediction Engine</h3>
                                <p>Instead of guessing if your planet will survive, the engine now runs a high-speed 600-step predictive simulation forward in time while you drag to slingshot. It draws the exact orbital path your planet will take before you even launch it. Tap without dragging, and it computes a perfect stable Kepler orbit for you instantly.</p>
                            </section>
                            <section>
                                <h3 className="text-indigo-400 font-bold mb-2 flex items-center gap-2"><Network className="w-4 h-4"/> New: Galaxy Spawner</h3>
                                <p>Instantly spawn a central Supermassive Black Hole surrounded by 200 orbiting bodies with perfect tangential velocities, simulating a stable, swirling galaxy formation.</p>
                            </section>
                            <section>
                                <h3 className="text-emerald-400 font-bold mb-2 flex items-center gap-2"><Settings2 className="w-4 h-4"/> New: N-Body Planet Gravity Toggle</h3>
                                <p>By default, planets only feel gravity from Stars (Newtonian Central Body). Want true chaos? Enable <span className="text-orange-300 font-mono">Planet-Planet Gravity</span> in Settings. Every planet will pull on every other planet, causing unstable multi-body ejections and chaotic system collapses.</p>
                            </section>
                        </div>
                        <button onClick={() => setShowDocs(false)} className="mt-8 w-full py-4 bg-orange-500/20 text-orange-400 font-bold uppercase tracking-widest rounded-xl hover:bg-orange-500/40 transition-colors">Resume Simulation</button>
                    </div>
                </div>
            )}
            
            {/* Adding global css fixes inline to prevent scrollbars or bounces within the layout */}
            <style>{`
                .hide-scrollbar::-webkit-scrollbar { display: none; }
                .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
            `}</style>
        </div>
    );
}
