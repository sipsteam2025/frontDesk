const express = require("express");
const router = express.Router();
const db = require("../config/dbConfig");
const bcrypt = require("bcrypt");

/* =========================================================
   COMPANY SEARCH (FOR LOGIN DROPDOWN)
========================================================= */
router.get("/companies/search", async (req, res) => {
    const { q } = req.query;
    if (!q) return res.json([]);

    try {
        const [rows] = await db.promise().query(
            `SELECT companyId, companyName
             FROM companies
             WHERE status = 'active'
               AND (companyName LIKE ? OR companyId LIKE ?)
             ORDER BY companyName
             LIMIT 10`,
            [`%${q}%`, `%${q}%`]
        );

        res.json(rows);
    } catch (err) {
        console.error("Company search error:", err);
        res.json([]);
    }
});

/* =========================================================
   LOGIN
========================================================= */
router.post("/login", async (req, res) => {
    const { userId, companyId, password, loginType } = req.body;

    try {

        /* ================= SUPER ADMIN ================= */
        if (userId === "Admin" && password === "Admin") {
            req.session.user = { role: "admin", userId: "Admin" };
            return res.json({ redirectUrl: "/admin/dashboard" });
        }

        /* ================= FRONT DESK ================= */
        if (loginType === "receptionist") {

            if (!companyId)
                return res.status(400).json({ error: "Company required" });

            const [comp] = await db.promise().query(
                `SELECT companyId, companyName, password, status
                 FROM companies
                 WHERE companyId = ? AND status = 'active'`,
                [companyId]
            );

            if (!comp.length)
                return res.status(401).json({ error: "Invalid or inactive company" });

            const match = await bcrypt.compare(password, comp[0].password);
            if (!match)
                return res.status(401).json({ error: "Incorrect password" });

            req.session.user = {
                role: "receptionist",
                companyId: comp[0].companyId,
                companyName: comp[0].companyName
            };

            return res.json({ redirectUrl: "/receptionist/dashboard" });
        }

        /* ================= STAFF / MD / EMPLOYEE ================= */
        if (loginType === "user") {

            if (userId.toLowerCase() !== "admin" && !companyId)
                return res.status(400).json({ error: "Company required" });

            const [user] = await db.promise().query(
                `SELECT userId, userName, userRole, password, companyId
                 FROM users
                 WHERE userId = ? AND companyId = ?`,
                [userId, companyId]
            );

            if (!user.length)
                return res.status(401).json({ error: "Invalid credentials" });

            const match = await bcrypt.compare(password, user[0].password);
            if (!match)
                return res.status(401).json({ error: "Incorrect password" });

            req.session.user = {
                role: user[0].userRole,
                userId: user[0].userId,
                companyId: user[0].companyId,
                name: user[0].userName
            };

            // if (user[0].userRole === "md")
            //     return res.json({ redirectUrl: "/md/dashboard" });
            // else
                return res.json({ redirectUrl: "/staff/dashboard" });
        }

        return res.status(400).json({ error: "Invalid login type" });

    } catch (err) {
        console.error("LOGIN ERROR:", err);
        res.status(500).json({ error: "Server error occurred" });
    }
});

module.exports = router;
