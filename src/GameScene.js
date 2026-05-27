class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene' });
        this.score = 0;
        this.timeLeft = 30;
        this.targetExpression = 'smile';
        this.bodies = [];
        this.correctStreak = 0;
        this.difficulty = 1;
        this.gameActive = true;
        this.comboTimer = null;
        this.particles = [];
        this.powerUp = null;
        this.powerUpActive = false;
        this.scoreMultiplier = 1;
        this.currentTarget = null;
        this.level = 1;
        this.perfectRound = false;
    }

    preload() {
        // Load all body assets
        const colors = ['purple', 'blue', 'green', 'pink', 'red', 'yellow'];
        const shapes = ['circle', 'square', 'rhombus'];
        
        colors.forEach(color => {
            shapes.forEach(shape => {
                this.load.image(`${color}_body_${shape}`, `assets/${color}_body_${shape}.png`);
            });
        });

        // Load face assets
        this.load.image('face_smile_open', 'assets/face_smile_open_eye.png');
        this.load.image('face_smile_closed', 'assets/face_smile_closed_eye.png');
        this.load.image('face_frown_open', 'assets/face_frown_open_eye.png');
        this.load.image('face_frown_closed', 'assets/face_frown_closed_eye.png');
        this.load.image('face_grimace_open', 'assets/face_grimace_open_eye.png');
    }

    create() {
        // Create background
        this.add.rectangle(400, 300, 800, 600, 0xf0f8ff);
        
        // Create UI
        this.createUI();
        
        // Start game
        this.startNewRound();
        
        // Set up timer
        this.timeEvent = this.time.addEvent({
            delay: 1000,
            callback: () => this.updateTimer(),
            loop: true
        });

        // Add particle system
        this.particles = this.add.group();
        
        // Set up combo timer
        this.comboTimer = this.time.addEvent({
            delay: 3000,
            callback: () => this.resetCombo(),
            loop: true
        });
        this.comboTimer.paused = true;
    }

    createUI() {
        // Level indicator
        this.levelText = this.add.text(10, 10, `Level: ${this.level}`, { 
            fontSize: '20px', 
            fill: '#4169e1',
            fontWeight: 'bold'
        });

        // Score text with multiplier
        this.scoreText = this.add.text(10, 35, `Score: ${this.score}`, { 
            fontSize: '24px', 
            fill: '#000' 
        });

        // Timer text
        this.timerText = this.add.text(10, 65, `Time: ${this.timeLeft}`, { 
            fontSize: '24px', 
            fill: '#000' 
        });

        // Combo indicator
        this.comboText = this.add.text(10, 95, '', { 
            fontSize: '18px', 
            fill: '#ff6600',
            fontWeight: 'bold'
        });

        // Target expression with visual indicator
        this.targetContainer = this.add.container(400, 80);
        
        // Target background
        this.targetBg = this.add.rectangle(0, 0, 200, 80, 0xffffff, 0.2);
        this.targetContainer.add(this.targetBg);
        
        // Target expression text
        this.targetText = this.add.text(0, 0, `TARGET: ${this.targetExpression.toUpperCase()}`, { 
            fontSize: '28px', 
            fill: '#ff0000',
            align: 'center',
            fontWeight: 'bold'
        }).setOrigin(0.5);
        this.targetContainer.add(this.targetText);

        // Power-up indicator
        this.powerUpText = this.add.text(700, 10, '', { 
            fontSize: '20px', 
            fill: '#9932cc',
            fontWeight: 'bold'
        });

        // Instructions
        this.add.text(400, 550, 'Click faces matching the target! Get combos for bonus points!', { 
            fontSize: '16px', 
            fill: '#666',
            align: 'center'
        }).setOrigin(0.5);
    }

    startNewRound() {
        // Clear existing bodies with cleanup
        this.bodies.forEach(body => {
            if (body && body.active) {
                body.destroy();
                const face = body.getData('face');
                if (face && face.active) {
                    face.destroy();
                }
            }
        });
        this.bodies = [];

        // Set new target expression
        const expressions = ['smile', 'frown', 'grimace'];
        this.targetExpression = expressions[Math.floor(Math.random() * expressions.length)];
        this.targetText.setText(`Target: ${this.targetExpression.toUpperCase()}`);

        // Create animated target indicator
        this.animateTargetIndicator();

        // Spawn bodies based on difficulty
        const bodyCount = Math.min(3 + this.difficulty, 6 + Math.floor(this.level / 3));
        const colors = ['purple', 'blue', 'green', 'pink', 'red', 'yellow'];
        const shapes = ['circle', 'square', 'rhombus'];

        for (let i = 0; i < bodyCount; i++) {
            this.spawnBody(colors, shapes);
        }

        // Chance to spawn power-up
        if (Math.random() < 0.1 && !this.powerUpActive) {
            this.spawnPowerUp();
        }

        // Check for level completion
        if (this.perfectRound) {
            this.levelUp();
        }
    }

    spawnBody(colors, shapes) {
        const color = colors[Math.floor(Math.random() * colors.length)];
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        const expression = ['smile', 'frown', 'grimace'][Math.floor(Math.random() * 3)];
        const eyeState = expression === 'grimace' ? 'open' : (Math.random() > 0.5 ? 'open' : 'closed');

        // Create body
        const body = this.add.image(
            Phaser.Math.Between(100, 700),
            Phaser.Math.Between(150, 450),
            `${color}_body_${shape}`
        ).setInteractive();

        // Create face
        const face = this.add.image(body.x, body.y, `face_${expression}_${eyeState}`)
            .setInteractive();

        // Store data
        body.setData('face', face);
        body.setData('expression', expression);
        body.setData('color', color);
        body.setData('shape', shape);

        // Set up click handler
        body.on('pointerdown', () => this.onBodyClick(body));
        face.on('pointerdown', () => this.onFaceClick(body));

        this.bodies.push(body);
    }

    onBodyClick(body) {
        this.checkFaceMatch(body);
    }

    onFaceClick(body) {
        this.checkFaceMatch(body);
    }

    checkFaceMatch(body) {
        if (!this.gameActive) return;

        const faceExpression = body.getData('expression');
        let points = 10 * this.scoreMultiplier;
        
        if (faceExpression === this.targetExpression) {
            // Correct match
            this.score += points;
            this.correctStreak++;
            
            // Start combo timer
            if (this.correctStreak >= 2) {
                this.comboTimer.paused = false;
                this.updateComboDisplay();
            }
            
            // Perfect round bonus
            if (this.correctStreak >= 5) {
                this.perfectRound = true;
                this.score += 20;
                this.showPerfectBonus(body);
            }
            
            // Streak bonuses
            if (this.correctStreak === 3) this.score += 5;
            if (this.correctStreak === 5) this.score += 10;
            if (this.correctStreak === 10) this.score += 25;
            
            // Visual feedback with particles
            this.createSuccessParticles(body.x, body.y);
            body.getData('face').setTint(0x00ff00);
            this.time.delayedCall(200, () => {
                if (body.getData('face')) body.getData('face').clearTint();
            });
            
        } else {
            // Wrong match
            this.score = Math.max(0, this.score - 5);
            this.correctStreak = 0;
            this.comboTimer.paused = true;
            this.updateComboDisplay();
            
            // Visual feedback with shake effect
            this.createWrongFeedback(body);
            body.getData('face').setTint(0xff0000);
            this.time.delayedCall(200, () => {
                if (body.getData('face')) body.getData('face').clearTint();
            });
        }

        // Check power-up collision
        if (this.powerUp && this.powerUp.active) {
            this.checkPowerUpCollision(body);
        }

        this.updateScore();
        
        // Remove clicked body and spawn new one
        this.time.delayedCall(300, () => {
            if (body && body.active) {
                const idx = this.bodies.indexOf(body);
                if (idx !== -1) this.bodies.splice(idx, 1);
                body.destroy();
                const face = body.getData('face');
                if (face && face.active) {
                    face.destroy();
                }
                
                // Check if all matching faces are gone → start new round
                const remaining = this.bodies.filter(b => b.active && b.getData('expression') === this.targetExpression);
                if (remaining.length === 0) {
                    this.startNewRound();
                } else if (this.bodies.length < 4) {
                    const colors = ['purple', 'blue', 'green', 'pink', 'red', 'yellow'];
                    const shapes = ['circle', 'square', 'rhombus'];
                    this.spawnBody(colors, shapes);
                }
            }
        });
    }

    showStreakBonus(body) {
        const bonusText = this.add.text(body.x, body.y - 50, '+5 BONUS!', {
            fontSize: '20px',
            fill: '#ffff00'
        });
        
        // Limit active tweens to prevent performance issues
        this.tweens.add({
            targets: bonusText,
            y: body.y - 100,
            alpha: 0,
            duration: 1000,
            onComplete: () => {
                if (bonusText && bonusText.active) {
                    bonusText.destroy();
                }
            }
        });
    }

    updateTimer() {
        if (!this.gameActive) return;
        
        this.timeLeft--;
        this.timerText.setText(`Time: ${this.timeLeft}`);
        
        // Add urgency effects
        if (this.timeLeft <= 10) {
            this.timerText.setFill('#ff0000');
            this.timerText.setStyle({ fontSize: '28px' });
        } else {
            this.timerText.setFill('#000');
            this.timerText.setStyle({ fontSize: '24px' });
        }
        
        if (this.timeLeft <= 0) {
            this.endGame();
        }
    }

    updateScore() {
        this.scoreText.setText(`Score: ${this.score}`);
    }

    updateComboDisplay() {
        if (this.correctStreak >= 2) {
            this.comboText.setText(`COMBO x${this.correctStreak}!`);
            this.comboText.setFill(this.correctStreak >= 5 ? '#ff1493' : '#ff6600');
        } else {
            this.comboText.setText('');
        }
    }

    animateTargetIndicator() {
        this.tweens.add({
            targets: this.targetContainer,
            scale: 1.2,
            duration: 200,
            yoyo: true,
            repeat: 1
        });
    }

    createSuccessParticles(x, y) {
        for (let i = 0; i < 8; i++) {
            const particle = this.add.circle(x, y, 4, 0x00ff00);
            this.particles.add(particle);
            
            const angle = (Math.PI * 2 * i) / 8;
            const velocity = 100 + Math.random() * 50;
            
            this.tweens.add({
                targets: particle,
                x: x + Math.cos(angle) * velocity,
                y: y + Math.sin(angle) * velocity,
                alpha: 0,
                duration: 600,
                onComplete: () => particle.destroy()
            });
        }
    }

    createWrongFeedback(body) {
        this.tweens.add({
            targets: body,
            x: body.x + (Math.random() - 0.5) * 40,
            duration: 100,
            yoyo: true,
            repeat: 1
        });
    }

    spawnPowerUp() {
        this.powerUp = this.add.circle(
            Phaser.Math.Between(100, 700),
            Phaser.Math.Between(150, 450),
            20,
            0x9932cc
        ).setInteractive();
        
        this.powerUp.setData('type', 'multiplier');
        
        this.powerUp.on('pointerdown', () => {
            this.activatePowerUp();
        });
        
        // Auto-remove after 5 seconds
        this.time.delayedCall(5000, () => {
            if (this.powerUp && this.powerUp.active) {
                this.powerUp.destroy();
                this.powerUp = null;
            }
        });
    }

    activatePowerUp() {
        this.powerUpActive = true;
        this.scoreMultiplier = 2;
        this.powerUpText.setText('2X SCORE ACTIVE!');
        this.powerUp.destroy();
        this.powerUp = null;
        
        // Duration: 10 seconds
        this.time.delayedCall(10000, () => {
            this.powerUpActive = false;
            this.scoreMultiplier = 1;
            this.powerUpText.setText('');
        });
    }

    checkPowerUpCollision(body) {
        const distance = Phaser.Math.Distance.Between(
            body.x, body.y, this.powerUp.x, this.powerUp.y
        );
        
        if (distance < 50) {
            this.activatePowerUp();
        }
    }

    showPerfectBonus(body) {
        const perfectText = this.add.text(body.x, body.y - 60, 'PERFECT!', {
            fontSize: '24px',
            fill: '#ffd700',
            fontWeight: 'bold'
        });
        
        this.tweens.add({
            targets: perfectText,
            y: body.y - 120,
            alpha: 0,
            scale: 1.5,
            duration: 1500,
            onComplete: () => perfectText.destroy()
        });
    }

    resetCombo() {
        this.correctStreak = 0;
        this.comboTimer.paused = true;
        this.updateComboDisplay();
    }

    levelUp() {
        this.level++;
        this.levelText.setText(`Level: ${this.level}`);
        this.difficulty = Math.min(this.difficulty + 1, 5);
        this.timeLeft += 5;
        
        // Level up celebration
        const levelUpText = this.add.text(400, 200, `LEVEL ${this.level}!`, {
            fontSize: '48px',
            fill: '#4169e1',
            fontWeight: 'bold'
        }).setOrigin(0.5);
        
        this.tweens.add({
            targets: levelUpText,
            y: 150,
            alpha: 0,
            duration: 2000,
            onComplete: () => levelUpText.destroy()
        });
        
        this.perfectRound = false;
    }

    endGame() {
        this.gameActive = false;
        this.timeEvent.remove();
        this.comboTimer.remove();
        
        // Clear all existing input handlers
        this.input.off('pointerdown');
        
        // Create a restart button instead of using the whole screen
        const gameOverBg = this.add.rectangle(400, 300, 600, 400, 0xffffff, 0.9);
        
        const gameOverText = this.add.text(400, 200, 'GAME OVER!', {
            fontSize: '48px',
            fill: '#ff0000'
        }).setOrigin(0.5);
        
        const finalScoreText = this.add.text(400, 280, `Final Score: ${this.score}`, {
            fontSize: '32px',
            fill: '#000'
        }).setOrigin(0.5);
        
        const restartButton = this.add.rectangle(400, 350, 150, 50, 0x4169e1);
        const restartText = this.add.text(400, 350, 'RESTART', {
            fontSize: '24px',
            fill: '#ffffff'
        }).setOrigin(0.5);
        
        // Make restart button interactive
        restartButton.setInteractive();
        restartButton.on('pointerdown', () => {
            this.scene.restart();
        });
        
        // Add hover effect
        restartButton.on('pointerover', () => {
            restartButton.setFill(0x1e90ff);
        });
        
        restartButton.on('pointerout', () => {
            restartButton.setFill(0x4169e1);
        });
    }
}