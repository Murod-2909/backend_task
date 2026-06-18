require('dotenv').config();
const router       = require('express').Router();
const pool         = require('../db');
const bcrypt       = require('bcrypt');
const jwt          = require('jsonwebtoken');
const { v4: uuid } = require('uuid');
const nodemailer   = require('nodemailer');

const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    family: 4,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// ─── REGISTER ────────────────────────────────────────────────────────────────
router.post('/register', async (req, res) => {
    const { name, email, password } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    try {
        const hash         = await bcrypt.hash(password, 10);
        const verifyToken  = uuid();


        await pool.query(
            `INSERT INTO users (name, email, password, verify_token)
       VALUES ($1, $2, $3, $4)`,
            [name.trim(), email.toLowerCase().trim(), hash, verifyToken]
        );

        setImmediate(async () => {
            const verifyLink = `${process.env.BACKEND_URL}/api/auth/verify/${verifyToken}`;
            try {
                await transporter.sendMail({
                    from: `"User App" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: 'Please verify your email',
                    html: `
            <h3>Welcome, ${name}!</h3>
            <p>Click the link below to verify your email:</p>
            <a href="${verifyLink}">${verifyLink}</a>
          `
                });
                console.log(`📧 Verification email sent to ${email}`);
            } catch (mailErr) {

                console.error('Mail error:', mailErr.message);
            }
        });

        res.status(201).json({
            message: 'Registered successfully! Please check your email to verify your account.'
        });

    } catch (err) {

        if (err.code === '23505') {
            return res.status(409).json({ error: 'This email is already registered' });
        }
        console.error('Register error:', err.message);
        res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
});

router.get('/verify/:token', async (req, res) => {
    const { token } = req.params;

    try {
        const { rows } = await pool.query(
            'SELECT id, status FROM users WHERE verify_token = $1',
            [token]
        );

        if (!rows.length) {
            return res.status(400).send(`
        <h3>Invalid or expired verification link.</h3>
        <a href="${process.env.FRONTEND_URL}/login">Go to Login</a>
      `);
        }

        const newStatus = rows[0].status === 'blocked' ? 'blocked' : 'active';

        await pool.query(
            `UPDATE users 
       SET status = $1, verify_token = NULL 
       WHERE verify_token = $2`,
            [newStatus, token]
        );

        res.redirect(`${process.env.FRONTEND_URL}/login?verified=true`);

    } catch (err) {
        console.error('Verify error:', err.message);
        res.status(500).send('Server error');
    }
});

router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email?.trim() || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    try {
        const { rows } = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email.toLowerCase().trim()]
        );

        if (!rows.length) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const user = rows[0];

        if (user.status === 'blocked') {
            return res.status(403).json({ error: 'Your account has been blocked' });
        }

        const passwordMatch = await bcrypt.compare(password, user.password);
        if (!passwordMatch) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        await pool.query(
            'UPDATE users SET last_login = NOW() WHERE id = $1',
            [user.id]
        );

        const token = jwt.sign(
            { id: user.id },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            token,
            user: {
                id:    user.id,
                name:  user.name,
                email: user.email
            }
        });

    } catch (err) {
        console.error('Login error:', err.message);
        res.status(500).json({ error: 'Login failed. Please try again.' });
    }
});

module.exports = router;