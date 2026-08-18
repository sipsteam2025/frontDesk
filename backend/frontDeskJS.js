const express = require("express");
const session = require("express-session");
const path = require("path");

/* ================= ROUTES ================= */
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const resetPasswordRoutes = require('./routes/resetPasswordRoutes');
const receptionistRoutes = require("./routes/receptionistRoutes");
const staffRoutes = require("./routes/staffRoutes");
require("./routes/bot"); // start cron bot
/* ================= APP CONFIG ================= */
const app = express();
const PORT = 1012;

/* ================= MIDDLEWARE ================= */
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  next();
});
/* ================= STATIC FILES ================= */
// Serves CSS, JS, Images from public and frontend folders
app.use(express.static(path.join(__dirname, "../public")));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/public", express.static(path.join(__dirname, "public")));
/* ================= SESSION CONFIG ================= */
app.use(session({
    name: "officefrontdesk.sid",
    secret: "OFFICE_FRONT_DESK_SECRET_KEY_998877", // Hardcoded secret
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 24 * 60 * 60 * 1000, // 24 Hours
        httpOnly: true,
        sameSite: "lax"
    }
}));

/* ================= ROOT ROUTE ================= */
/**
 * Logic: Check if a session exists. 
 * If yes, redirect to the correct dashboard based on the role.
 * If no, show the Login page.
 */
app.get("/", (req, res) => {
    // Serve the login page if not authenticated
    res.sendFile(path.join(__dirname, "../frontend/Login.html"));
});

/* ================= ROUTERS ================= */
app.use("/auth", authRoutes);
app.use("/admin", adminRoutes);
app.use("/resetPassword", resetPasswordRoutes);
app.use("/receptionist", receptionistRoutes);
app.use("/staff", staffRoutes);

/* ================= DASHBOARD REDIRECTS ================= */



/* ================= ERROR HANDLING ================= */

// 404 Handler
app.use((req, res) => {
    res.status(404).send(`
        <div style="text-align:center; padding-top:50px; font-family:sans-serif;">
            <h1>404</h1>
            <p>Office Front Desk: Page Not Found</p>
            <a href="/">Back to Home</a>
        </div>
    `);
});

// Global Error Handler
app.use((err, req, res, next) => {
    console.error("Critical Server Error:", err.stack);
    res.status(500).json({ error: "Internal Server Error in officeFrontDesk" });
});

/* ================= SERVER START ================= */
app.listen(PORT, () => {
    console.log(`
    ===========================================
    🏢 officeFrontDesk ERP is now Live
    🌐 Access: http://localhost:${PORT}
    🛡️ Session: officefrontdesk.sid
    ===========================================
    `);
});