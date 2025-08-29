// Color Rush Game Configuration File
// Update these values with your Airtable credentials

const CONFIG = {
	// Airtable Configuration
	AIRTABLE: {
		API_KEY: 'patsVtBoVGTiAbAxI.6a20966049f04259847827b6e8dcbd8b1949324171a1a2f19105d79b8054a160',
		BASE_ID: 'appGZ07j1sCyXda5I',
		TABLES: {
			USERS: 'Users',
			SESSIONS: 'Sessions',
			SCORES: 'Scores'
		}
	},

	// Game Settings
	GAME: {
		STARTING_TIME: 30,           // Starting time in seconds
		BASE_POINTS: 100,            // Base points per correct answer
		TIME_BONUS_MULTIPLIER: 2,    // Time bonus multiplier
		LEVEL_SCORE_MULTIPLIER: 1,   // Level score multiplier
		BONUS_TIME_PER_CORRECT: 5,   // Bonus seconds for correct answers
		PENALTY_TIME_PER_WRONG: 3,   // Penalty seconds for wrong answers
		MIN_TIME_LEFT: 5,            // Minimum time remaining
		MAX_TIME_LEFT: 60,           // Maximum time remaining
		LEVEL_UP_INTERVAL: 5         // Show level up message every X levels
	},

	// UI Settings
	UI: {
		ANIMATION_DURATION: 600,     // Animation duration in milliseconds
		NOTIFICATION_DURATION: 3000, // Notification display time
		COLOR_OPTION_SIZE: 120,      // Size of color circles in pixels
		GAME_AREA_PADDING: 3,       // Game area padding in rem
		BORDER_RADIUS: 20,           // Border radius in pixels
		SHADOW_INTENSITY: 0.3        // Shadow opacity (0-1)
	},

	// Colors Configuration
	COLORS: {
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
		'Gray': '#808080',
		'Magenta': '#FF00FF',
		'Lime': '#00FF00',
		'Navy': '#000080',
		'Teal': '#008080'
	},

	// Difficulty Settings
	DIFFICULTY: {
		EASY: {
			TIME_MULTIPLIER: 1.5,
			POINT_MULTIPLIER: 0.8,
			COLOR_COUNT: 4
		},
		MEDIUM: {
			TIME_MULTIPLIER: 1.0,
			POINT_MULTIPLIER: 1.0,
			COLOR_COUNT: 4
		},
		HARD: {
			TIME_MULTIPLIER: 0.7,
			POINT_MULTIPLIER: 1.3,
			COLOR_COUNT: 5
		},
		EXPERT: {
			TIME_MULTIPLIER: 0.5,
			POINT_MULTIPLIER: 1.6,
			COLOR_COUNT: 6
		}
	},

	// Leaderboard Settings
	LEADERBOARD: {
		GLOBAL_ENTRIES: 10,          // Number of global leaderboard entries
		DAILY_ENTRIES: 10,           // Number of daily leaderboard entries
		WEEKLY_ENTRIES: 10,          // Number of weekly leaderboard entries
		UPDATE_INTERVAL: 30000       // Update interval in milliseconds (30 seconds)
	},

	// Session Settings
	SESSION: {
		DURATION_HOURS: 24,          // Session duration in hours
		AUTO_EXTEND: true,           // Auto-extend session on activity
		MAX_SESSIONS_PER_USER: 5     // Maximum concurrent sessions per user
	},

	// Security Settings
	SECURITY: {
		PASSWORD_MIN_LENGTH: 8,      // Minimum password length
		SESSION_TIMEOUT: 3600000,    // Session timeout in milliseconds (1 hour)
		MAX_LOGIN_ATTEMPTS: 5,       // Maximum login attempts before lockout
		LOCKOUT_DURATION: 900000     // Lockout duration in milliseconds (15 minutes)
	},

	// Analytics Settings
	ANALYTICS: {
		TRACK_USER_BEHAVIOR: true,   // Track user behavior and game patterns
		TRACK_PERFORMANCE: true,     // Track game performance metrics
		TRACK_DEVICE_INFO: true,     // Track device and browser information
		PRIVACY_COMPLIANT: true      // Ensure GDPR/privacy compliance
	},

	// Sound Settings
	SOUND: {
		ENABLED: true,               // Enable sound effects
		VOLUME: 0.7,                 // Sound volume (0-1)
		EFFECTS: {
			CORRECT_ANSWER: 'correct.mp3',
			WRONG_ANSWER: 'wrong.mp3',
			LEVEL_UP: 'levelup.mp3',
			GAME_OVER: 'gameover.mp3',
			BUTTON_CLICK: 'click.mp3'
		}
	},

	// Mobile Settings
	MOBILE: {
		TOUCH_OPTIMIZED: true,       // Optimize for touch devices
		SWIPE_GESTURES: true,        // Enable swipe gestures
		VIBRATION_FEEDBACK: true,    // Enable vibration feedback
		FULLSCREEN_SUPPORT: true     // Support fullscreen mode
	},

	// Performance Settings
	PERFORMANCE: {
		FRAME_RATE: 60,              // Target frame rate
		ANIMATION_THROTTLING: false, // Throttle animations on low-end devices
		LAZY_LOADING: true,          // Enable lazy loading for better performance
		CACHE_STRATEGY: 'network-first' // Service worker cache strategy
	}
};

