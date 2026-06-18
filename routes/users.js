// IMPORTANT: User management — barcha amallar shu yerda
const router    = require('express').Router();
const pool      = require('../db');
const checkUser = require('../middleware/checkUser');

router.use(checkUser);


function getUniqIdValue(users) {
    return [...new Set(users.map(u => u.id))];
}

router.get('/', async (req, res) => {
    try {

        const { rows } = await pool.query(
            `SELECT id, name, email, status, last_login, created_at
       FROM users
       ORDER BY last_login DESC NULLS LAST`
        );

        const uniqueIds = getUniqIdValue(rows);
        console.log('Fetched user ids:', uniqueIds);

        res.json(rows);
    } catch (err) {
        console.error('Get users error:', err.message);
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

router.patch('/block', async (req, res) => {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: 'No users selected' });
    }

    try {
        const { rowCount } = await pool.query(
            `UPDATE users
             SET previous_status = CASE WHEN status != 'blocked' THEN status ELSE previous_status END,
                 status = 'blocked'
             WHERE id = ANY($1::int[])`,
            [ids]
        );
        res.json({ message: `${rowCount} user(s) blocked successfully` });
    } catch (err) {
        console.error('Block error:', err.message);
        res.status(500).json({ error: 'Failed to block users' });
    }
});

router.patch('/unblock', async (req, res) => {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: 'No users selected' });
    }

    try {
        // IMPORTANT: previous_status ga qaytaramiz (unverified bo'lsa unverified qoladi)
        // Note: agar previous_status NULL bo'lsa (hech qachon boshqa holat bo'lmagan) — active qilamiz
        const { rowCount } = await pool.query(
            `UPDATE users
             SET status = COALESCE(previous_status, 'active'),
                 previous_status = NULL
             WHERE id = ANY($1::int[])`,
            [ids]
        );
        res.json({ message: `${rowCount} user(s) unblocked successfully` });
    } catch (err) {
        console.error('Unblock error:', err.message);
        res.status(500).json({ error: 'Failed to unblock users' });
    }
});
router.delete('/', async (req, res) => {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: 'No users selected' });
    }

    try {
        const { rowCount } = await pool.query(
            'DELETE FROM users WHERE id = ANY($1::int[])',
            [ids]
        );
        res.json({ message: `${rowCount} user(s) deleted successfully` });
    } catch (err) {
        console.error('Delete error:', err.message);
        res.status(500).json({ error: 'Failed to delete users' });
    }
});

router.delete('/unverified', async (req, res) => {
    try {
        const { rowCount } = await pool.query(
            `DELETE FROM users WHERE status = 'unverified'`
        );
        res.json({ message: `${rowCount} unverified user(s) deleted` });
    } catch (err) {
        console.error('Delete unverified error:', err.message);
        res.status(500).json({ error: 'Failed to delete unverified users' });
    }
});

module.exports = router;