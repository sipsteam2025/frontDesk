const mysql = require("mysql2");

// const db = mysql.createPool({
//     host: "localhost",
//     user: "root",
//     password: "indra@sql",
//     database: "officeFrontDesk"
// });

const db = mysql.createPool({
    connectionLimit: 10,        // number of connections in pool
    host: "localhost",
    user: "root",
    password: "indra@sql",
    database: "officeFrontDesk",
    timezone: "+05:30",
    dateStrings: true
});

// Test connection once when server starts
db.getConnection((err, connection) => {
    if (err) {
        console.error("❌ Database connection failed:", err);
        return;
    }
    console.log("✅ MySQL Connected...");
    connection.release(); // release back to pool
});
module.exports = db;