// Export configuration for use in other files
if (typeof module !== 'undefined' && module.exports) {
	module.exports = CONFIG;
} else {
	// Browser environment
	window.CONFIG = CONFIG;
}

// Configuration validation
function validateConfig() {
	const requiredFields = [
		'AIRTABLE.API_KEY',
		'AIRTABLE.BASE_ID'
	];

	const missingFields = requiredFields.filter(field => {
		const keys = field.split('.');
		let value = CONFIG;
		for (const key of keys) {
			value = value[key];
			if (value === undefined) return true;
		}
		return false;
	});

	if (missingFields.length > 0) {
		console.warn('Missing required configuration fields:', missingFields);
		console.warn('Please update config.js with your Airtable credentials');
		return false;
	}

	return true;
}

// Auto-validate on load
if (typeof window !== 'undefined') {
	document.addEventListener('DOMContentLoaded', () => {
		validateConfig();
	});
}

// Configuration helper functions
const ConfigHelper = {
	// Get nested configuration value
	get: (path, defaultValue = null) => {
		const keys = path.split('.');
		let value = CONFIG;
		
		for (const key of keys) {
			if (value && typeof value === 'object' && key in value) {
				value = value[key];
			} else {
				return defaultValue;
			}
		}
		
		return value;
	},

	// Set nested configuration value
	set: (path, value) => {
		const keys = path.split('.');
		let current = CONFIG;
		
		for (let i = 0; i < keys.length - 1; i++) {
			const key = keys[i];
			if (!(key in current) || typeof current[key] !== 'object') {
				current[key] = {};
			}
			current = current[key];
		}
		
		current[keys[keys.length - 1]] = value;
	},

	// Check if configuration is valid
	isValid: () => validateConfig(),

	// Get all colors as array
	getColors: () => Object.keys(CONFIG.COLORS),

	// Get color hex value
	getColorHex: (colorName) => CONFIG.COLORS[colorName] || null,

	// Get difficulty settings
	getDifficulty: (level) => {
		if (level <= 5) return CONFIG.DIFFICULTY.EASY;
		if (level <= 15) return CONFIG.DIFFICULTY.MEDIUM;
		if (level <= 30) return CONFIG.DIFFICULTY.HARD;
		return CONFIG.DIFFICULTY.EXPERT;
	}
};

// Export helper functions
if (typeof module !== 'undefined' && module.exports) {
	module.exports.ConfigHelper = ConfigHelper;
} else {
	window.ConfigHelper = ConfigHelper;
}
