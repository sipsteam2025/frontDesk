const express = require("express");
const router = express.Router();
const path = require("path");
const db = require("../config/dbConfig");
const auth = require("../middleware/auth");
const bcrypt = require("bcrypt");
const nodemailer = require("nodemailer");

 const transporter = nodemailer.createTransport({
     service: "gmail",
     auth: {
         user: "chatrapathi12052005@gmail.com",
         pass: "rsok ruxf gfuf ktbb" // Gmail App Password
     }
 });
// ==========================================
// 1. PAGE NAVIGATION ROUTES
// ==========================================
router.get("/dashboard", auth.isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, "../../frontend/receptionist/dashboard.html"));
});

router.get("/visitorsPage", auth.isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, "../../frontend/receptionist/visitorsPage.html"));
});

router.get("/schedulesPage", auth.isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, "../../frontend/receptionist/schedulesPage.html"));
});

router.get("/usersPage", auth.isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, "../../frontend/receptionist/usersPage.html"));
});

// ==========================================
// 2. DASHBOARD & SHARED DATA
// ==========================================

// Get counts for dashboard cards
router.get("/dashboardStats", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    const today = new Date().toISOString().slice(0, 10);

    try {
        const query = `
            SELECT 
                (SELECT COUNT(*) FROM officeEntries WHERE companyId=? AND visitDate=?) as todayVisitors,
                (SELECT COUNT(*) FROM officeEntries WHERE companyId=? AND status='pending') as pendingApprovals,
                (SELECT COUNT(*) FROM schedules WHERE companyId=? AND scheduleDate=?) as todaySchedules
        `;
        const [results] = await db.promise().query(query, [companyId, today, companyId, companyId, today]);
        res.json(results[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Staff List for Dropdowns
router.get("/staffList", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    try {
        const [rows] = await db.promise().query(
            "SELECT userId, userName FROM users WHERE companyId=?", [companyId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: "Failed to load staff" });
    }
});

// ==========================================
// 3. VISITOR MANAGEMENT (officeEntries)
// ==========================================

// Get All Visitors (For the main table)
router.get("/allEntries", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    try {
        const [rows] = await db.promise().query(
            `SELECT e.*, u.userName 
             FROM officeEntries e 
             LEFT JOIN users u ON e.userId = u.userId 
             WHERE e.companyId=? ORDER BY e.visitDate DESC, e.visitTime DESC`,
            [companyId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});



// Add New Visitor
router.post("/addVisitor", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    const {
        visitorType,
        visitorName,
        visitorPhone,
        hostUserId,
        visitDate,
        visitTime,
        reason,
        status,
        comments
    } = req.body;

    try {
        // 1️⃣ Insert visitor
        const [result] = await db.promise().query(
            `INSERT INTO officeEntries
            (visitorType,visitDate, visitTime, visitorName, visitorPhone, userId, reason, status, comments, companyId)
            VALUES (?,?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                visitorType,
                visitDate,
                visitTime,
                visitorName,
                visitorPhone,
                hostUserId,
                reason,
                status || "pending",
                comments,
                companyId
            ]
        );

        const entryId = result.insertId;

        // 2️⃣ Respond immediately (FAST)
        res.json({ message: "Visitor logged successfully" });

        // 3️⃣ Send mail asynchronously (DO NOT await)
        sendVisitorMail({
            entryId,
            visitorName,
            visitDate,
            visitTime,
            reason,
            comments,
            visitorPhone,
            visitorType,
            hostUserId
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

async function sendVisitorMail({
    entryId,
    visitorName,
    visitDate,
    visitTime,
    reason,
    visitorPhone,
    visitorType,
    comments,
    hostUserId
}) {
    try {
        // Get host email
        const [userResult] = await db.promise().query(
            `SELECT userEmail, userName FROM users WHERE userId = ?`,
            [hostUserId]
        );

        if (!userResult.length) return;

        const { userEmail, userName } = userResult[0];

const approveUrl = `https://frontdesk.sipss.in/staff/visitor/action/${entryId}/approved`;
const rejectUrl = `https://frontdesk.sipss.in/staff/visitorRejectPage?entryId=${entryId}`;


        await transporter.sendMail({
            from: `"Visitor Management" <info@sipss.in>`,
            to: userEmail,// 'ramlakshman2233@gmail.com'
            subject: "Visitor Approval Required",
            html: `
                <p>Hi ${userName},</p>

                <p>
                    <strong>${visitorName}</strong> has come to see you.
                </p>

                <p>
                
                <strong>visitorType:</strong> ${visitorType}<br/>
                    <strong>Reason:</strong> ${reason}<br/>
                    <strong>Date:</strong> ${visitDate}<br/>
                    <strong>Time:</strong> ${visitTime} <br/>
                    <strong>P.No:</strong> ${visitorPhone} <br/>
                    <strong>Comments:</strong> ${comments} <br/>
                </p>

                <div style="margin-top:20px;">
                    <a href="${approveUrl}"
                       style="padding:10px 20px;
                              background:#28a745;
                              color:white;
                              text-decoration:none;
                              border-radius:5px;
                              margin-right:10px;">
                        Approve
                    </a>

                    <a href="${rejectUrl}"
                       style="padding:10px 20px;
                              background:#dc3545;
                              color:white;
                              text-decoration:none;
                              border-radius:5px;">
                        Reject
                    </a>
                </div>
            `
        });

    } catch (err) {
        console.error("Email error:", err.message);
    }
}




// Update Visitor (Edit or Status Change)
router.post("/updateVisitor/:entryId", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    const { entryId } = req.params;
    const {visitorType, visitorName, visitorPhone, hostUserId, visitDate, visitTime, reason, status, comments,rejectReason } = req.body;

    try {
        await db.promise().query(
            `UPDATE officeEntries SET 

            visitorType=?, visitorName=?, visitorPhone=?, userId=?, visitDate=?, visitTime=?, reason=?, status=?, comments=?,rejectReason=?
             WHERE entryId=? AND companyId=?`,
            [visitorType,visitorName, visitorPhone, hostUserId, visitDate, visitTime, reason, status, comments,rejectReason, entryId, companyId]
        );
        res.json({ message: "Entry updated" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// Add New Visitor
router.get("/todayVisitors", auth.isAuthenticated, async (req, res) => {
      const { companyId } = req.session.user;
    try {
        const [rows] = await db.promise().query(
            `SELECT e.*, u.userName 
             FROM officeEntries e 
             LEFT JOIN users u ON e.userId = u.userId 
             WHERE e.companyId=? and e.visitDate = CURDATE() ORDER BY e.visitDate DESC, e.visitTime DESC`,
            [companyId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 4. APPOINTMENT MANAGEMENT (schedules)
// ==========================================

router.get("/todaySchedules", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    try {
        const [rows] = await db.promise().query(
            `SELECT s.*, u.userName FROM schedules s 
             JOIN users u ON s.userId = u.userId 
             WHERE s.companyId=? ORDER BY s.scheduleDate DESC, s.startTime ASC`,
            [companyId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post("/addSchedule", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    const { userId, scheduleWork, scheduleDate, startTime, endTime, status, extraInfo } = req.body;

    try {
        await db.promise().query(
            `INSERT INTO schedules (userId, companyId, scheduleDate, startTime, endTime, scheduleWork, extraInfo, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [userId, companyId, scheduleDate, startTime, endTime, scheduleWork, extraInfo, status || 'pending']
        );
        res.json({ message: "Schedule scheduled" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post("/updateSchedule/:id", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    const { userId, scheduleWork, scheduleDate, startTime, endTime, status, extraInfo } = req.body;

    try {
        await db.promise().query(
            `UPDATE schedules SET userId=?, scheduleWork=?, scheduleDate=?, startTime=?, endTime=?, status=?, extraInfo=?
             WHERE scheduleId=? AND companyId=?`,
            [userId, scheduleWork, scheduleDate, startTime, endTime, status, extraInfo, req.params.id, companyId]
        );
        res.json({ message: "Schedule updated" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 5. USER MANAGEMENT (staff)
// ==========================================

router.get("/allUsers", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    try {
        const [rows] = await db.promise().query(
            "SELECT userId, userName, userEmail, userPhone, userRole, createdAt FROM users WHERE companyId=?", [companyId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post("/addUser", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    const { userName, userEmail, userPhone, userRole } = req.body;//password

    try {
        const userId = userName.slice(0,3) + userPhone.slice(-3); // Simple 20-char-safe ID
        const hashedPassword = await bcrypt.hash( '12345678', 10);

        await db.promise().query(
            `INSERT INTO users (userId, userName, userEmail, userPhone, userRole, password, companyId)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [userId, userName, userEmail, userPhone, userRole, hashedPassword, companyId]
        );
        res.json({ message: "User added" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.post("/updateUser/:id", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    const { userName, userEmail, userPhone, userRole } = req.body;

    try {
        let query = "UPDATE users SET userName=?, userEmail=?, userPhone=?, userRole=? ";
        let params = [userName, userEmail, userPhone, userRole];

   
        query += " WHERE userId=? AND companyId=?";
        params.push(req.params.id, companyId);

        await db.promise().query(query, params);
        res.json({ message: "User updated" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.delete("/deleteUser/:id", auth.isAuthenticated, async (req, res) => {
    const { companyId } = req.session.user;
    try {
        await db.promise().query("DELETE FROM users WHERE userId=? AND companyId=?", [req.params.id, companyId]);
        res.json({ message: "User deleted" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// router.delete("/deleteVisitor/:id", auth.isAuthenticated, async (req, res) => {
//     const { companyId } = req.session.user;
//     console.log(req.params.id)
//     try {
//         await db.promise().query("DELETE FROM officeEntries WHERE userId=? AND companyId=?", [req.params.id, companyId]);
//         res.json({ message: "Visitor Deleted" });
//     } catch (err) {
//         res.status(500).json({ error: err.message });
//     }
// });
router.delete("/deleteVisitor/:id",  async (req, res) => {
    const { companyId, userRole } = req.session.user;
    const entryId = req.params.id;

    try {
        // 🔐 Only admin allowed
      

        const [result] = await db.promise().query(
            "DELETE FROM officeEntries WHERE entryId = ? AND companyId = ?",
            [entryId, companyId]
        );

        // 🧠 Check if user exists
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "User not found" });
        }

        res.json({ message: "User Deleted Successfully" });

    } catch (err) {
        console.error("Delete User Error:", err);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

router.delete("/deleteSchedule/:id",  async (req, res) => {
    const { companyId, userRole } = req.session.user;
    const scheduleId = req.params.id;

    try {
        // 🔐 Only admin allowed
      

        const [result] = await db.promise().query(
            "DELETE FROM schedules WHERE scheduleId = ? AND companyId = ?",
            [scheduleId, companyId]
        );

        // 🧠 Check if user exists
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "User not found" });
        }

        res.json({ message: "User Deleted Successfully" });

    } catch (err) {
        console.error("Delete User Error:", err);
        res.status(500).json({ error: "Internal Server Error" });
    }
});






module.exports = router;