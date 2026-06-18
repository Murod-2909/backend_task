
const jwt  = require('jsonwebtoken');
const pool = require('../db');

async function checkUser(req, res, next) {

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];

    let payload;
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }


    try {
        const { rows } = await pool.query(
            'SELECT id, status FROM users WHERE id = $1',
            [payload.id]
        );


        if (!rows.length) {
            return res.status(401).json({ error: 'User not found' });
        }

        if (rows[0].status === 'blocked') {
            return res.status(401).json({ error: 'Your account is blocked' });
        }

        req.userId = payload.id;
        next();
    } catch (err) {
        console.error('checkUser DB error:', err.message);
        res.status(500).json({ error: 'Server error' });
    }
}

module.exports = checkUser;