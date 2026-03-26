const router = require('express').Router();
const jwt = require('jsonwebtoken');
const config = require('../config');

// Store credentials
const STORE_USERS = [
  { username: 'store1', password: 'botella123', store_id: '1', store_name: "Joe Canal's Discount Liquor", db: 'spiritscorp_restored' },
  { username: 'store2', password: 'botella123', store_id: '2', store_name: "Joe Canal's Rio Grande", db: 'spiritscorp_restored' },
  { username: 'store3', password: 'botella123', store_id: '3', store_name: "Joe Canal's Cape May", db: 'spiritscorp_restored' }
];

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const user = STORE_USERS.find(
    (u) => u.username === username.trim().toLowerCase() && u.password === password
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  // Generate JWT token (24h expiry)
  const token = jwt.sign(
    {
      username: user.username,
      storeId: user.store_id,
      storeName: user.store_name,
      role: 'store_owner'
    },
    config.security.jwtSecret,
    { expiresIn: '24h' }
  );

  console.log(`[Auth] Login: ${user.username} → Store ${user.store_id} (${user.store_name})`);

  res.json({
    token,
    storeId: user.store_id,
    storeName: user.store_name,
    username: user.username,
  });
});

module.exports = router;