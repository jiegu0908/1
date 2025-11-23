'use client';

import { useEffect, useRef, useState } from 'react';

interface Bullet {
  x: number;
  y: number;
  speed: number;
}

interface Enemy {
  x: number;
  y: number;
  width: number;
  height: number;
  alive: boolean;
  points: number;
}

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const PLAYER_SPEED = 5;
const BULLET_SPEED = 8;
const ENEMY_BULLET_SPEED = 3;
const ENEMY_SPEED = 0.5;
const ENEMY_ROWS = 5;
const ENEMIES_PER_ROW = 11;
const ENEMY_WIDTH = 40;
const ENEMY_HEIGHT = 30;
const ENEMY_SPACING = 50;
const PLAYER_WIDTH = 50;
const PLAYER_HEIGHT = 30;
const BULLET_WIDTH = 4;
const BULLET_HEIGHT = 10;
const INITIAL_LIVES = 3;

export default function SpaceInvaders() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(INITIAL_LIVES);
  const [level, setLevel] = useState(1);
  const [gameWon, setGameWon] = useState(false);
  
  // Sync lives ref with state
  useEffect(() => {
    livesRef.current = lives;
  }, [lives]);
  
  const playerXRef = useRef(CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2);
  const playerYRef = useRef(CANVAS_HEIGHT - 50);
  const playerBulletsRef = useRef<Bullet[]>([]);
  const enemyBulletsRef = useRef<Bullet[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const keysRef = useRef<{ [key: string]: boolean }>({});
  const enemyDirectionRef = useRef(1);
  const lastEnemyShotRef = useRef(0);
  const lastPlayerShotRef = useRef(0);
  const animationFrameRef = useRef<number>();
  const canShootRef = useRef(true);
  const livesRef = useRef(INITIAL_LIVES);

  // Initialize enemies
  useEffect(() => {
    if (gameStarted && !gameOver && !gameWon) {
      const enemies: Enemy[] = [];
      const startY = 50;
      const startX = (CANVAS_WIDTH - (ENEMIES_PER_ROW * ENEMY_SPACING)) / 2;
      
      for (let row = 0; row < ENEMY_ROWS; row++) {
        for (let col = 0; col < ENEMIES_PER_ROW; col++) {
          // Different points based on row (top rows worth more)
          const points = row === 0 ? 30 : row === 1 ? 20 : row === 2 ? 20 : row === 3 ? 10 : 10;
          enemies.push({
            x: startX + col * ENEMY_SPACING,
            y: startY + row * (ENEMY_HEIGHT + 10),
            width: ENEMY_WIDTH,
            height: ENEMY_HEIGHT,
            alive: true,
            points: points,
          });
        }
      }
      enemiesRef.current = enemies;
    }
  }, [gameStarted, gameOver, gameWon, level]);

  // Keyboard event handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key] = true;
      if (e.key === ' ') {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Game loop
  useEffect(() => {
    if (!gameStarted || gameOver || gameWon) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gameLoop = () => {
      // Clear canvas
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      
      // Draw stars background (animated)
      ctx.fillStyle = '#fff';
      const time = Date.now() * 0.0001;
      for (let i = 0; i < 50; i++) {
        const x = (i * 37) % CANVAS_WIDTH;
        const y = (i * 53 + time * 50) % CANVAS_HEIGHT;
        ctx.fillRect(x, y, 2, 2);
      }

      // Update player position
      if (keysRef.current['ArrowLeft'] && playerXRef.current > 0) {
        playerXRef.current -= PLAYER_SPEED;
      }
      if (keysRef.current['ArrowRight'] && playerXRef.current < CANVAS_WIDTH - PLAYER_WIDTH) {
        playerXRef.current += PLAYER_SPEED;
      }

      // Shoot player bullet (with cooldown)
      const now = Date.now();
      if (keysRef.current[' '] && canShootRef.current && now - lastPlayerShotRef.current > 200) {
        playerBulletsRef.current.push({
          x: playerXRef.current + PLAYER_WIDTH / 2 - BULLET_WIDTH / 2,
          y: playerYRef.current,
          speed: BULLET_SPEED,
        });
        lastPlayerShotRef.current = now;
        canShootRef.current = false;
      }
      if (!keysRef.current[' ']) {
        canShootRef.current = true;
      }

      // Update player bullets
      playerBulletsRef.current = playerBulletsRef.current
        .map((bullet) => ({
          ...bullet,
          y: bullet.y - bullet.speed,
        }))
        .filter((bullet) => bullet.y > -BULLET_HEIGHT);

      // Update enemy bullets
      enemyBulletsRef.current = enemyBulletsRef.current
        .map((bullet) => ({
          ...bullet,
          y: bullet.y + ENEMY_BULLET_SPEED,
        }))
        .filter((bullet) => bullet.y < CANVAS_HEIGHT);

      // Move enemies
      const aliveEnemies = enemiesRef.current.filter((e) => e.alive);
      if (aliveEnemies.length === 0) {
        setGameWon(true);
        setLevel(prev => prev + 1);
        return;
      }

      let shouldMoveDown = false;
      const leftmostEnemy = aliveEnemies.reduce((min, e) => (e.x < min.x ? e : min), aliveEnemies[0]);
      const rightmostEnemy = aliveEnemies.reduce((max, e) => (e.x > max.x ? e : max), aliveEnemies[0]);

      if (leftmostEnemy.x <= 0 || rightmostEnemy.x + ENEMY_WIDTH >= CANVAS_WIDTH) {
        enemyDirectionRef.current *= -1;
        shouldMoveDown = true;
      }

      // Increase speed based on level
      const currentEnemySpeed = ENEMY_SPEED + (level - 1) * 0.2;
      
      enemiesRef.current.forEach((enemy) => {
        if (enemy.alive) {
          enemy.x += currentEnemySpeed * enemyDirectionRef.current;
          if (shouldMoveDown) {
            enemy.y += 20;
          }
          // Check if enemies reached bottom
          if (enemy.y + ENEMY_HEIGHT >= playerYRef.current) {
            setGameOver(true);
          }
        }
      });

      // Enemy shooting (more frequent as enemies decrease)
      const now = Date.now();
      const shotInterval = Math.max(500, 2000 - (ENEMY_ROWS * ENEMIES_PER_ROW - aliveEnemies.length) * 10);
      if (now - lastEnemyShotRef.current > shotInterval && aliveEnemies.length > 0) {
        // Pick bottom-most enemy in a random column for more realistic shooting
        const columns = new Map<number, Enemy[]>();
        aliveEnemies.forEach(enemy => {
          const col = Math.floor((enemy.x - ((CANVAS_WIDTH - (ENEMIES_PER_ROW * ENEMY_SPACING)) / 2)) / ENEMY_SPACING);
          if (!columns.has(col)) columns.set(col, []);
          columns.get(col)!.push(enemy);
        });
        
        const colKeys = Array.from(columns.keys());
        if (colKeys.length > 0) {
          const randomCol = colKeys[Math.floor(Math.random() * colKeys.length)];
          const enemiesInCol = columns.get(randomCol)!;
          const bottomEnemy = enemiesInCol.reduce((bottom, e) => e.y > bottom.y ? e : bottom, enemiesInCol[0]);
          
          enemyBulletsRef.current.push({
            x: bottomEnemy.x + ENEMY_WIDTH / 2 - BULLET_WIDTH / 2,
            y: bottomEnemy.y + ENEMY_HEIGHT,
            speed: ENEMY_BULLET_SPEED,
          });
          lastEnemyShotRef.current = now;
        }
      }

      // Collision detection: player bullets vs enemies
      playerBulletsRef.current = playerBulletsRef.current.filter((bullet) => {
        let hit = false;
        enemiesRef.current.forEach((enemy) => {
          if (
            enemy.alive &&
            bullet.x < enemy.x + enemy.width &&
            bullet.x + BULLET_WIDTH > enemy.x &&
            bullet.y < enemy.y + enemy.height &&
            bullet.y + BULLET_HEIGHT > enemy.y
          ) {
            enemy.alive = false;
            setScore(prev => prev + enemy.points);
            hit = true;
          }
        });
        return !hit;
      });

      // Collision detection: enemy bullets vs player
      const hitBulletIndex = enemyBulletsRef.current.findIndex((bullet) => {
        return (
          bullet.x < playerXRef.current + PLAYER_WIDTH &&
          bullet.x + BULLET_WIDTH > playerXRef.current &&
          bullet.y < playerYRef.current + PLAYER_HEIGHT &&
          bullet.y + BULLET_HEIGHT > playerYRef.current
        );
      });

      if (hitBulletIndex !== -1) {
        enemyBulletsRef.current.splice(hitBulletIndex, 1);
        const newLives = livesRef.current - 1;
        livesRef.current = newLives;
        setLives(newLives);
        if (newLives <= 0) {
          setGameOver(true);
          return;
        }
        // Reset player position after hit
        playerXRef.current = CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2;
        playerBulletsRef.current = [];
        enemyBulletsRef.current = [];
      }

      // Draw player (spaceship shape)
      ctx.fillStyle = '#0f0';
      ctx.beginPath();
      ctx.moveTo(playerXRef.current + PLAYER_WIDTH / 2, playerYRef.current);
      ctx.lineTo(playerXRef.current, playerYRef.current + PLAYER_HEIGHT);
      ctx.lineTo(playerXRef.current + PLAYER_WIDTH / 4, playerYRef.current + PLAYER_HEIGHT - 5);
      ctx.lineTo(playerXRef.current + PLAYER_WIDTH * 3 / 4, playerYRef.current + PLAYER_HEIGHT - 5);
      ctx.lineTo(playerXRef.current + PLAYER_WIDTH, playerYRef.current + PLAYER_HEIGHT);
      ctx.closePath();
      ctx.fill();
      
      // Draw player base
      ctx.fillRect(playerXRef.current + PLAYER_WIDTH / 4, playerYRef.current + PLAYER_HEIGHT - 5, PLAYER_WIDTH / 2, 5);

      // Draw player bullets (laser effect)
      playerBulletsRef.current.forEach((bullet) => {
        const gradient = ctx.createLinearGradient(bullet.x, bullet.y, bullet.x, bullet.y + BULLET_HEIGHT);
        gradient.addColorStop(0, '#00ffff');
        gradient.addColorStop(0.5, '#00aaff');
        gradient.addColorStop(1, '#0088ff');
        ctx.fillStyle = gradient;
        ctx.fillRect(bullet.x, bullet.y, BULLET_WIDTH, BULLET_HEIGHT);
        // Glow effect
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00ffff';
        ctx.fillRect(bullet.x, bullet.y, BULLET_WIDTH, BULLET_HEIGHT);
        ctx.shadowBlur = 0;
      });

      // Draw enemies (alien shape)
      enemiesRef.current.forEach((enemy) => {
        if (enemy.alive) {
          // Different colors based on row
          const row = Math.floor((enemy.y - 50) / (ENEMY_HEIGHT + 10));
          if (row === 0 || row === 1) {
            ctx.fillStyle = '#ff00ff'; // Top rows - magenta
          } else if (row === 2) {
            ctx.fillStyle = '#00ffff'; // Middle row - cyan
          } else {
            ctx.fillStyle = '#ffff00'; // Bottom rows - yellow
          }
          
          // Draw alien shape
          ctx.beginPath();
          ctx.moveTo(enemy.x + enemy.width / 2, enemy.y);
          ctx.lineTo(enemy.x + enemy.width * 0.2, enemy.y + enemy.height * 0.3);
          ctx.lineTo(enemy.x, enemy.y + enemy.height * 0.5);
          ctx.lineTo(enemy.x + enemy.width * 0.3, enemy.y + enemy.height * 0.7);
          ctx.lineTo(enemy.x + enemy.width * 0.2, enemy.y + enemy.height);
          ctx.lineTo(enemy.x + enemy.width * 0.5, enemy.y + enemy.height * 0.8);
          ctx.lineTo(enemy.x + enemy.width * 0.8, enemy.y + enemy.height);
          ctx.lineTo(enemy.x + enemy.width * 0.7, enemy.y + enemy.height * 0.7);
          ctx.lineTo(enemy.x + enemy.width, enemy.y + enemy.height * 0.5);
          ctx.lineTo(enemy.x + enemy.width * 0.8, enemy.y + enemy.height * 0.3);
          ctx.closePath();
          ctx.fill();
        }
      });

      // Draw enemy bullets (energy effect)
      enemyBulletsRef.current.forEach((bullet) => {
        const gradient = ctx.createLinearGradient(bullet.x, bullet.y, bullet.x, bullet.y + BULLET_HEIGHT);
        gradient.addColorStop(0, '#ffaa00');
        gradient.addColorStop(0.5, '#ff6600');
        gradient.addColorStop(1, '#ff0000');
        ctx.fillStyle = gradient;
        ctx.fillRect(bullet.x, bullet.y, BULLET_WIDTH, BULLET_HEIGHT);
        // Glow effect
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#ff6600';
        ctx.fillRect(bullet.x, bullet.y, BULLET_WIDTH, BULLET_HEIGHT);
        ctx.shadowBlur = 0;
      });

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [gameStarted, gameOver, gameWon, level]);

  const handleStartGame = () => {
    setGameStarted(true);
    setGameOver(false);
    setGameWon(false);
    setScore(0);
    setLives(INITIAL_LIVES);
    livesRef.current = INITIAL_LIVES;
    setLevel(1);
    playerXRef.current = CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2;
    playerYRef.current = CANVAS_HEIGHT - 50;
    playerBulletsRef.current = [];
    enemyBulletsRef.current = [];
    enemyDirectionRef.current = 1;
    lastEnemyShotRef.current = 0;
    lastPlayerShotRef.current = 0;
    canShootRef.current = true;
  };

  const handleRestart = () => {
    setGameOver(false);
    setGameWon(false);
    setGameStarted(false);
    setScore(0);
    setLives(INITIAL_LIVES);
    livesRef.current = INITIAL_LIVES;
    setLevel(1);
    playerXRef.current = CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2;
    playerYRef.current = CANVAS_HEIGHT - 50;
    playerBulletsRef.current = [];
    enemyBulletsRef.current = [];
    enemyDirectionRef.current = 1;
    lastEnemyShotRef.current = 0;
    lastPlayerShotRef.current = 0;
    canShootRef.current = true;
  };

  const handleNextLevel = () => {
    setGameWon(false);
    setGameStarted(true);
    playerXRef.current = CANVAS_WIDTH / 2 - PLAYER_WIDTH / 2;
    playerYRef.current = CANVAS_HEIGHT - 50;
    playerBulletsRef.current = [];
    enemyBulletsRef.current = [];
    enemyDirectionRef.current = 1;
    lastEnemyShotRef.current = 0;
    lastPlayerShotRef.current = 0;
    canShootRef.current = true;
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 bg-black">
      {/* Game Stats */}
      {gameStarted && !gameOver && !gameWon && (
        <div className="flex justify-between w-full max-w-[800px] mb-4 text-white">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-yellow-400 font-bold">Score: </span>
              <span className="text-xl">{score}</span>
            </div>
            <div>
              <span className="text-red-400 font-bold">Lives: </span>
              <span className="text-xl">{'❤️'.repeat(lives)}</span>
            </div>
            <div>
              <span className="text-blue-400 font-bold">Level: </span>
              <span className="text-xl">{level}</span>
            </div>
          </div>
        </div>
      )}

      {!gameStarted && !gameOver && !gameWon && (
        <div className="text-center mb-4">
          <h1 className="text-5xl font-bold mb-4 text-green-400 drop-shadow-[0_0_10px_rgba(0,255,0,0.5)]">
            SPACE INVADERS
          </h1>
          <p className="text-white mb-2 text-lg">Use ← → arrow keys to move</p>
          <p className="text-white mb-2 text-lg">Press SPACEBAR to shoot</p>
          <p className="text-yellow-400 mb-6 text-sm">Destroy all aliens to advance!</p>
          <button
            onClick={handleStartGame}
            className="px-8 py-4 bg-green-500 text-white font-bold rounded-lg hover:bg-green-600 transition text-xl shadow-lg hover:shadow-green-500/50"
          >
            START GAME
          </button>
        </div>
      )}

      {gameOver && (
        <div className="text-center mb-4">
          <h2 className="text-4xl font-bold mb-2 text-red-500 drop-shadow-[0_0_10px_rgba(255,0,0,0.5)]">
            GAME OVER
          </h2>
          <p className="text-white mb-2 text-xl">Final Score: <span className="text-yellow-400 font-bold">{score}</span></p>
          <p className="text-white mb-2 text-xl">Level Reached: <span className="text-blue-400 font-bold">{level}</span></p>
          <button
            onClick={handleRestart}
            className="px-8 py-4 bg-blue-500 text-white font-bold rounded-lg hover:bg-blue-600 transition text-xl shadow-lg hover:shadow-blue-500/50 mt-4"
          >
            PLAY AGAIN
          </button>
        </div>
      )}

      {gameWon && (
        <div className="text-center mb-4">
          <h2 className="text-4xl font-bold mb-2 text-green-400 drop-shadow-[0_0_10px_rgba(0,255,0,0.5)]">
            LEVEL COMPLETE!
          </h2>
          <p className="text-white mb-2 text-xl">Score: <span className="text-yellow-400 font-bold">{score}</span></p>
          <p className="text-white mb-2 text-xl">Next Level: <span className="text-blue-400 font-bold">{level + 1}</span></p>
          <button
            onClick={handleNextLevel}
            className="px-8 py-4 bg-green-500 text-white font-bold rounded-lg hover:bg-green-600 transition text-xl shadow-lg hover:shadow-green-500/50 mt-4"
          >
            CONTINUE
          </button>
        </div>
      )}

      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="border-2 border-green-400 bg-black shadow-[0_0_20px_rgba(0,255,0,0.3)]"
      />
    </div>
  );
}


