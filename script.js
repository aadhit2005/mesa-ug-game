// Color Rush Game - Main JavaScript File
class ColorRushGame {
	constructor() {
		this.currentUser = null;
		this.gameState = 'auth'; // auth, playing, paused, gameOver
		this.score = 0;
		this.level = 1;
		this.timeLeft = 30;
		this.gameTimer = null;
		this.currentRound = null;
		this.leaderboardData = { global: [], daily: [], weekly: [] };
		
		// Airtable Configuration
		this.airtable = null;
		this.base = null;
		this.usersTableName = (CONFIG && CONFIG.AIRTABLE && CONFIG.AIRTABLE.TABLES && CONFIG.AIRTABLE.TABLES.USERS) || 'Users';
		this.sessionsTableName = (CONFIG && CONFIG.AIRTABLE && CONFIG.AIRTABLE.TABLES && CONFIG.AIRTABLE.TABLES.SESSIONS) || 'Sessions';
		this.scoresTableName = (CONFIG && CONFIG.AIRTABLE && CONFIG.AIRTABLE.TABLES && CONFIG.AIRTABLE.TABLES.SCORES) || 'Scores';
		
		// Game Colors
		this.colors = {
			'Red': '#FF0000',
			'Blue': '#0000FF',
			'Green': '#00FF00',
			'Yellow': '#FFFF00',
			'Purple': '#800080',
			'Orange': '#FFA500',
			'Pink': '#FFC0CB',
			'Cyan': '#00FFFF',
			'Brown': '#A52A2A',
			'Black': '#000000',
			'White': '#FFFFFF',
			'Gray': '#808080'
		};
		
		this.init();
	}

	async init() {
		try {
			// Initialize Airtable
			await this.initAirtable();
			
			// Check for existing session
			await this.checkExistingSession();
			
			// Setup event listeners
			this.setupEventListeners();
			
			// Show appropriate screen
			this.showScreen();
			
			// Load leaderboards
			await this.loadLeaderboards();
			
		} catch (error) {
			console.error('Initialization error:', error);
			this.showNotification('Failed to initialize game', 'error');
		}
	}

	async initAirtable() {
		if (!window.Airtable) throw new Error('Airtable SDK not loaded');
		if (!window.CONFIG || !CONFIG.AIRTABLE || !CONFIG.AIRTABLE.API_KEY || !CONFIG.AIRTABLE.BASE_ID) {
			console.warn('Airtable credentials missing in config.js');
			return;
		}
		this.airtable = new Airtable({ apiKey: CONFIG.AIRTABLE.API_KEY });
		this.base = this.airtable.base(CONFIG.AIRTABLE.BASE_ID);
	}

	getMockData(tableName) { return []; }

	async checkExistingSession() {
		const sessionData = localStorage.getItem('colorRushSession');
		if (sessionData) {
			try {
				const session = JSON.parse(sessionData);
				if (session.expiresAt > Date.now()) {
					this.currentUser = session.user;
					this.gameState = 'game';
					return;
				}
			} catch (error) {
				localStorage.removeItem('colorRushSession');
			}
		}
		this.gameState = 'auth';
	}

	setupEventListeners() {
		// Auth form events
		document.getElementById('showSignup').addEventListener('click', (e) => {
			e.preventDefault();
			this.toggleAuthForms();
		});

		document.getElementById('showLogin').addEventListener('click', (e) => {
			e.preventDefault();
			this.toggleAuthForms();
		});

		document.getElementById('loginForm').addEventListener('submit', (e) => {
			e.preventDefault();
			this.handleLogin();
		});

		document.getElementById('signupForm').addEventListener('submit', (e) => {
			e.preventDefault();
			this.handleSignup();
		});

		// Game events
		document.getElementById('startGameBtn').addEventListener('click', () => {
			this.startGame();
		});

		document.getElementById('pauseGameBtn').addEventListener('click', () => {
			this.pauseGame();
		});

		document.getElementById('logoutBtn').addEventListener('click', () => {
			this.logout();
		});

		document.getElementById('playAgainBtn').addEventListener('click', () => {
			this.playAgain();
		});

		document.getElementById('shareScoreBtn').addEventListener('click', () => {
			this.shareScore();
		});

		// Leaderboard tabs
		document.querySelectorAll('.tab-btn').forEach(btn => {
			btn.addEventListener('click', () => {
				this.switchLeaderboardTab(btn.dataset.tab);
			});
		});
	}

	toggleAuthForms() {
		const loginForm = document.getElementById('loginForm');
		const signupForm = document.getElementById('signupForm');
		
		if (loginForm.style.display === 'none') {
			loginForm.style.display = 'block';
			signupForm.style.display = 'none';
		} else {
			loginForm.style.display = 'none';
			signupForm.style.display = 'block';
		}
	}

