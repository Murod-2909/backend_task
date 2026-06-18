require('dotenv').config();
const pool = require('./db');

async function migrate() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                                                 id           SERIAL PRIMARY KEY,
                                                 name         VARCHAR(255)  NOT NULL,
                email        VARCHAR(255)  NOT NULL,
                password     VARCHAR(255)  NOT NULL,
                status       VARCHAR(20)   NOT NULL DEFAULT 'unverified',
                last_login   TIMESTAMP,
                created_at   TIMESTAMP     DEFAULT NOW(),
                verify_token VARCHAR(255)
                );
        `);
        console.log('✅ Table created');

        await pool.query(`
            CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique_idx
                ON users (LOWER(email));
        `);
        console.log('✅ Unique index created');


        await pool.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS previous_status VARCHAR(20);
    `);
        console.log('✅ previous_status column added');

        console.log('✅ Migration completed!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Migration error:', err.message);
        process.exit(1);
    }
}

migrate();