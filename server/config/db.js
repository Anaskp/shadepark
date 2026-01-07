const pkg = require("pg")
const { Pool } = pkg

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
});

pool.on( "connect", () => {
    console.log('Connection pool established with DB');
} )

module.exports = pool