	async handleLogin() {
		const email = document.getElementById('loginEmail').value.trim();
		const password = document.getElementById('loginPassword').value;

		try {
			const user = await this.validateUser(email, password);
			if (user) {
				this.currentUser = user;
				await this.createSession(user);
				this.gameState = 'game';
				this.showScreen();
				this.showNotification('Welcome back, ' + user.username + '!', 'success');
			} else {
				this.showNotification('Invalid credentials', 'error');
			}
		} catch (error) {
			console.error(error);
			this.showNotification('Login failed', 'error');
		}
	}

	async handleSignup() {
		const username = document.getElementById('signupUsername').value.trim();
		const email = document.getElementById('signupEmail').value.trim();
		const password = document.getElementById('signupPassword').value;

		try {
			const user = await this.createUser(username, email, password);
			if (user) {
				this.currentUser = user;
				await this.createSession(user);
				this.gameState = 'game';
				this.showScreen();
				this.showNotification('Account created successfully!', 'success');
			}
		} catch (error) {
			console.error(error);
			this.showNotification('Signup failed', 'error');
		}
	}

	// Simple client-side password hashing (avoid storing plain text). Note: For production use a server.
	async hashPassword(plain) {
		if (window.crypto && crypto.subtle && TextEncoder) {
			const enc = new TextEncoder();
			const buf = await crypto.subtle.digest('SHA-256', enc.encode(plain));
			return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
		}
		// Fallback (weak):
		let hash = 0; for (let i = 0; i < plain.length; i++) { hash = ((hash << 5) - hash) + plain.charCodeAt(i); hash |= 0; }
		return String(hash);
	}

	escapeFormulaValue(value) {
		// Escape single quotes for Airtable formula strings
		return String(value).replace(/'/g, "\\'");
	}

	async validateUser(email, password) {
		if (!this.base) return null;
		const hashed = await this.hashPassword(password);
		const filter = `AND({Email}='${this.escapeFormulaValue(email)}',{Password}='${this.escapeFormulaValue(hashed)}')`;
		return new Promise((resolve, reject) => {
			this.base(this.usersTableName)
				.select({
					maxRecords: 1,
					filterByFormula: filter
				})
				.firstPage((err, records) => {
					if (err) return reject(err);
					if (records && records.length > 0) {
						const r = records[0];
						resolve({ id: r.id, username: r.get('Username') || '', email: r.get('Email') || '' });
					} else {
						resolve(null);
					}
				});
		});
	}

	async createUser(username, email, password) {
		if (!this.base) return null;
		const hashed = await this.hashPassword(password);
		return new Promise((resolve, reject) => {
			this.base(this.usersTableName).create([
				{
					fields: {
						Username: username,
						Email: email,
						Password: hashed,
						CreatedAt: new Date().toISOString()
					}
				}
			], (err, records) => {
				if (err) return reject(err);
				const r = records[0];
				resolve({ id: r.id, username, email });
			});
		});
	}

	async createSession(user) {
		const session = {
			userId: user.id,
			loginTime: new Date().toISOString(),
			expiresAt: Date.now() + (24 * 60 * 60 * 1000) // 24 hours
		};

		// Save to localStorage for quick client session
		localStorage.setItem('colorRushSession', JSON.stringify({ user, expiresAt: session.expiresAt }));

		if (!this.base) return;
		try {
			await new Promise((resolve, reject) => {
				this.base(this.sessionsTableName).create([
					{ fields: { UserID: [user.id], LoginTime: session.loginTime, IsActive: true, ExpiresAt: new Date(session.expiresAt).toISOString() } }
				], (err) => {
					if (err) return reject(err);
					resolve();
				});
			});
		} catch (error) {
			console.error('Failed to save session to Airtable:', error);
		}
	}

	async logout() {
		this.currentUser = null;
		this.gameState = 'auth';
		this.resetGame();
		localStorage.removeItem('colorRushSession');
		this.showScreen();
		this.showNotification('Logged out successfully', 'success');
	}

	showScreen() {
		const loadingScreen = document.getElementById('loadingScreen');
		const authContainer = document.getElementById('authContainer');
		const gameContainer = document.getElementById('gameContainer');

		loadingScreen.style.display = 'none';

		if (this.gameState === 'auth') {
			authContainer.style.display = 'flex';
			gameContainer.style.display = 'none';
		} else {
			authContainer.style.display = 'none';
			gameContainer.style.display = 'block';
			this.updateGameDisplay();
		}
	}

	updateGameDisplay() {
		if (this.currentUser) {
			document.getElementById('usernameDisplay').textContent = this.currentUser.username;
		}
		
		document.getElementById('currentScore').textContent = this.score;
		document.getElementById('currentLevel').textContent = this.level;
		document.getElementById('timeLeft').textContent = this.timeLeft;
	}

	startGame() {
		this.gameState = 'playing';
		this.score = 0;
		this.level = 1;
		this.timeLeft = 30;
		
		document.getElementById('startGameBtn').style.display = 'none';
		document.getElementById('pauseGameBtn').style.display = 'inline-flex';
		
		this.updateGameDisplay();
		this.startGameTimer();
		this.generateNewRound();
	}

	pauseGame() {
		this.gameState = 'paused';
		clearInterval(this.gameTimer);
		
		document.getElementById('startGameBtn').style.display = 'inline-flex';
		document.getElementById('pauseGameBtn').style.display = 'none';
		
		this.showNotification('Game paused', 'success');
	}

	startGameTimer() {
		this.gameTimer = setInterval(() => {
			this.timeLeft--;
			this.updateGameDisplay();
			
			if (this.timeLeft <= 0) {
				this.endGame();
			}
		}, 1000);
	}

	generateNewRound() {
		const colorNames = Object.keys(this.colors);
		const correctColor = colorNames[Math.floor(Math.random() * colorNames.length)];
		const wrongColors = colorNames.filter(color => color !== correctColor);
		
		// Shuffle and pick 3 wrong colors
		const shuffledWrong = wrongColors.sort(() => Math.random() - 0.5).slice(0, 3);
		const allOptions = [correctColor, ...shuffledWrong].sort(() => Math.random() - 0.5);
		
		this.currentRound = {
			correctColor: correctColor,
			options: allOptions
		};
		
		this.displayRound();
	}

	displayRound() {
		document.getElementById('colorWord').textContent = this.currentRound.correctColor;
		document.getElementById('colorWord').style.color = this.getRandomColor(); // Trick: show different color
		
		const colorOptionsContainer = document.getElementById('colorOptions');
		colorOptionsContainer.innerHTML = '';
		
		this.currentRound.options.forEach(colorName => {
			const colorOption = document.createElement('div');
			colorOption.className = 'color-option';
			colorOption.style.backgroundColor = this.colors[colorName];
			colorOption.dataset.color = colorName;
			
			colorOption.addEventListener('click', () => {
				this.handleColorSelection(colorName);
			});
			
			colorOptionsContainer.appendChild(colorOption);
		});
	}

	getRandomColor() {
		const colors = Object.values(this.colors);
		return colors[Math.floor(Math.random() * colors.length)];
	}

	handleColorSelection(selectedColor) {
		if (this.gameState !== 'playing') return;
		
		const isCorrect = selectedColor === this.currentRound.correctColor;
		
		if (isCorrect) {
			this.handleCorrectAnswer();
		} else {
			this.handleIncorrectAnswer();
		}
		
		// Visual feedback
		const selectedElement = document.querySelector(`[data-color="${selectedColor}"]`);
		if (selectedElement) {
			selectedElement.classList.add(isCorrect ? 'correct' : 'incorrect');
			setTimeout(() => {
				selectedElement.classList.remove('correct', 'incorrect');
			}, 600);
		}
		
		// Generate next round after delay
		setTimeout(() => {
			if (this.gameState === 'playing') {
				this.generateNewRound();
			}
		}, 800);
	}

	handleCorrectAnswer() {
		const basePoints = 100;
		const timeBonus = Math.max(0, this.timeLeft * 2);
		const levelMultiplier = this.level;
		
		const points = (basePoints + timeBonus) * levelMultiplier;
		this.score += points;
		
		this.level++;
		this.timeLeft = Math.min(60, this.timeLeft + 5); // Bonus time
		
		this.updateGameDisplay();
		this.showNotification(`+${points} points!`, 'success');
		
		// Level up effect
		if (this.level % 5 === 0) {
			this.showNotification(`Level ${this.level}! Speed increasing!`, 'success');
		}
	}

	handleIncorrectAnswer() {
		this.timeLeft = Math.max(5, this.timeLeft - 3);
		this.updateGameDisplay();
		this.showNotification('Wrong color! -3 seconds', 'error');
	}

	endGame() {
		this.gameState = 'gameOver';
		clearInterval(this.gameTimer);
		
		document.getElementById('startGameBtn').style.display = 'inline-flex';
		document.getElementById('pauseGameBtn').style.display = 'none';
		
		// Save score to Airtable
		this.saveScore();
		
		// Show game over modal
		document.getElementById('finalScore').textContent = this.score;
		document.getElementById('finalLevel').textContent = this.level;
		document.getElementById('gameOverModal').style.display = 'flex';
		
		// Update leaderboards
		this.loadLeaderboards();
	}

	async saveScore() {
		if (!this.base || !this.currentUser) return;
		try {
			await new Promise((resolve, reject) => {
				this.base(this.scoresTableName).create([
					{ fields: { UserID: [this.currentUser.id], Username: this.currentUser.username, Score: this.score, Level: this.level, Date: new Date().toISOString() } }
				], (err) => {
					if (err) return reject(err);
					resolve();
				});
			});
		} catch (error) {
			console.error('Failed to save score:', error);
		}
	}

	playAgain() {
		document.getElementById('gameOverModal').style.display = 'none';
		this.resetGame();
		this.startGame();
	}

	shareScore() {
		const text = `I scored ${this.score} points and reached level ${this.level} in Color Rush! Can you beat my score?`;
		
		if (navigator.share) {
			navigator.share({
				title: 'Color Rush Score',
				text: text,
				url: window.location.href
			});
		} else {
			// Fallback: copy to clipboard
			navigator.clipboard.writeText(text).then(() => {
				this.showNotification('Score copied to clipboard!', 'success');
			});
		}
	}

	resetGame() {
		this.score = 0;
		this.level = 1;
		this.timeLeft = 30;
		this.currentRound = null;
		clearInterval(this.gameTimer);
		this.updateGameDisplay();
	}

	async loadLeaderboards() {
		try {
			const scores = await this.getScores();
			this.leaderboardData.global = scores.slice(0, 10);
			this.leaderboardData.daily = this.filterScoresByPeriod(scores, 1).slice(0, 10);
			this.leaderboardData.weekly = this.filterScoresByPeriod(scores, 7).slice(0, 10);
			this.displayLeaderboard('global');
		} catch (error) {
			console.error('Failed to load leaderboards:', error);
		}
	}

	async getScores() {
		if (!this.base) {
			// Fallback mock if Airtable not configured
			return [
				{ username: 'Player1', score: 1500, level: 5, date: new Date().toISOString() },
				{ username: 'Player2', score: 1200, level: 4, date: new Date().toISOString() }
			];
		}
		return new Promise((resolve, reject) => {
			const results = [];
			this.base(this.scoresTableName)
				.select({
					pageSize: 100,
					sort: [{ field: 'Score', direction: 'desc' }]
				})
				.eachPage((records, fetchNextPage) => {
					records.forEach(r => {
						results.push({
							username: r.get('Username') || 'Player',
							score: r.get('Score') || 0,
							level: r.get('Level') || 1,
							date: r.get('Date') || new Date().toISOString()
						});
					});
					fetchNextPage();
				}, (err) => {
					if (err) return reject(err);
					resolve(results.sort((a, b) => b.score - a.score));
				});
		});
	}

	filterScoresByPeriod(scores, days) {
		const cutoffDate = new Date();
		cutoffDate.setDate(cutoffDate.getDate() - days);
		
		return scores
			.filter(score => new Date(score.date) > cutoffDate)
			.sort((a, b) => b.score - a.score);
	}

	switchLeaderboardTab(tab) {
		// Update active tab
		document.querySelectorAll('.tab-btn').forEach(btn => {
			btn.classList.remove('active');
		});
		document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
		
		// Display leaderboard
		this.displayLeaderboard(tab);
	}

	displayLeaderboard(tab) {
		const leaderboardList = document.getElementById('leaderboardList');
		const data = this.leaderboardData[tab] || [];
		
		leaderboardList.innerHTML = '';
		
		if (data.length === 0) {
			leaderboardList.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">No scores yet</p>';
			return;
		}
		
		data.forEach((entry, index) => {
			const entryElement = document.createElement('div');
			entryElement.className = `leaderboard-entry rank-${index + 1}`;
			
			entryElement.innerHTML = `
				<div class="rank">${index + 1}</div>
				<div class="username">${entry.username}</div>
				<div class="score">${entry.score}</div>
			`;
			
			leaderboardList.appendChild(entryElement);
		});
	}

	showNotification(message, type = 'info') {
		const notificationContainer = document.getElementById('notificationContainer');
		const notification = document.createElement('div');
		notification.className = `notification ${type}`;
		notification.textContent = message;
		
		notificationContainer.appendChild(notification);
		
		// Auto-remove after 3 seconds
		setTimeout(() => {
			notification.remove();
		}, 3000);
	}
}

// Initialize game when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
	new ColorRushGame();
});

// Add some fun Easter eggs
document.addEventListener('keydown', (e) => {
	// Konami code for bonus points
	if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
		// Add some visual feedback
		document.body.style.filter = 'hue-rotate(180deg)';
		setTimeout(() => {
			document.body.style.filter = 'none';
		}, 200);
	}
});

// Add mobile touch support
if ('ontouchstart' in window) {
	document.addEventListener('touchstart', () => {}, { passive: true });
}

// Service Worker for offline support (optional)
if ('serviceWorker' in navigator) {
	navigator.serviceWorker.register('/sw.js')
		.then(() => {})
		.catch(() => {});
}
